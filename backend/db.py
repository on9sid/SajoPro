import ssl
from urllib.parse import unquote, urlsplit

import pg8000.dbapi as pg


def connect(url):
    u = urlsplit(url)
    return pg.connect(
        user=unquote(u.username),
        password=unquote(u.password or ""),
        host=u.hostname,
        port=u.port or 5432,
        database=u.path[1:],
        ssl_context=False
        if u.hostname in ("localhost", "127.0.0.1")
        else ssl.create_default_context(),
        timeout=10,
    )


class DB:
    def __init__(self, conn):
        self.conn = conn

    def rows(self, sql, *args):
        c = self.conn.cursor()
        c.execute(sql, args)
        if not c.description:
            return []
        return [dict(zip([v[0] for v in c.description], row)) for row in c.fetchall()]

    def one(self, *args):
        return next(iter(self.rows(*args)), None)
