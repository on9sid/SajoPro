from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends

from .core import Scope, require, scope

r = APIRouter()
Ctx = Annotated[Scope, Depends(scope, scope="function")]


def transition(d, i, state, previous):
    require(
        d.one(
            """update queue_tokens set state=%s, serving_started_at=coalesce(serving_started_at,now()),
 finished_at=case when %s::text='completed' then now() end where branch_id=%s and id=%s and state=%s returning id""",
            state,
            state,
            d.branch,
            i,
            previous,
        )
    )
    d.rows(
        "insert into queue_events(tenant_id,queue_token_id,actor_member_id,event_type) values(%s,%s,%s,%s)",
        d.t,
        i,
        d.member,
        "serving_started" if state == "serving" else state,
    )


@r.post("/queue/{token_id}/start")
def start(token_id: UUID, d: Ctx):
    require(d.staff, 403)

    def save():
        transition(d, token_id, "serving", "called")
        item = require(
            d.one(
                """select s.id,s.name,coalesce(bs.price_override_minor,s.price_minor) price,
  now()+make_interval(mins=>coalesce(bs.duration_override_minutes,s.duration_minutes)+s.buffer_minutes) finish
  from queue_token_services l join services s on s.id=l.service_id join branch_services bs on bs.service_id=s.id
  join staff_skills k on k.service_id=s.id where l.queue_token_id=%s and bs.branch_id=%s and k.staff_id=%s
  and k.is_active and s.is_active and bs.is_available and s.currency=%s and s.available_in_branch and l.quantity=1
  and (select count(*) from queue_token_services where queue_token_id=l.queue_token_id)=1""",
                token_id,
                d.branch,
                d.staff,
                d.currency,
            )
        )
        require(
            d.one(
                """select id from staff_shifts where staff_id=%s and branch_id=%s and state='scheduled' and starts_at<=now() and ends_at>=%s
  and not exists(select from branch_closures where branch_id=%s and starts_at<%s and ends_at>now())""",
                d.staff,
                d.branch,
                item["finish"],
                d.branch,
                item["finish"],
            )
        )
        v = d.one(
            """insert into visits(tenant_id,branch_id,customer_id,queue_token_id,state,started_at)
  select tenant_id,branch_id,customer_id,id,'serving',now() from queue_tokens where id=%s returning id,state""",
            token_id,
        )
        d.rows(
            """insert into calendar_allocations(tenant_id,branch_id,staff_id,visit_id,allocation_type,state,starts_at,ends_at)
  values(%s,%s,%s,%s,'service','reserved',now(),%s)""",
            d.t,
            d.branch,
            d.staff,
            v["id"],
            item["finish"],
        )
        d.rows(
            """insert into visit_services(tenant_id,visit_id,line_number,service_id,staff_id,service_name_snapshot,price_minor,currency,started_at)
  values(%s,%s,1,%s,%s,%s,%s,%s,now())""",
            d.t,
            v["id"],
            item["id"],
            d.staff,
            item["name"],
            item["price"],
            d.currency,
        )
        return v

    return d.mutate(None, save)


@r.post("/visits/{visit_id}/complete")
def complete(visit_id: UUID, d: Ctx):
    require(d.staff, 403)

    def save():
        v = require(
            d.one(
                """update visits set state='completed',ended_at=now() where id=%s and branch_id=%s and state='serving'
  and exists(select from visit_services where visit_id=%s and staff_id=%s)
  returning id,state,queue_token_id""",
                visit_id,
                d.branch,
                visit_id,
                d.staff,
            )
        )
        transition(d, v["queue_token_id"], "completed", "serving")
        d.rows("update visit_services set ended_at=now() where visit_id=%s", visit_id)
        d.rows(
            "update calendar_allocations set state='released' where visit_id=%s",
            visit_id,
        )
        return v

    return d.mutate(None, save)


@r.post("/visits/{visit_id}/cash-checkout")
def checkout(visit_id: UUID, d: Ctx):
    d.allow("payments.cash")

    def save():
        v = require(
            d.one(
                """select customer_id,(now() at time zone %s)::date today from visits where branch_id=%s and id=%s and state='completed'
  and appointment_id is null and job_id is null for update""",
                d.zone,
                d.branch,
                visit_id,
            )
        )
        require(not d.one("select id from invoices where visit_id=%s", visit_id))
        require(
            not d.one("select id from branch_tax_policies where branch_id=%s", d.branch)
        )
        lines = d.rows(
            "select * from visit_services where visit_id=%s for update", visit_id
        )
        require(
            len(lines) == 1
            and lines[0]["currency"] == d.currency
            and lines[0]["price_minor"] > 0
        )
        line = lines[0]
        amount = line["price_minor"]
        invoice = d.one(
            """insert into invoices(tenant_id,branch_id,customer_id,visit_id,currency_code,business_date)
  values(%s,%s,%s,%s,%s,%s) returning id""",
            d.t,
            d.branch,
            v["customer_id"],
            visit_id,
            d.currency,
            v["today"],
        )["id"]
        d.rows(
            """insert into invoice_lines(tenant_id,invoice_id,line_number,service_id,description,quantity,unit_price_minor,subtotal_minor)
  values(%s,%s,1,%s,%s,1,%s,%s)""",
            d.t,
            invoice,
            line["service_id"],
            line["service_name_snapshot"],
            amount,
            amount,
        )
        row = d.one(
            """update invoices set subtotal_minor=%s,status='posted',posted_at=now(),posted_by_member_id=%s,invoice_number=%s
  where id=%s returning id,total_minor,status""",
            amount,
            d.member,
            uuid4().hex,
            invoice,
        )
        require(row["total_minor"] == amount)
        payment = d.one(
            """insert into payments(tenant_id,branch_id,customer_id,idempotency_key,method,status,amount_minor,currency_code,business_date,captured_at,recorded_by_member_id)
  values(%s,%s,%s,%s,'cash','captured',%s,%s,%s,now(),%s) returning id""",
            d.t,
            d.branch,
            v["customer_id"],
            str(d.key),
            amount,
            d.currency,
            v["today"],
            d.member,
        )
        d.rows(
            "insert into payment_allocations(tenant_id,branch_id,currency_code,payment_id,invoice_id,amount_minor) values(%s,%s,%s,%s,%s,%s)",
            d.t,
            d.branch,
            d.currency,
            payment["id"],
            invoice,
            amount,
        )
        return row

    return d.mutate(None, save)
