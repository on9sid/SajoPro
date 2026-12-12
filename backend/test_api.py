import os
from contextlib import closing
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from .core import identity
from .db import connect
from .main import app

client = TestClient(app)


def test_auth():
    assert client.get("/health/live").status_code == 200
    assert (
        client.get(f"/api/v1/salons/{uuid4()}/locations/{uuid4()}/services").status_code
        == 401
    )


@pytest.mark.skipif(
    not os.getenv("SALON_TEST_PORT"), reason="requires isolated local schema"
)
def test_flow(monkeypatch):
    port = int(os.environ["SALON_TEST_PORT"])
    url = f"@127.0.0.1:{port}/postgres"
    monkeypatch.setenv("SALON_DATABASE_URL", "postgres://qa_api" + url)
    u, t, b, m, s, w, r, h = [str(uuid4()) for _ in range(8)]
    with closing(connect("postgres://postgres" + url)) as c:
        c.cursor().execute(f"""
 set search_path=salon,public;
 do $$begin if not exists(select from pg_roles where rolname='qa_api') then create role qa_api login; end if; end$$;
 grant usage on schema salon to qa_api;
 grant select,insert,update on all tables in schema salon to qa_api;
 insert into users(id,identity_issuer,identity_subject,display_name) values('{u}','test','{u}','Example');
 insert into platform_admins(user_id,access_level) values('{u}','administrator');
 insert into tenants(id,provisioning_key,segment,name,billing_currency,country_code,default_locale,created_by) values('{t}',gen_random_uuid(),'small_salon','QA','INR','IN','en','{u}');
 insert into brands(id,tenant_id,name) values('{h}','{t}','QA');
 insert into branches(id,tenant_id,brand_id,code,name,time_zone,currency) values('{b}','{t}','{h}','test','QA','UTC','INR');
 insert into tenant_subscriptions(tenant_id,billing_mode,status) values('{t}','manual','active');
 insert into tenant_members(id,tenant_id,user_id) values('{m}','{t}','{u}');
 insert into tenant_roles(id,tenant_id,name,code) values('{r}','{t}','QA','qa');
 insert into permission_codes values('payments.cash','QA'),('queue.manage','QA'),('appointments.manage','QA') on conflict do nothing;
 insert into role_permissions values('{t}','{r}','payments.cash'),('{t}','{r}','queue.manage'),('{t}','{r}','appointments.manage');
 insert into member_role_grants(tenant_id,role_id,member_id,branch_id) values('{t}','{r}','{m}','{b}');
 insert into staff(id,tenant_id,member_id,display_name) values('{w}','{t}','{m}','Worker');
 insert into staff_branches(tenant_id,staff_id,branch_id) values('{t}','{w}','{b}');
 insert into services(id,tenant_id,name,code,duration_minutes,price_minor,currency) values('{s}','{t}','Cut','CUT',30,50000,'INR');
 insert into branch_services(tenant_id,branch_id,service_id) values('{t}','{b}','{s}');
 insert into staff_skills(tenant_id,staff_id,service_id) values('{t}','{w}','{s}');
 insert into staff_shifts(tenant_id,branch_id,staff_id,starts_at,ends_at) values('{t}','{b}','{w}',now(),now()+interval '3 days');
 insert into branch_opening_hours(tenant_id,branch_id,iso_weekday,opens_at,closes_at) select '{t}','{b}',i,'08:00','21:00' from generate_series(1,7)i;
 """)
        c.commit()
    monkeypatch.setitem(app.dependency_overrides, identity, lambda: ("test", u))
    base = f"/api/v1/salons/{t}/locations/{b}/"

    def post(path, data=None, key=None, status=200):
        res = client.post(
            base + path, json=data, headers={"Idempotency-Key": key or str(uuid4())}
        )
        assert res.status_code == status, (path, res.text)
        return res.json()

    assert client.get(base + "services").json()[0]["id"] == s
    assert client.get(base.replace(t, str(uuid4())) + "services").status_code == 404
    start = datetime.now(UTC).replace(hour=12) + timedelta(days=1)
    data = {"service_id": s, "staff_id": w, "starts_at": start.isoformat()}
    key = str(uuid4())
    a = post("appointments", data, key)
    assert a == post("appointments", data, key)
    post("appointments", data, status=409)
    post("appointments/" + a["id"] + "/cancel")
    from concurrent.futures import ThreadPoolExecutor

    def reserve(_):
        return client.post(
            base + "appointments", json=data, headers={"Idempotency-Key": str(uuid4())}
        ).status_code

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(reserve, range(2))) == [200, 409]
    q = post("queue/check-in", {"service_id": s})
    assert post("queue/call-next")["id"] == q["id"]
    post("queue/call-next", status=409)
    l = post(
        "leave-requests",
        {
            "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(hours=1)).isoformat(),
            "reason": "personal",
        },
    )
    post("leave-requests/" + l["id"] + "/decision", {"state": "approved"}, status=403)

    visit = post("queue/" + q["id"] + "/start")["id"]
    post("visits/" + visit + "/complete")
    path = "visits/" + visit + "/cash-checkout"
    assert post(path)["total_minor"] == 50000
    post(path, status=409)


def test_token(monkeypatch):
    import time

    import jwt
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = private.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    monkeypatch.setenv("SALON_PUBLIC_KEY", public.decode())
    monkeypatch.setenv("SALON_ISSUER", "test")
    monkeypatch.setenv("SALON_AUDIENCE", "salon")
    monkeypatch.delenv("SALON_DATABASE_URL", raising=False)
    for aud, status in [("other", 401), ("salon", 503)]:
        token = jwt.encode(
            {
                "sub": "user",
                "iss": "test",
                "aud": aud,
                "iat": int(time.time()),
                "exp": int(time.time()) + 60,
            },
            private,
            algorithm="RS256",
        )
        res = client.get(
            f"/api/v1/salons/{uuid4()}/locations/{uuid4()}/staff",
            headers={"Authorization": "Bearer " + token},
        )
        assert res.status_code == status
        assert "no-store" in res.headers["cache-control"]
