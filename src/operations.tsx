import { useState } from "react";
import { Card, Form, Records, Empty, Badge, type Context } from "./ui";
import { day, money, clock, finished, conflict, type Entry } from "./data";
import { Booking, Queue, VisitList } from "./booking";
import Management from "./management";

function Calendar(c: Context) {
  const { id, t, s, go, save, open, current: v, visits, notice } = c;
  const staff = s.role === 1;
  const [date, setDate] = useState(day()),
    [person, setPerson] = useState("");
  const rows = visits
    .filter(
      (r) =>
        (!staff ||
          !["Waiting", "Called", "Pending arrival"].includes(r.status)) &&
        (!date || r.date === date) &&
        (!person || r.staff === person),
    )
    .sort((a, b) => a.time.localeCompare(b.time));
  if (id === 12 && [3, 5].includes(t)) return <Booking {...c} />;
  if ((id === 12 && t === 4) || id === 44) {
    if (!v)
      return (
        <Card title="Select an appointment">
          <VisitList c={c} items={visits} choose={(v) => open(v, id, t)} />
        </Card>
      );
    const change = (status: string) => {
      if (
        ["Cancelled", "No-show"].includes(status) &&
        !confirm("Mark " + status + "?")
      )
        return;
      save(
        {
          visits: s.visits.map((x) =>
            x.id === v.id
              ? {
                  ...x,
                  status,
                  completed:
                    status === "Ready to bill" ? Date.now() : x.completed,
                  started: status === "Serving" ? Date.now() : x.started,
                }
              : x,
          ),
        },
        v.id + " • " + status,
      );
    };
    return (
      <Card title={v.name} action={<Badge>{v.status}</Badge>}>
        <h2>
          {v.service} • {money(v.price)}
        </h2>
        <p>
          {v.date} at {clock(v.time)} · {v.duration} min with {v.staff}
        </p>
        <div className="actions">
          {v.status === "Confirmed" && (
            <>
              <button className="primary" onClick={() => change("Serving")}>
                Start service
              </button>
              {!staff && (
                <>
                  <button onClick={() => go(12, 5)}>Reschedule</button>
                  <button onClick={() => change("No-show")}>No-show</button>
                </>
              )}
            </>
          )}
          {v.status === "Serving" && (
            <button className="primary" onClick={() => change("Ready to bill")}>
              Complete service
            </button>
          )}
          {!staff && !finished.includes(v.status) && (
            <>
              {v.status !== "Blocked" && (
                <button onClick={() => go(15)}>Create bill</button>
              )}
              <button onClick={() => change("Cancelled")}>Cancel</button>
            </>
          )}
          {!staff && !!v.paid && (
            <button onClick={() => go(15, 3)}>Invoice</button>
          )}
          <button onClick={() => go(staff ? 42 : 12)}>Back to schedule</button>
        </div>
      </Card>
    );
  }
  return (
    <Card
      title={staff ? "My schedule" : "Schedule"}
      action={
        !staff && (
          <button className="primary" onClick={() => go(12, 3)}>
            New appointment
          </button>
        )
      }
    >
      <div className="pair">
        <label>
          Day
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {!staff && (
          <label>
            Stylist
            <select value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="">All stylists</option>
              {s.lists.team.map((r) => (
                <option key={r.Name}>{r.Name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {staff && (
        <div className="actions">
          <Badge>
            Shift {s.lists.team[0].Start} – {s.lists.team[0].End}
          </Badge>
          <button onClick={() => go(45)}>
            {visits.filter((v) => v.status === "Waiting").length} waiting
          </button>
        </div>
      )}
      <VisitList
        c={c}
        items={rows}
        choose={(v) => open(v, staff ? 44 : 12, staff ? 1 : 4)}
      />
      {!staff && (
        <details>
          <summary>Block time or a resource</summary>
          <Form
            fields={[
              "Reason",
              "Stylist|select|" + s.lists.team.map((r) => r.Name).join("|"),
              "Time|time",
              "Duration|number|1",
              "Resource?",
            ]}
            submit="Block time"
            onSave={(r) => {
              if (!date) return "Select a day.";
              const v = {
                id: "SP-" + (101 + s.visits.length),
                branch: s.branch,
                staff: r.Stylist,
                name: r.Reason,
                date,
                time: r.Time,
                duration: +r.Duration,
                price: 0,
                status: "Blocked",
                service: "Break",
                resource: r["Resource?"],
              };
              const error = conflict(s, v);
              if (error) return error;
              save({ visits: [...s.visits, v] }, "Time blocked");
            }}
          />
        </details>
      )}
      {staff && (
        <button
          onClick={() =>
            notice(
              "Shift • " + s.lists.team[0].Start + " – " + s.lists.team[0].End,
            )
          }
        >
          Shift details
        </button>
      )}
    </Card>
  );
}
function Billing(c: Context) {
  const { s, t, id, save, open, go, visits, current } = c;
  const guest = id === 38;
  const bill =
    t === 2 && current && s.settings.checkout?.visit === current.id
      ? s.settings.checkout
      : {};
  const [amount, setAmount] = useState(bill.amount || "0"),
    [tip, setTip] = useState(bill.tip || "0"),
    [product, setProduct] = useState(bill.product || "");
  const invoice = guest ? t === 2 || t === 4 : t === 3;
  const history = guest ? t === 3 : t === 4;
  const refund = !guest && t === 5;
  const rows = visits.filter((v) =>
    history || invoice || refund
      ? v.paid
      : !v.paid &&
        !finished.includes(v.status) &&
        ["Confirmed", "Serving", "Ready to bill"].includes(v.status),
  );
  const v = current && rows.includes(current) ? current : undefined;
  if (!v || history)
    return (
      <Card
        title={invoice || history || refund ? "Paid visits" : "Choose a visit"}
      >
        <VisitList
          c={c}
          items={rows}
          choose={(r) => open(r, id, history ? (guest ? 4 : 3) : t)}
        />
      </Card>
    );
  const coupon =
    v.guest && s.settings.coupon?.Expiry >= day() ? s.settings.coupon : null;
  const reduction = coupon
    ? Math.round((v.price * Number(coupon.Discount)) / 100)
    : 0;
  const item = s.lists.products.find(
    (r) => r.Name === product && r.Branch === s.branch,
  );
  const retail = Number(item?.Price || 0),
    subtotal = v.price + retail - Number(amount) - reduction,
    tax = Math.round((subtotal * Number(s.settings["26.3"].Tax)) / 100),
    total = subtotal + tax + Number(tip),
    due = total - (v.deposit || 0);
  return (
    <Card title={v.name + " • " + v.id} action={<Badge>{v.status}</Badge>}>
      <p>
        {v.service} · {v.staff} · {money(v.price)}
      </p>
      {invoice || refund ? (
        <>
          <p>
            {v.date} · {v.method} · {v.extra}
          </p>
          <h2>
            Paid {money(v.paid || 0)} • Refunded {money(v.refund || 0)}
          </h2>
          {refund ? (
            <Form
              fields={[
                "Amount|number|0.01|" + ((v.paid || 0) - (v.refund || 0)),
                "Reason",
              ]}
              submit="Record demo refund"
              onSave={(r) => {
                if (!navigator.onLine) return "Reconnect before refunding.";
                const returned = (v.refund || 0) + Number(r.Amount);
                save(
                  {
                    visits: s.visits.map((x) =>
                      x === v
                        ? {
                            ...v,
                            status:
                              returned === v.paid ? "Refunded" : "Completed",
                            refund: returned,
                          }
                        : x,
                    ),
                  },
                  v.id + " refund " + r.Amount + " • " + r.Reason,
                );
                go(15, 3);
              }}
            />
          ) : (
            <div className="actions">
              <button onClick={() => window.print()}>Print invoice</button>
              {!guest && <button onClick={() => go(15, 5)}>Refund</button>}
              <button onClick={() => go(guest ? 30 : 12, guest ? 1 : 3)}>
                Rebook
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {!guest && (
            <>
              <label>
                Retail add-on
                <select
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                >
                  <option value="">None</option>
                  {s.lists.products
                    .filter((r) => r.Branch === s.branch && +r.Stock > 0)
                    .map((r) => (
                      <option key={r.Name} value={r.Name}>
                        {r.Name} • {money(+r.Price)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Discount (₹)
                <input
                  type="number"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
            </>
          )}
          <label>
            Tip (₹)
            <input
              type="number"
              min="0"
              value={tip}
              onChange={(e) => setTip(e.target.value)}
            />
          </label>
          {coupon && (
            <p>
              {coupon.Code} • −{money(reduction)}
            </p>
          )}
          <p>
            Tax {money(tax)} · Deposit {money(v.deposit || 0)}
          </p>
          <h2>Balance {money(due)}</h2>
          <Form
            fields={["Method|select|UPI|Cash|Card", "Cash split?|number|0"]}
            submit={
              t === 1 && !guest ? "Continue to checkout" : "Record demo payment"
            }
            onSave={(r) => {
              if (!navigator.onLine) return "Reconnect to accept payment.";
              const split = Number(r["Cash split?"]);
              if (
                +amount < 0 ||
                subtotal < 0 ||
                +tip < 0 ||
                due < 0 ||
                total <= 0 ||
                split > due ||
                (split && r.Method === "Cash")
              )
                return "Check discount, tip and split amounts.";
              if (t === 1 && !guest) {
                save(
                  {
                    settings: {
                      ...s.settings,
                      checkout: { amount, tip, product, visit: v.id, ...r },
                    },
                  },
                  "Bill prepared",
                );
                go(15, 2);
                return;
              }
              const updated = {
                ...v,
                paid: total,
                tax,
                tip: Number(tip),
                completed: v.completed || Date.now(),
                status: "Completed",
                method:
                  r.Method +
                  " " +
                  money(due - split) +
                  (split ? " + Cash " + money(split) : ""),
                extra: [
                  product,
                  "Discount " + money(+amount + reduction),
                  "Tax " + money(tax),
                  "Tip " + money(+tip),
                  "Deposit " + money(v.deposit || 0),
                ]
                  .filter(Boolean)
                  .join(" · "),
              };
              const lists = { ...s.lists };
              if (item) {
                lists.products = lists.products.map((p) =>
                  p === item ? { ...p, Stock: String(+p.Stock - 1) } : p,
                );
                lists.stock = [
                  {
                    Name: item.Name,
                    Change: "-1",
                    Reason: v.id,
                    Branch: s.branch,
                  },
                  ...(lists.stock || []),
                ];
              }
              const settings = { ...s.settings };
              delete settings.checkout;
              if (coupon) delete settings.coupon;
              save(
                {
                  settings,
                  lists,
                  visits: s.visits.map((x) => (x === v ? updated : x)),
                },
                "Payment recorded • " + v.id,
              );
              go(id, guest ? 2 : 3);
            }}
            initial={
              s.settings.checkout?.visit === v.id ? s.settings.checkout : {}
            }
          />
        </>
      )}
    </Card>
  );
}
function Reports(c: Context) {
  const { visits, s, id, t, save } = c;
  const [from, setFrom] = useState(day(-6)),
    [to, setTo] = useState(day());
  const posted = visits.filter((v) => v.date >= from && v.date <= to);
  const paid = posted.filter((v) => v.paid);
  const net = (v: Entry) =>
    v.paid
      ? (v.paid - (v.tax || 0) - (v.tip || 0)) * (1 - (v.refund || 0) / v.paid)
      : 0;
  const total = paid.reduce((n, v) => n + net(v), 0);
  const costs = (s.lists.expenses || []).filter(
    (r) => r.Branch === s.branch && r.Date >= from && r.Date <= to,
  );
  const expense = costs.reduce((n, r) => n + Number(r.Amount), 0);
  const group =
    id === 24
      ? ["", "method", "name", "staff", "service", "status"][t]
      : "staff";
  const starts = posted.filter((v) => v.joined && v.started);
  const average = starts.length
    ? Math.round(
        starts.reduce(
          (n, v) => n + ((v.started || 0) - (v.joined || 0)) / 60000,
          0,
        ) / starts.length,
      )
    : 0;
  const rows = Array.from(
    new Set(posted.map((v) => v[group as keyof Entry] || "Unpaid")),
  ).map((key) => {
    const choices = posted.filter(
      (v) => (v[group as keyof Entry] || "Unpaid") === key,
    );
    const sales = choices.reduce((n, v) => n + net(v), 0);
    const commission = Number(
      s.lists.team.find((r) => r.Name === key)?.Commission || 0,
    );
    return {
      Item: String(key),
      Visits: String(choices.length),
      Sales: money(sales),
      ...(commission ? { Commission: money((sales * commission) / 100) } : {}),
    };
  });
  return (
    <Card title="Branch performance">
      <div className="pair">
        {[from, to].map((d, i) => (
          <label key={i}>
            {i ? "Through" : "From"}
            <input
              type="date"
              value={d}
              onChange={(e) => (i ? setTo : setFrom)(e.target.value)}
            />
          </label>
        ))}
      </div>
      {from > to ? (
        <Empty>Choose a valid range.</Empty>
      ) : (
        <>
          {id !== 47 && (
            <h2>
              Net sales {money(total)} · Expenses {money(expense)} · Balance{" "}
              {money(total - expense)}
            </h2>
          )}
          {id === 24 && t === 5 && (
            <p>
              Average wait {average} min •{" "}
              {posted.filter((v) => v.status === "Left").length} left •{" "}
              {starts.length} timed starts
            </p>
          )}
          {id === 23 && t === 2 ? (
            <>
              <Form
                fields={["Expense", "Amount|number|1", "Date|date"]}
                initial={{ Date: day() }}
                submit="Save expense"
                onSave={(r) =>
                  save(
                    {
                      lists: {
                        ...s.lists,
                        expenses: [
                          { ...r, Branch: s.branch },
                          ...(s.lists.expenses || []),
                        ],
                      },
                    },
                    "Expense saved",
                  )
                }
              />
              <Records rows={costs} />
            </>
          ) : (
            <Records rows={rows} />
          )}
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify({ from, to, rows }, null, 2)], {
                  type: "application/json",
                }),
              );
              a.download = "sajopro-report.json";
              a.click();
              URL.revokeObjectURL(a.href);
            }}
          >
            Export report
          </button>
          {id === 23 && (
            <button
              onClick={() =>
                save(
                  {
                    settings: {
                      ...s.settings,
                      close: { Date: to, Total: String(total) },
                    },
                  },
                  "Daily close • " + money(total),
                )
              }
            >
              Record close
            </button>
          )}
        </>
      )}
    </Card>
  );
}
export default function Operations(c: Context) {
  const { id, t, s, save } = c;
  if (id === 46 && t === 3)
    return (
      <Card title="My requests">
        <Form
          fields={["Date|date", "Reason"]}
          submit="Request leave"
          onSave={(r) => {
            if (r.Date < day()) return "Choose today or later.";
            if (
              s.lists.leave?.some(
                (x) => x.Name === "Ananya Roy" && x.Date === r.Date,
              )
            )
              return "Leave already requested.";
            save(
              {
                lists: {
                  ...s.lists,
                  leave: [
                    { Name: "Ananya Roy", ...r, Status: "Pending" },
                    ...(s.lists.leave || []),
                  ],
                },
              },
              "Leave requested",
            );
          }}
        />
        <Records
          rows={(s.lists.leave || []).filter((r) => r.Name === "Ananya Roy")}
        />
      </Card>
    );
  if (id === 13 || id === 45) return <Queue {...c} />;
  if (id === 12 || id === 42 || id === 44 || (id === 43 && t === 1))
    return <Calendar {...c} />;
  if (id === 15 || id === 38) return <Billing {...c} />;
  if ([23, 24, 47].includes(id)) return <Reports {...c} />;
  if (id === 16 && t === 3)
    return (
      <Card>
        <Form
          fields={[
            "Product|select|" +
              s.lists.products
                .filter((r) => r.Branch === s.branch)
                .map((r) => r.Name)
                .join("|"),
            "Change|number",
            "Reason",
          ]}
          submit="Update stock"
          onSave={(r) => {
            const item = s.lists.products.find(
              (p) => p.Name === r.Product && p.Branch === s.branch,
            );
            if (
              !item ||
              !Number.isInteger(+r.Change) ||
              !+r.Change ||
              +item.Stock + +r.Change < 0
            )
              return "Enter a whole quantity that leaves stock at or above zero.";
            save(
              {
                lists: {
                  ...s.lists,
                  products: s.lists.products.map((p) =>
                    p === item
                      ? { ...p, Stock: String(+p.Stock + +r.Change) }
                      : p,
                  ),
                  stock: [{ ...r, Branch: s.branch }, ...(s.lists.stock || [])],
                },
              },
              "Stock adjusted",
            );
          }}
        />
        <Records
          rows={(s.lists.stock || []).filter((r) => r.Branch === s.branch)}
        />
      </Card>
    );
  return <Management {...c} />;
}
