import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { type Context, Form, Card, Badge, Empty, Avatar } from "./ui";
import {
  type Entry,
  day,
  clock,
  conflict,
  money,
  finished,
  waitRange,
} from "./data";
import { pathFor } from "./catalog";

export function VisitList({
  c,
  items,
  choose,
}: {
  c: Context;
  items: Entry[];
  choose?: (v: Entry) => void;
}) {
  const [query, setQuery] = useState("");
  const rows = items.filter((v) =>
    [v.name, v.staff, v.service, v.id]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <input
        aria-label="Find a visit"
        placeholder="Find client, token or stylist…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {rows.map((v) => (
        <button
          key={v.id}
          className="record plain"
          onClick={() => (choose ? choose(v) : c.open(v))}
        >
          <Avatar name={v.name} />
          <span className="grow">
            <strong>
              {v.name} · {v.service}
            </strong>
            <small>
              {v.date} · {clock(v.time)} · {v.staff} · {v.id}
            </small>
          </span>
          <Badge>{v.status}</Badge>
        </button>
      ))}
      {!rows.length && <Empty>No matching visits.</Empty>}
    </>
  );
}
export function Booking(c: Context) {
  const { s, id, t, go, save, visits, current } = c;
  const guest = s.role === 2,
    queue = id === 13 || id === 32,
    editing = id === 31 || (id === 12 && t === 5);
  const old = editing && current?.status === "Confirmed" ? current : undefined;
  const { services } = s.lists;
  const team =
    s.role === 3
      ? s.lists.team.filter((r) => r.Name === "Tara Bose")
      : s.lists.team;
  const rules = s.settings["26.3"];
  const draft = guest && !queue ? s.settings.booking || {} : {};
  const [service, setService] = useState(
    old?.service || draft.Service || services[0].Name,
  );
  const [staff, setStaff] = useState(
    old?.staff || draft.Stylist || "Anyone available",
  );
  const [date, setDate] = useState(old?.date || draft.Date || day(1));
  const [time, setTime] = useState(old?.time || draft.Time || "15:00");
  const selected = services.find((r) => r.Name === service) || services[0];
  const next = (step: number) => {
    save(
      {
        settings: {
          ...s.settings,
          booking: { Service: service, Stylist: staff, Date: date, Time: time },
        },
      },
      "",
    );
    go(30, step);
  };
  if (editing && !old)
    return (
      <Card title="Select a visit">
        <VisitList
          c={c}
          items={visits.filter((v) => v.status === "Confirmed")}
          choose={(v) => c.open(v, id, t)}
        />
      </Card>
    );
  if (id === 30 && t === 5)
    return (
      <Card title={current ? "Booking " + current.id : "Your appointments"}>
        {current && (
          <p>
            {current.service} with {current.staff} on {current.date} at{" "}
            {clock(current.time)}
          </p>
        )}
        <button onClick={() => go(31)}>Manage appointments</button>
      </Card>
    );
  const step = id === 30 ? t : 0;
  const now = new Date().toTimeString().slice(0, 5);
  const slots = Array.from(
    { length: 24 },
    (_, i) =>
      String(9 + Math.floor(i / 2)).padStart(2, "0") + (i % 2 ? ":30" : ":00"),
  ).filter(
    (slot) =>
      (date > day() || (date === day() && slot > now)) &&
      team.some(
        (r) =>
          (staff === "Anyone available" || r.Name === staff) &&
          !conflict(s, {
            id: old?.id || "",
            name: "",
            staff: r.Name,
            service,
            date,
            time: slot,
            price: +selected.Price,
            duration: +selected.Minutes,
            branch: s.branch,
            status: "Confirmed",
          }),
      ),
  );
  const show = (n: number) => !step || step === n;
  return (
    <Card
      title={
        queue
          ? "Join at " + s.branch
          : old
            ? "Change appointment"
            : s.settings["8.2"].Name + " • " + s.branch
      }
    >
      {show(1) && (
        <label>
          Service
          <select value={service} onChange={(e) => setService(e.target.value)}>
            {services.map((r) => (
              <option key={r.Name} value={r.Name}>
                {r.Name} · {money(+r.Price)} · {r.Minutes} min
              </option>
            ))}
          </select>
        </label>
      )}
      {show(2) && (
        <label>
          Stylist
          <select value={staff} onChange={(e) => setStaff(e.target.value)}>
            {["Anyone available", ...team.map((r) => r.Name)].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {show(3) && !queue && (
        <div className="pair">
          <label>
            Date
            <input
              type="date"
              min={day()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Start time
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
      )}
      {show(3) && !queue && (
        <details open={step === 3}>
          <summary>Available times ({slots.length})</summary>
          <div className="actions">
            {slots.map((slot) => (
              <button
                key={slot}
                aria-pressed={slot === time}
                onClick={() => setTime(slot)}
              >
                {clock(slot)}
              </button>
            ))}
          </div>
          {!slots.length && <Empty>Try another stylist or day.</Empty>}
        </details>
      )}
      {step === 4 && (
        <button className="text" onClick={() => next(3)}>
          Change time
        </button>
      )}
      {step > 0 && step < 4 ? (
        <button className="primary" onClick={() => next(step + 1)}>
          Continue
        </button>
      ) : (
        <>
          <p>
            {service} · {money(+selected.Price)} · {selected.Minutes} min
            <br />
            {staff} {!queue && date + " • " + clock(time)}
          </p>
          <Form
            fields={[
              "Name",
              ...(guest ? ["Phone|tel"] : []),
              ...(queue
                ? ["Party size|number|1|10", "Arrival|select|Here|On the way"]
                : []),
            ]}
            initial={{ Name: old?.name || "", "Party size": "1" }}
            submit={
              queue
                ? "Get token"
                : old
                  ? "Save new time"
                  : "Confirm appointment"
            }
            onSave={(r) => {
              if (!navigator.onLine) return "Reconnect to confirm.";
              if (guest && s.settings["8.2"].Visibility === "Hidden")
                return "This salon is currently unavailable.";
              if (
                !queue &&
                (!date ||
                  !time ||
                  date < day() ||
                  (date === day() &&
                    time <= new Date().toTimeString().slice(0, 5)))
              )
                return "Choose a valid date and time.";
              const party = +r["Party size"] || 1;
              if (!Number.isInteger(party)) return "Enter a whole party size.";
              const v: Entry = {
                ...old,
                id: old?.id || "SP-" + (101 + s.visits.length),
                branch: s.branch,
                name: r.Name,
                service,
                staff,
                date: queue ? day() : date,
                time: queue ? new Date().toTimeString().slice(0, 5) : time,
                duration: +selected.Minutes * party,
                price: +selected.Price * party,
                guest: old?.guest ?? guest,
                party,
                status: queue
                  ? r.Arrival === "Here"
                    ? "Waiting"
                    : "Pending arrival"
                  : "Confirmed",
                joined: queue ? Date.now() : undefined,
                deposit:
                  old?.deposit ||
                  (!queue ? Math.min(+rules.Deposit || 0, +selected.Price) : 0),
              };
              const choices = team.filter(
                (r) =>
                  (staff === "Anyone available" || r.Name === staff) &&
                  r.Availability !== "Off duty",
              );
              const available = choices.find(
                (r) => queue || !conflict(s, { ...v, staff: r.Name }),
              );
              if (!available)
                return "No availability for this selection. Try another stylist or time.";
              v.staff = available.Name;
              const lists = { ...s.lists };
              if (!lists.clients.some((x) => x.Name === r.Name))
                lists.clients = [
                  { Name: r.Name, Marketing: "No" },
                  ...lists.clients,
                ];
              save(
                {
                  lists,
                  visits: old
                    ? s.visits.map((x) => (x.id === old.id ? v : x))
                    : [...s.visits, v],
                  selected: v.id,
                },
                v.id + " • " + v.status,
              );
              if (guest) go(queue ? 32 : 30, queue ? 2 : 5);
              else go(queue ? 13 : 12, queue ? 1 : 4);
            }}
          >
            {!queue && (
              <label className="check">
                <input required type="checkbox" />
                Accept policy • {rules.Policy} Deposit{" "}
                {money(+rules.Deposit || 0)} (demo)
              </label>
            )}
          </Form>
          {old && (
            <button
              className="danger"
              onClick={() => {
                if (confirm("Cancel this appointment?")) {
                  save(
                    {
                      visits: s.visits.map((x) =>
                        x.id === old.id ? { ...x, status: "Cancelled" } : x,
                      ),
                    },
                    "Appointment cancelled",
                  );
                  go(guest ? 31 : 12);
                }
              }}
            >
              Cancel appointment
            </button>
          )}
        </>
      )}
    </Card>
  );
}
export function Queue(c: Context) {
  const { s, id, t, go, save, visits, current, notice } = c;
  const guest = id === 32;
  const all = s.visits.filter(
    (v) => v.branch === s.branch && v.joined && !finished.includes(v.status),
  );
  const waiting = all.filter((v) => ["Called", "Waiting"].includes(v.status));
  const [refresh, setRefresh] = useState(0);
  const rows = visits.filter(
    (v) => v.joined && finished.includes(v.status) === (id === 13 && t === 5),
  );
  const selected = current && rows.includes(current) ? current : rows[0];
  if ((guest && t === 1) || (id === 13 && t === 2)) return <Booking {...c} />;
  if (id === 13 && t === 3)
    return (
      <Card title="Reception QR">
        <QRCodeSVG value={location.origin + pathFor(32)} size={152} />
        <Form
          fields={["Grace|number|0|60"]}
          initial={s.settings["13.3"]}
          submit="Save grace period (minutes)"
          onSave={(r) =>
            save(
              { settings: { ...s.settings, "13.3": r } },
              "Grace period saved",
            )
          }
        />
      </Card>
    );
  if (id === 13 && t === 5)
    return (
      <Card>
        <VisitList
          c={c}
          items={rows}
          choose={(v) => notice(v.id + " • " + v.status)}
        />
      </Card>
    );
  const v = selected;
  const offer = s.lists.services.find((x) => x.Name === "Head massage");
  const pending = s.settings["offer-" + v?.id]?.Status;
  const request = (Status: string) =>
    save(
      { settings: { ...s.settings, ["offer-" + v.id]: { Status } } },
      "Add-on " + Status,
    );
  function change(status: string, patch: Partial<Entry> = {}) {
    const updated = { ...v, ...patch, status };
    if (status === "Ready to bill") updated.completed = Date.now();
    if (status === "Serving" && v.status !== "Serving") {
      updated.started = Date.now();
      updated.time = new Date().toTimeString().slice(0, 5);
      const error = conflict(s, updated);
      if (error) return notice(error);
    }
    save(
      { visits: s.visits.map((x) => (x.id === v.id ? updated : x)) },
      v.id + " • " + status,
    );
  }
  return (
    <div className={guest ? "" : "pair queue-layout"}>
      {!guest && (
        <Card
          title="Queue"
          action={
            id === 13 && (
              <button className="primary" onClick={() => go(13, 2)}>
                Add walk-in
              </button>
            )
          }
        >
          <VisitList c={c} items={rows} choose={(v) => c.open(v, id, t)} />
        </Card>
      )}
      <Card title={v ? "Token " + v.id : "No active token"}>
        {v ? (
          <>
            <Badge>{v.status}</Badge>
            <h2>{v.service}</h2>
            <p>
              {v.name} · {v.staff} · Party of {v.party || 1}
            </p>
            {waiting.includes(v) && (
              <>
                <h2>
                  #{waiting.indexOf(v) + 1} in line • {waitRange(s, v)}
                </h2>
                <small key={refresh}>
                  Estimated at {new Date().toLocaleTimeString()}
                </small>
              </>
            )}
            {offer &&
              v.guest &&
              waiting.includes(v) &&
              v.service !== offer.Name &&
              pending !== "accepted" && (
                <section className="block">
                  <strong>
                    Optional • {offer.Name} +{money(+offer.Price)} /{" "}
                    {offer.Minutes} min
                  </strong>
                  {guest && !pending && (
                    <button onClick={() => request("requested")}>
                      Ask for availability
                    </button>
                  )}
                  {!guest && pending === "requested" && (
                    <button onClick={() => request("approved")}>
                      Approve extra time
                    </button>
                  )}
                  {guest && pending === "approved" && (
                    <button
                      onClick={() => {
                        const updated = {
                          ...v,
                          duration: v.duration + Number(offer.Minutes),
                          price: v.price + Number(offer.Price),
                          service: v.service + " + " + offer.Name,
                        };
                        save(
                          {
                            visits: s.visits.map((x) =>
                              x === v ? updated : x,
                            ),
                            settings: {
                              ...s.settings,
                              ["offer-" + v.id]: { Status: "accepted" },
                            },
                          },
                          "Add-on accepted",
                        );
                      }}
                    >
                      Accept add-on
                    </button>
                  )}
                  {pending && <small>{pending}</small>}
                </section>
              )}
            <div className="actions">
              <button onClick={() => setRefresh(refresh + 1)}>Refresh</button>
              {v.status === "Pending arrival" && (
                <button onClick={() => change("Waiting")}>Check in</button>
              )}
              {!guest && (
                <>
                  {v.status === "Waiting" && (
                    <button
                      className="primary"
                      onClick={() => change("Called")}
                    >
                      Call client
                    </button>
                  )}
                  {v.status === "Called" && (
                    <button
                      className="primary"
                      onClick={() => change("Serving")}
                    >
                      Start service
                    </button>
                  )}
                  {v.status === "Serving" && (
                    <button onClick={() => change("Ready to bill")}>
                      Finish service
                    </button>
                  )}
                  {v.status === "Ready to bill" && id === 13 && (
                    <button onClick={() => c.open(v, 15)}>Create bill</button>
                  )}
                  {waiting.includes(v) && (
                    <button
                      onClick={() => {
                        const reason = prompt("Reason for moving to the back?");
                        if (reason?.trim())
                          save(
                            {
                              visits: [
                                ...s.visits.filter((x) => x !== v),
                                { ...v, status: "Waiting" },
                              ],
                            },
                            v.id + " requeued • " + reason,
                          );
                      }}
                    >
                      Requeue
                    </button>
                  )}
                  {id === 13 && waiting.includes(v) && (
                    <button
                      onClick={() => {
                        const eta = prompt("New estimate in minutes");
                        if (!eta || !(+eta >= 0)) return;
                        const reason = prompt("Reason for change");
                        if (reason?.trim())
                          save(
                            {
                              visits: s.visits.map((x) =>
                                x === v ? { ...x, eta } : x,
                              ),
                            },
                            v.id + " ETA adjusted • " + reason,
                          );
                      }}
                    >
                      Adjust estimate
                    </button>
                  )}
                </>
              )}
              {!guest && waiting.includes(v) && (
                <button
                  onClick={() => {
                    if (confirm("Record no-show?")) change("No-show");
                  }}
                >
                  No-show
                </button>
              )}
              {guest && (
                <button onClick={() => go(33)}>Explore while waiting</button>
              )}
              {v.status !== "Serving" && v.status !== "Ready to bill" && (
                <button
                  onClick={() => {
                    if (confirm("Leave queue?")) change("Left");
                  }}
                >
                  Leave queue
                </button>
              )}
            </div>
          </>
        ) : (
          <button
            onClick={() =>
              go(guest ? 32 : id === 13 ? 13 : 42, id === 13 ? 2 : 1)
            }
          >
            {guest ? "Join queue" : id === 13 ? "Register walk-in" : "Today"}
          </button>
        )}
      </Card>
    </div>
  );
}
