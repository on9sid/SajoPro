from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pg8000.exceptions import Error
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException

from . import visits
from .core import Scope, require, scope

app = FastAPI(title="SajoPro", version="1.0", docs_url=None, redoc_url=None)
r = APIRouter(prefix="/api/v1/salons/{salon_id}/locations/{location_id}")
Ctx = Annotated[Scope, Depends(scope, scope="function")]


def problem(req, status):
    return JSONResponse(
        {"status": status, "request_id": str(req.state.rid)},
        status,
        media_type="application/problem+json",
    )


@app.middleware("http")
async def guard(req: Request, call_next):
    req.state.rid = uuid4()
    size = req.headers.get("content-length", "0")
    if (
        "transfer-encoding" in req.headers
        or not size.isdecimal()
        or len(size) > 8
        or int(size) > 32768
    ):
        return problem(req, 413)
    try:
        res = await call_next(req)
    except Exception:  # noqa: BLE001 - avoid disclosing driver errors to clients
        res = problem(req, 500)
    res.headers.update(
        {
            "Cache-Control": "private, no-store",
            "X-Request-ID": str(req.state.rid),
            "X-Content-Type-Options": "nosniff",
        }
    )
    return res


@app.exception_handler(HTTPException)
@app.exception_handler(RequestValidationError)
@app.exception_handler(Error)
async def failure(req, e):
    if isinstance(e, Error):
        code = e.args[0].get("C", "") if isinstance(e.args[0], dict) else ""
        return problem(req, 409 if code.startswith(("23", "40")) else 503)
    return problem(req, getattr(e, "status_code", 422))


@app.get("/health/live")
def live():
    return {"status": "ok"}


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Booking(Input):
    service_id: UUID
    staff_id: UUID
    starts_at: AwareDatetime
    customer_id: UUID | None = None


catalog = """select s.id,s.name,coalesce(bs.price_override_minor,s.price_minor) price_minor,
coalesce(bs.duration_override_minutes,s.duration_minutes) minutes,s.buffer_minutes,s.currency
from services s join branch_services bs on bs.service_id=s.id
where bs.branch_id=%s and bs.is_available and s.is_active and s.available_in_branch and s.currency=%s"""


@r.get("/services")
def services(d: Ctx):
    return d.rows(catalog + " order by s.name limit 200", d.branch, d.currency)


@r.get("/staff")
def staff(d: Ctx):
    return d.rows(
        """select s.id,s.display_name,k.service_id from staff s join staff_branches b on b.staff_id=s.id
 join staff_skills k on k.staff_id=s.id where b.branch_id=%s and b.active and s.status='active' and k.is_active limit 500""",
        d.branch,
    )


@r.get("/business-hours")
def hours(d: Ctx):
    return d.rows(
        "select iso_weekday,opens_at,closes_at,closes_next_day from branch_opening_hours where branch_id=%s order by 1",
        d.branch,
    )


def slot(d, b):
    require(b.starts_at > datetime.now(UTC))
    s = require(
        d.one(catalog + " and s.id=%s for share", d.branch, d.currency, b.service_id),
        404,
    )
    end = b.starts_at.astimezone(UTC) + timedelta(
        minutes=s["minutes"] + s["buffer_minutes"]
    )
    require(
        d.one(
            """with slot as(select %s::timestamptz a,%s::timestamptz z,%s::uuid branch,%s::uuid worker,%s::text zone)
 select 1 from slot x
 where exists(select from staff s join staff_branches sb on sb.staff_id=s.id join staff_skills k on k.staff_id=s.id
 where s.id=x.worker and s.status='active' and sb.active and sb.branch_id=x.branch and k.is_active and k.service_id=%s)
 and exists(select from staff_shifts where branch_id=x.branch and staff_id=x.worker and state='scheduled' and starts_at<=a and ends_at>=z)
 and exists(select from branch_opening_hours h cross join lateral (values((a at time zone zone)::date),((a at time zone zone)::date-1)) v(day)
 where h.branch_id=x.branch and h.iso_weekday=extract(isodow from day) and a>=(day+opens_at) at time zone zone and z<=(day+closes_at+case when closes_next_day then interval '1 day' else interval '0' end) at time zone zone)
 and not exists(select from branch_closures where branch_id=x.branch and starts_at<z and ends_at>a)
 and not exists(select from staff_leave where staff_id=x.worker and state='approved' and starts_at<z and ends_at>a)
 and not exists(select from calendar_allocations where staff_id=x.worker and state<>'released' and starts_at<z and ends_at>a)""",
            b.starts_at,
            end,
            d.branch,
            b.staff_id,
            d.zone,
            b.service_id,
        )
    )
    return s, end


@r.post("/appointments/quote")
def quote(b: Booking, d: Ctx):
    s, end = slot(d, b)
    return dict(**s, ends_at=end)


@r.post("/appointments")
def book(b: Booking, d: Ctx):
    customer = b.customer_id or d.customer
    if not customer or customer != d.customer:
        d.allow("appointments.manage")

    def save():
        if customer:
            require(
                d.one(
                    "select id from customers where id=%s and anonymized_at is null",
                    customer,
                ),
                404,
            )
        s, end = slot(d, b)
        row = d.one(
            """insert into appointments(tenant_id,branch_id,customer_id,created_by_member_id,state,source,starts_at,ends_at,currency)
  values(%s,%s,%s,%s,'confirmed',%s,%s,%s,%s) returning id,state""",
            d.t,
            d.branch,
            customer,
            d.member,
            "reception" if d.member else "direct_link",
            b.starts_at,
            end,
            d.currency,
        )
        i = row["id"]
        d.rows(
            """insert into appointment_services(tenant_id,branch_id,appointment_id,line_number,service_id,preferred_staff_id,service_name_snapshot,duration_minutes,quoted_price_minor)
  values(%s,%s,%s,1,%s,%s,%s,%s,%s)""",
            d.t,
            d.branch,
            i,
            b.service_id,
            b.staff_id,
            s["name"],
            s["minutes"],
            s["price_minor"],
        )
        d.rows(
            "insert into appointment_events(tenant_id,appointment_id,actor_member_id,event_type) values(%s,%s,%s,'created')",
            d.t,
            i,
            d.member,
        )
        d.rows(
            """insert into calendar_allocations(tenant_id,branch_id,staff_id,appointment_id,allocation_type,state,starts_at,ends_at)
  values(%s,%s,%s,%s,'service','reserved',%s,%s)""",
            d.t,
            d.branch,
            b.staff_id,
            i,
            b.starts_at,
            end,
        )
        return row

    return d.mutate(b, save)


@r.get("/appointments")
def appointments(d: Ctx):
    return d.rows(
        """select a.id,a.starts_at,a.ends_at,a.state,l.service_name_snapshot,l.quoted_price_minor,a.currency from appointments a join appointment_services l on l.appointment_id=a.id
 where a.branch_id=%s and (%s::boolean or a.customer_id=%s or l.preferred_staff_id=%s) order by a.starts_at desc limit 100""",
        d.branch,
        "appointments.manage" in d.permissions,
        d.customer,
        d.staff,
    )


@r.post("/appointments/{appointment_id}/cancel")
def cancel(appointment_id: UUID, d: Ctx):
    def save():
        row = require(
            d.one(
                """update appointments set state='cancelled' where branch_id=%s and id=%s and state='confirmed' and required_deposit_minor=0
  and (%s::boolean or customer_id=%s and starts_at>now()) returning id,state""",
                d.branch,
                appointment_id,
                "appointments.manage" in d.permissions,
                d.customer,
            )
        )
        d.rows(
            "update calendar_allocations set state='released' where appointment_id=%s",
            appointment_id,
        )
        d.rows(
            "insert into appointment_events(tenant_id,appointment_id,actor_member_id,event_type) values(%s,%s,%s,'cancelled')",
            d.t,
            appointment_id,
            d.member,
        )
        return row

    return d.mutate(None, save)


class WalkIn(Input):
    service_id: UUID
    customer_id: UUID | None = None


@r.post("/queue/check-in")
def join(b: WalkIn, d: Ctx):
    d.allow("queue.manage")

    def save():
        require(
            d.one(catalog + " and s.id=%s", d.branch, d.currency, b.service_id), 404
        )
        row = d.one(
            """insert into queue_tokens(tenant_id,branch_id,customer_id,intake_channel,display_code,business_date,state,arrived_at)
  values(%s,%s,%s,'reception',%s,(now() at time zone %s)::date,'waiting',now()) returning id,display_code,state""",
            d.t,
            d.branch,
            b.customer_id,
            uuid4().hex[:7].upper(),
            d.zone,
        )
        d.rows(
            "insert into queue_token_services(tenant_id,queue_token_id,line_number,service_id) values(%s,%s,1,%s)",
            d.t,
            row["id"],
            b.service_id,
        )
        return event(d, row, "joined")

    return d.mutate(b, save)


def event(d, row, kind):
    d.rows(
        "insert into queue_events(tenant_id,queue_token_id,actor_member_id,event_type) values(%s,%s,%s,%s)",
        d.t,
        row["id"],
        d.member,
        kind,
    )
    return row


@r.get("/queue")
def queue(d: Ctx):
    d.allow("queue.manage")
    return d.rows(
        "select id,display_code,state,joined_at from queue_tokens where branch_id=%s and state in ('waiting','called','serving') order by operational_priority desc,joined_at,id limit 200",
        d.branch,
    )


@r.post("/queue/call-next")
def call_next(d: Ctx):
    d.allow("queue.manage")

    def save():
        return event(
            d,
            require(
                d.one(
                    """update queue_tokens set state='called',called_at=now() where id=(select id from queue_tokens where branch_id=%s and state='waiting'
  order by operational_priority desc,joined_at,id limit 1 for update skip locked) returning id,state,display_code""",
                    d.branch,
                )
            ),
            "called",
        )

    return d.mutate(None, save)


class Leave(Input):
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    reason: str = Field(min_length=1, max_length=250)


@r.post("/leave-requests")
def leave(b: Leave, d: Ctx):
    require(d.staff, 403)
    require(b.ends_at > b.starts_at >= datetime.now(UTC), 422)
    return d.mutate(
        b,
        lambda: d.one(
            "insert into staff_leave(tenant_id,staff_id,starts_at,ends_at,reason) values(%s,%s,%s,%s,%s) returning id,state",
            d.t,
            d.staff,
            b.starts_at,
            b.ends_at,
            b.reason,
        ),
    )


@r.get("/leave-requests")
def leaves(d: Ctx):
    return d.rows(
        """select l.id,l.staff_id,l.starts_at,l.ends_at,l.state from staff_leave l join staff_branches b on b.staff_id=l.staff_id
 where b.branch_id=%s and b.active and (l.staff_id=%s or %s::boolean) order by requested_at desc limit 100""",
        d.branch,
        d.staff,
        "leave.manage" in d.permissions,
    )


class Decision(Input):
    state: Literal["approved", "rejected"]


@r.post("/leave-requests/{leave_id}/decision")
def decide(leave_id: UUID, b: Decision, d: Ctx):
    d.allow("leave.manage")

    def save():
        row = require(
            d.one(
                """update staff_leave l set state=%s,reviewed_at=now(),reviewed_by_member_id=%s where l.id=%s and state='requested'
  and l.staff_id is distinct from %s::uuid and exists(select from staff_branches sb where sb.staff_id=l.staff_id and sb.branch_id=%s and active)
  returning id,state""",
                b.state,
                d.member,
                leave_id,
                d.staff,
                d.branch,
            )
        )
        if b.state == "approved":
            d.rows(
                """insert into calendar_allocations(tenant_id,branch_id,staff_id,staff_leave_id,allocation_type,state,starts_at,ends_at)
   select tenant_id,%s,staff_id,id,'leave','reserved',starts_at,ends_at from staff_leave where id=%s""",
                d.branch,
                leave_id,
            )
        return row

    return d.mutate(b, save)


r.include_router(visits.r)
app.include_router(r)
