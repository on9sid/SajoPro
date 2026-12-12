import json
import os
from contextlib import closing
from hashlib import sha256
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, Header, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .db import DB, connect


def require(value, status=409):
    if not value:
        raise HTTPException(status)
    return value


def identity(auth: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]):
    key, issuer, audience = [
        os.getenv("SALON_" + k) for k in ("PUBLIC_KEY", "ISSUER", "AUDIENCE")
    ]
    require(key and issuer and audience, 503)
    try:
        claims = jwt.decode(
            auth.credentials,
            key.replace("\\n", "\n"),
            algorithms=["RS256"],
            issuer=issuer,
            audience=audience,
            options={"require": ["sub", "exp", "iat"]},
        )
        return issuer, claims["sub"]
    except jwt.InvalidTokenError:
        raise HTTPException(401)


class Scope(DB):
    def allow(self, code):
        require(code in self.permissions, 403)

    def mutate(self, body, work):
        raw = body.model_dump_json() if body else ""
        key = sha256(f"{self.user}:{self.branch}:{self.key}".encode()).hexdigest()
        digest = sha256((self.path + raw).encode()).hexdigest()
        self.rows("select pg_advisory_xact_lock(hashtextextended(%s,0))", key)
        prior = self.one(
            "select payload from outbox_events where tenant_id=%s and topic='api.changed' and idempotency_key=%s",
            self.t,
            key,
        )
        if prior:
            require(prior["payload"]["digest"] == digest)
            return prior["payload"]["result"]
        result = work()
        oid = result["id"]
        self.rows(
            "insert into audit_events(tenant_id,branch_id,actor_user_id,action,object_type,object_id,request_id) values(%s,%s,%s,%s,'api',%s,%s)",
            self.t,
            self.branch,
            self.user,
            self.action,
            oid,
            self.request_id,
        )
        self.rows(
            "insert into outbox_events(tenant_id,topic,object_id,idempotency_key,payload) values(%s,'api.changed',%s,%s,%s)",
            self.t,
            oid,
            key,
            json.dumps(
                {"digest": digest, "result": result, "action": self.action}, default=str
            ),
        )
        return result


def scope(
    request: Request,
    salon_id: UUID,
    location_id: UUID,
    actor: Annotated[tuple[str, str], Depends(identity)],
    idempotency_key: Annotated[UUID | None, Header()] = None,
):
    url = require(os.getenv("SALON_DATABASE_URL"), 503)
    if request.method != "GET":
        require(idempotency_key, 400)
    with closing(connect(url)) as conn:
        d = Scope(conn)
        d.rows("set local search_path=pg_catalog,salon")
        d.rows("set local statement_timeout='5s'")
        require(
            d.one("select row_security_active('salon.appointments') as ok")["ok"], 503
        )
        d.t, d.branch = salon_id, location_id
        d.key, d.path, d.action, d.request_id = (
            idempotency_key,
            request.url.path,
            request.scope["endpoint"].__name__,
            request.state.rid,
        )
        d.user = require(
            d.one(
                "select id from users where identity_issuer=%s and identity_subject=%s and disabled_at is null",
                *actor,
            ),
            401,
        )["id"]
        d.rows(
            "select set_config('salon.tenant_id',%s,true),set_config('salon.actor_user_id',%s,true)",
            str(d.t),
            str(d.user),
        )
        b = require(
            d.one(
                """select b.currency,b.time_zone,m.id member,c.id customer,s.id staff
  from branches b join tenants t on b.tenant_id=t.id
  left join tenant_members m on m.tenant_id=t.id and m.user_id=%s and m.status='active'
  left join customers c on c.tenant_id=t.id and c.user_id=%s and c.anonymized_at is null
  left join staff s on s.member_id=m.id and s.status='active' and exists(select from staff_branches sb where sb.staff_id=s.id and sb.branch_id=b.id and sb.active)
  where t.id=%s and b.id=%s and b.status='active' and t.status='active'
  and exists(select from tenant_subscriptions where tenant_id=t.id and ended_at is null and (status='active' or status='trial' and trial_ends_at>now() or status='past_due' and access_grace_ends_at>now()))""",
                d.user,
                d.user,
                d.t,
                d.branch,
            ),
            404,
        )
        d.currency, d.zone = b["currency"], b["time_zone"]
        d.member, d.customer, d.staff = b["member"], b["customer"], b["staff"]
        require(d.member or d.customer, 403)
        d.permissions = {
            r["permission_code"]
            for r in d.rows(
                """select p.permission_code from member_role_grants g join role_permissions p using(tenant_id,role_id)
  join branches b on b.id=%s and b.tenant_id=g.tenant_id where g.member_id=%s
  and (g.branch_id is null or g.branch_id=b.id) and (g.region_id is null or g.region_id=b.region_id) and (g.brand_id is null or g.brand_id=b.brand_id)""",
                d.branch,
                d.member,
            )
        }
        yield d
        conn.commit()
