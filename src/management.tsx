import { useState } from "react";
import { groups } from "./catalog";
import { day, money, type Row } from "./data";
import { Card, Form, Records, Badge, type Context } from "./ui";
import { Clients, Plans } from "./clients";
import Operations from "./operations";
const fields: Record<string, string[]> = {
  "8.2": ["Name", "Locality", "Visibility|select|Published|Hidden"],
  "8.3": ["Opens|time", "Closes|time"],
  "8.4": ["Caption", "Photo URL|url"],
  "9.2": ["Name", "City", "Region?", "Brand?"],
  "10.2": ["Name", "Price|number|1", "Minutes|number|1", "Category"],
  "10.3": ["Category"],
  "10.4": ["Package", "Services", "Price|number|1", "Expiry|date"],
  "11.2": [
    "Name",
    "Role",
    "Skills?",
    "Commission|number|0|100",
    "Start|time",
    "End|time",
    "Availability|select|On duty|Off duty",
  ],
  "11.4": ["Name", "Action|select|Clock in|Clock out"],
  "11.5": ["Name", "Start|time", "End|time"],
  "11.6": ["Name", "Date|date", "Reason"],
  "14.1": ["Name", "Phone|tel", "Marketing|select|No|Yes"],
  "14.5": ["Customer", "Note|textarea"],
  "16.2": ["Name", "Stock|number|0", "Minimum|number|0", "Price|number|1"],
  "16.4": ["Supplier", "Phone|tel"],
  "16.5": ["Supplier", "Product", "Quantity|number|1"],
  "17.2": [
    "Campaign",
    "Scheduled date|date",
    "Audience|select|All opted in|Returning|New",
    "Budget|number|1",
    "Frequency cap|number|1",
    "Message|textarea",
  ],
  "18.2": ["Name", "Code", "Discount|number|1|100", "Expiry|date"],
  "19.1": ["Points per visit|number|0", "Expiry days|number|1"],
  "19.2": ["Reward", "Points|number|1"],
  "20.1": ["Referral code", "Points|number|1"],
  "21.2": ["Title", "Content|textarea"],
  "21.3": ["Activity", "Minutes|number|1"],
  "22.2": ["Review", "Response|textarea"],
  "22.3": ["Complaint", "Assigned to", "Resolution?"],
  "26.1": [
    "Currency|select|INR",
    "Time zone|select|Asia/Kolkata",
    "Booking buffer|number|0",
  ],
  "26.2": ["Invite email|email", "Role|select|Staff|Owner|Provider", "Branch"],
  "26.3": ["Tax|number|0|100", "Deposit|number|0", "Policy|textarea"],
  "26.4": ["Reminders|select|On|Off", "Quiet from|time", "Quiet until|time"],
  "43.3": ["Availability|select|On duty|Off duty"],
  "46.3": ["Date|date", "Reason"],
  "49.1": ["Name", "City", "Owner email|email"],
  "50.1": ["Customer", "Email|email"],
  "50.2": ["Owner", "Email|email"],
  "50.3": ["Staff", "Email|email"],
  "51.1": ["Name", "Segment", "Monthly price|number|0"],
  "51.2": ["Salon", "Plan", "Renewal|date"],
  "51.3": ["Invoice", "Amount|number|0"],
  "52.1": ["Title", "Body|textarea"],
  "52.2": ["Category"],
  "52.3": ["Activity", "Content|textarea"],
  "53.1": ["Campaign", "Budget|number|1"],
  "53.2": ["Announcement", "Body|textarea"],
  "53.3": ["Promotion", "Expiry|date"],
  "54.1": ["Subject", "Details|textarea"],
  "54.2": ["Complaint", "Assigned to"],
  "54.3": ["Dispute", "Invoice", "Reason"],
  "56.2": ["Event", "Severity|select|Low|High"],
  "56.3": ["Role", "Access|select|Support|Administrator"],
  "56.4": ["Public discovery|select|On|Off"],
  "0.2": [
    "Client",
    "Service",
    "Venue",
    "Distance (km)|number|0",
    "Date|date",
    "Time|time",
    "Trial?|date",
  ],
  "0.4": [
    "Name",
    "Area",
    "Radius (km)|number|1",
    "Travel fee|number|0",
    "Buffer|number|0",
    "Start|time",
    "End|time",
  ],
};
const names: Record<string, string> = {
  "9.2": "branches",
  "10.2": "services",
  "11.2": "team",
  "11.4": "attendance",
  "11.6": "leave",
  "14.1": "clients",
  "16.2": "products",
  "17.2": "campaigns",
  "18.2": "offers",
  "19.2": "rewards",
  "21.2": "content",
  "22.3": "complaints",
  "46.3": "leave",
  "49.1": "salons",
  "51.1": "plans",
  "54.1": "tickets",
  "54.2": "complaints",
  "0.2": "jobs",
};
const mappings: Record<string, string> = {
  "9.1": "9.2",
  "9.3": "9.2",
  "10.1": "10.2",
  "11.1": "11.2",
  "11.3": "11.2",
  "14.2": "14.1",
  "16.1": "16.2",
  "17.1": "17.2",
  "17.3": "17.2",
  "17.4": "17.2",
  "18.1": "18.2",
  "18.3": "18.2",
  "49.2": "49.1",
  "49.3": "49.1",
  "0.1": "0.2",
  "0.3": "0.2",
  "0.5": "0.2",
};
function Jobs({ c }: { c: Context }) {
  const { s, t, go, save } = c;
  const jobs = s.lists.jobs || [],
    profile = s.settings["0.4"] || {};
  const guest = s.role === 2;
  const stages = [
    "Pending",
    "Quoted",
    "Accepted",
    "Confirmed",
    "En route",
    "Arrived",
    "Serving",
    "Completed",
  ];
  return (
    <Card
      title="Doorstep & bridal"
      action={<button onClick={() => go(0, 2)}>New enquiry</button>}
    >
      {jobs
        .filter(
          (r) =>
            (!guest || r._guest === "yes") &&
            (t === 5
              ? ["Completed", "Cancelled"].includes(r.Status)
              : !["Completed", "Cancelled"].includes(r.Status)),
        )
        .map((r) => {
          const update = (Status: string, patch: Row = {}) =>
            save(
              {
                lists: {
                  ...s.lists,
                  jobs: jobs.map((x) =>
                    x === r ? { ...r, ...patch, Status } : x,
                  ),
                },
              },
              r.Client + " • " + Status,
            );
          const canQuote = !guest && ["Pending", "Quoted"].includes(r.Status);
          return (
            <section className="block" key={r._id}>
              <div className="between">
                <h2>{r.Client}</h2>
                <Badge>{r.Status}</Badge>
              </div>
              <p>
                {r.Service} • {r.Venue} • {r.Date} at {r.Time}
              </p>
              {r.Total && (
                <p>
                  Quote v{r.Version} • {money(+r.Total)} incl. travel • deposit{" "}
                  {money(+r.Deposit)} • expires {r.Expiry} • {r.Policy}
                </p>
              )}
              {canQuote && (
                <Form
                  fields={[
                    "Fee|number|1",
                    "Deposit|number|0",
                    "Expiry|date",
                    "Policy",
                  ]}
                  submit="Issue quote"
                  onSave={(v) => {
                    const total = +v.Fee + Number(profile["Travel fee"] || 0);
                    if (+v.Deposit > total || v.Expiry < day())
                      return "Check deposit and expiry.";
                    update("Quoted", {
                      ...v,
                      Version: String(Number(r.Version || 0) + 1),
                      Total: String(total),
                    });
                  }}
                />
              )}
              <div className="actions">
                {guest && r.Status === "Quoted" && r.Expiry >= day() && (
                  <button onClick={() => update("Accepted")}>
                    Accept quote
                  </button>
                )}
                {guest && r.Status === "Accepted" && r.Expiry >= day() && (
                  <button
                    onClick={() => {
                      if (navigator.onLine) update("Confirmed");
                      else c.notice("Reconnect to confirm");
                    }}
                  >
                    Pay demo deposit
                  </button>
                )}
                {!guest &&
                  stages.indexOf(r.Status) >= 3 &&
                  stages.indexOf(r.Status) < 7 && (
                    <button
                      onClick={() =>
                        update(stages[stages.indexOf(r.Status) + 1])
                      }
                    >
                      {stages[stages.indexOf(r.Status) + 1]}
                    </button>
                  )}
                {t !== 5 && (
                  <button
                    onClick={() => {
                      if (confirm("Cancel job?")) update("Cancelled");
                    }}
                  >
                    Cancel job
                  </button>
                )}
              </div>
            </section>
          );
        })}
      {!jobs.length && <p>No enquiries yet.</p>}
    </Card>
  );
}
export default function Management(c: Context) {
  const { id, t, s, save, go, visits } = c;
  const route = id + "." + t,
    key = mappings[route] || route,
    list = names[key] || key;
  const [edit, setEdit] = useState<Row | null>(null),
    [show, setShow] = useState(false);
  const rows = s.lists[list] || [];
  const scoped = rows.filter(
    (r) =>
      (!r.Branch || r.Branch === s.branch || id >= 48) &&
      (id !== 46 || r.Name === "Ananya Roy"),
  );
  const isSetting = [
    "8.2",
    "8.3",
    "19.1",
    "20.1",
    "26.1",
    "26.3",
    "26.4",
    "43.3",
    "56.4",
    "0.4",
  ].includes(key);
  const replace = (row: Row, patch: Row) =>
    save(
      {
        lists: {
          ...s.lists,
          [list]: rows.map((x) => (x === row ? { ...x, ...patch } : x)),
        },
      },
      groups[id][t] + " updated",
    );
  if (id === 0 && t === 4 && s.role === 2)
    return (
      <Card title="Service area">
        <p>
          {s.settings["0.4"]?.Area || "Kolkata"} •{" "}
          {s.settings["0.4"]?.["Radius (km)"] || 15} km
        </p>
      </Card>
    );
  if (id === 0 && t !== 2 && (t !== 4 || s.role === 2)) return <Jobs c={c} />;
  if (id === 14) return <Clients {...c} />;
  if (id === 7) return <Operations {...c} id={23} t={1} />;
  if (route === "8.1")
    return (
      <Card title={s.settings["8.2"].Name}>
        <p>
          {s.settings["8.2"].Locality} • {s.settings["8.2"].Visibility}
        </p>
        <p>
          {s.settings["8.3"].Opens} – {s.settings["8.3"].Closes}
        </p>
        <button onClick={() => go(8, 2)}>Edit salon</button>
      </Card>
    );
  if (route === "43.2")
    return (
      <Card>
        <Records rows={s.lists.team.slice(0, 1)} />
      </Card>
    );
  if (id === 46 && t !== 3)
    return (
      <Card title="Attendance">
        {t === 1 && (
          <button
            className="primary"
            onClick={() => {
              const entries = s.lists.attendance || [];
              const Action =
                entries.find((x) => x.Name === "Ananya Roy")?.Action ===
                "Clock in"
                  ? "Clock out"
                  : "Clock in";
              save(
                {
                  lists: {
                    ...s.lists,
                    attendance: [
                      {
                        Name: "Ananya Roy",
                        Action,
                        Time: new Date().toLocaleString(),
                      },
                      ...entries,
                    ],
                  },
                },
                Action,
              );
            }}
          >
            {s.lists.attendance?.find((x) => x.Name === "Ananya Roy")
              ?.Action === "Clock in"
              ? "Clock out"
              : "Clock in"}
          </button>
        )}
        <Records
          rows={(s.lists.attendance || []).filter(
            (r) => r.Name === "Ananya Roy",
          )}
        />
      </Card>
    );
  if (id === 25) return <Plans {...c} />;
  if (["26.5", "56.1"].includes(route))
    return (
      <Card>
        <Records rows={s.history.map((Event) => ({ Event }))} />
      </Card>
    );
  if (id === 48 || id === 55)
    return (
      <Card title="Platform totals">
        <div className="metrics">
          {Object.entries({
            Salons: s.lists.salons.length,
            Verified: s.lists.salons.filter((r) => r.Status === "Verified")
              .length,
            Subscriptions: s.lists["51.2"]?.length || 0,
            Tickets: s.lists.tickets?.length || 0,
          }).map(([label, count], i) => (
            <div key={label} className={"metric tone" + i}>
              {label}
              <strong>{count}</strong>
            </div>
          ))}
        </div>
        <button onClick={() => go(49)}>Manage salons</button>
        <button onClick={() => go(54)}>Review tickets</button>
      </Card>
    );
  if (!fields[key])
    return (
      <Card title={groups[id][t]}>
        <Records
          rows={
            route === "22.1"
              ? s.lists.reviews || []
              : route === "19.3"
                ? s.lists.points || []
                : route === "20.2"
                  ? s.lists.referrals || []
                  : [
                      {
                        Activity: "Waiting visits",
                        Count: String(visits.filter((v) => v.joined).length),
                      },
                      {
                        Activity: "Content items",
                        Count: String(s.lists.content?.length || 0),
                      },
                    ]
          }
        />
      </Card>
    );
  const form = (
    <Form
      key={edit ? JSON.stringify(edit) : key}
      fields={fields[key]}
      initial={edit || s.settings[key] || {}}
      submit={
        isSetting || edit
          ? "Save changes"
          : "Add " + groups[id][0].replace(" Management", "").toLowerCase()
      }
      onSave={(r) => {
        if ((r.Start && r.Start >= r.End) || (r.Opens && r.Opens >= r.Closes))
          return "End time must be later than start.";
        if ((r.Date && r.Date < day()) || (r.Expiry && r.Expiry < day()))
          return "Choose today or a future date.";
        if (isSetting) {
          const lists = { ...s.lists };
          if (key === "43.3")
            lists.team = lists.team.map((x, i) => (i ? x : { ...x, ...r }));
          save(
            { settings: { ...s.settings, [key]: r }, lists },
            "Settings saved",
          );
          return;
        }
        if (
          [
            "branches",
            "team",
            "products",
            "services",
            "clients",
            "plans",
          ].includes(list) &&
          scoped.some(
            (x) => x !== edit && x.Name.toLowerCase() === r.Name.toLowerCase(),
          )
        )
          return "That name already exists.";
        const entry: Row = { ...edit, ...r };
        if (list === "products") {
          if (!Number.isInteger(+r.Stock))
            return "Stock must be a whole quantity.";
          if (edit && edit.Stock !== r.Stock)
            return "Use Stock Management to record a change and reason.";
          entry.Branch = s.branch;
        }
        if (list === "branches" && edit && r.Name !== edit.Name)
          return "Keep the branch name to retain linked records.";
        if (list === "team" && edit && r.Name !== edit.Name)
          return "Keep this name to preserve assigned visits.";
        if (list === "campaigns" && r["Scheduled date"] < day())
          return "Choose a future campaign date.";
        if (key === "46.3") entry.Name = "Ananya Roy";
        if (
          list === "leave" &&
          edit &&
          s.role === 1 &&
          edit.Status !== "Pending"
        )
          return "Only pending requests can be changed.";
        if (list === "attendance") entry.Time = new Date().toLocaleString();
        if (
          [
            "leave",
            "salons",
            "tickets",
            "complaints",
            "campaigns",
            "jobs",
            "16.5",
            "54.3",
          ].includes(list)
        )
          entry.Status = "Pending";
        if (list === "jobs") {
          const profile = s.settings["0.4"];
          if (+r["Distance (km)"] > Number(profile?.["Radius (km)"] || 15))
            return "Outside the provider’s coverage area.";
          if (
            rows.some(
              (x) =>
                x.Date === r.Date &&
                x.Status !== "Cancelled" &&
                Math.abs(
                  Date.parse(x.Date + "T" + x.Time) -
                    Date.parse(r.Date + "T" + r.Time),
                ) <
                  (90 + Number(profile?.Buffer || 30)) * 60000,
            )
          )
            return "This time overlaps a job or travel buffer.";
          entry._guest = s.role === 2 ? "yes" : "no";
          entry._id = String(rows.length);
        }
        const lists = {
          ...s.lists,
          [list]: edit
            ? rows.map((x) => (x === edit ? entry : x))
            : [entry, ...rows],
        };
        if (list === "products" && !edit)
          lists.stock = [
            {
              Name: r.Name,
              Change: r.Stock,
              Reason: "Opening stock",
              Branch: s.branch,
            },
            ...(s.lists.stock || []),
          ];
        if (key === "11.5") {
          if (!lists.team.some((x) => x.Name === r.Name))
            return "Enter an existing team member.";
          lists.team = lists.team.map((x) =>
            x.Name === r.Name ? { ...x, ...r } : x,
          );
        }
        save(
          {
            lists,
            ...(list === "branches" && edit?.Name === s.branch
              ? { branch: r.Name }
              : {}),
          },
          groups[id][t] + " saved",
        );
        setEdit(null);
        setShow(false);
        if (list === "jobs") go(0);
      }}
    />
  );
  return (
    <Card title={edit ? "Edit record" : groups[id][0]}>
      {isSetting ||
      edit ||
      show ||
      (key === route &&
        ["9.2", "10.2", "11.2", "16.2", "17.2", "18.2", "0.2"].includes(
          key,
        )) ? (
        form
      ) : (
        <>
          {list === "campaigns" && (
            <p>
              {s.lists.clients.filter((x) => x.Marketing === "Yes").length}{" "}
              clients opted in • Demo campaigns only
            </p>
          )}
          <Records
            rows={scoped}
            add={() => setShow(true)}
            select={(r) => setEdit(r)}
            extra={(r) => (
              <>
                {list === "products" && +r.Stock <= +r.Minimum && (
                  <Badge>Low stock</Badge>
                )}
                {r.Status === "Pending" && id !== 46 && (
                  <button
                    onClick={() =>
                      replace(r, {
                        Status:
                          list === "salons"
                            ? "Verified"
                            : id === 54 || id === 22
                              ? "Resolved"
                              : list === "campaigns"
                                ? "Approved draft"
                                : "Approved",
                      })
                    }
                  >
                    {id === 54 || id === 22 ? "Resolve" : "Approve"}
                  </button>
                )}
              </>
            )}
          />
        </>
      )}
      {(edit || show) && (
        <button
          onClick={() => {
            setEdit(null);
            setShow(false);
          }}
        >
          Cancel
        </button>
      )}
    </Card>
  );
}
