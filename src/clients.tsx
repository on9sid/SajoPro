import { useState } from "react";
import { Card, Records, Form, type Context } from "./ui";
import { VisitList } from "./booking";
import { day, money, type Row } from "./data";

export function Clients(c: Context) {
  const { s, t, visits, save, go } = c;
  const [segment, setSegment] = useState("All");
  const [csv, setCsv] = useState("");
  const [warning, setWarning] = useState("");
  const [pending, setPending] = useState<Row[]>([]);
  const [adding, setAdding] = useState(false);
  const clients = s.lists.clients;
  const client =
    clients.find((x) => x.Name === s.settings.client?.Name) || clients[0];
  const related = visits.filter((v) => v.name === client.Name);
  function upload() {
    const lines = csv
      .trim()
      .split(/\r?\n/)
      .filter((line) => line.trim());
    const imported: Row[] = [];
    for (const line of lines) {
      const [Name, Phone, ...rest] = line.split(",").map((x) => x.trim());
      if (
        !Name ||
        !/^\d{10}$/.test(Phone) ||
        rest.length ||
        [...clients, ...imported].some(
          (x) =>
            x.Phone === Phone || x.Name.toLowerCase() === Name.toLowerCase(),
        )
      ) {
        setWarning("Invalid or duplicate row: " + line);
        setPending([]);
        return;
      }
      imported.push({ Name, Phone, Marketing: "No", _batch: "latest" });
    }
    setWarning("");
    setPending(imported);
  }
  if (t === 1)
    return (
      <Card title={clients.length + " clients"}>
        <Records
          rows={clients}
          add={() => setAdding(true)}
          select={(r) => {
            save({ settings: { ...s.settings, client: r } }, "");
            go(14, 2);
          }}
        />
        {adding && (
          <Form
            fields={["Name", "Phone|tel", "Marketing|select|No|Yes"]}
            submit="Create client"
            onSave={(r) => {
              if (clients.some((x) => x.Name === r.Name || x.Phone === r.Phone))
                return "Review the existing profile first.";
              save(
                { lists: { ...s.lists, clients: [r, ...clients] } },
                "Client created",
              );
              setAdding(false);
            }}
          />
        )}
        <details>
          <summary>Import clients from CSV</summary>
          <label>
            Paste name, phone (one client per line)
            <textarea
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value);
                setPending([]);
              }}
            />
          </label>
          <button onClick={upload}>Validate & preview</button>
          {warning && <p className="error">{warning}</p>}
          {!!pending.length && (
            <>
              <Records rows={pending} />
              <button
                className="primary"
                onClick={() => {
                  save(
                    {
                      lists: {
                        ...s.lists,
                        clients: [
                          ...pending,
                          ...clients.map((r) => ({ ...r, _batch: "" })),
                        ],
                      },
                    },
                    "Clients imported",
                  );
                  setPending([]);
                  setCsv("");
                }}
              >
                Import {pending.length} clients
              </button>
            </>
          )}
          {clients.some((x) => x._batch) && (
            <button
              onClick={() => {
                if (confirm("Undo the last import?"))
                  save(
                    {
                      lists: {
                        ...s.lists,
                        clients: clients.filter((x) => !x._batch),
                      },
                    },
                    "Import reversed",
                  );
              }}
            >
              Undo last import
            </button>
          )}
        </details>
      </Card>
    );
  if (t === 4) {
    const matches = clients.filter(
      (r) =>
        segment === "All" ||
        (segment === "Marketing consent"
          ? r.Marketing === "Yes"
          : visits.filter((v) => v.name === r.Name && v.paid).length > 1),
    );
    return (
      <Card title={matches.length + " matches"}>
        <label>
          Audience
          <select value={segment} onChange={(e) => setSegment(e.target.value)}>
            <option>All</option>
            <option>Marketing consent</option>
            <option>Repeat customers</option>
          </select>
        </label>
        <button
          onClick={() =>
            save(
              { settings: { ...s.settings, segment: { Name: segment } } },
              "Segment saved",
            )
          }
        >
          Save audience
        </button>
        <Records rows={matches} />
      </Card>
    );
  }
  return (
    <Card
      title={client.Name}
      action={<button onClick={() => go(14)}>Change client</button>}
    >
      {t === 2 ? (
        <>
          <p>
            {client.Phone || "No phone saved"} • {related.length} visits •{" "}
            {money(
              related.reduce((a, v) => a + (v.paid || 0) - (v.refund || 0), 0),
            )}{" "}
            collected
          </p>
          <Form
            fields={[
              "Phone?|tel",
              "Marketing|select|No|Yes",
              "Preferences?|textarea",
            ]}
            initial={{ ...client, "Phone?": client.Phone || "" }}
            submit="Update profile"
            onSave={(r) => {
              if (
                r["Phone?"] &&
                clients.some((x) => x !== client && x.Phone === r["Phone?"])
              )
                return "This phone belongs to another profile.";
              save(
                {
                  lists: {
                    ...s.lists,
                    clients: clients.map((x) =>
                      x === client
                        ? {
                            ...x,
                            Phone: r["Phone?"],
                            Marketing: r.Marketing,
                            "Preferences?": r["Preferences?"],
                          }
                        : x,
                    ),
                  },
                },
                "Profile and consent updated",
              );
            }}
          />
        </>
      ) : t === 3 ? (
        <VisitList c={c} items={related} />
      ) : (
        <>
          <Form
            fields={["Note|textarea"]}
            submit="Add private note"
            onSave={(r) =>
              save(
                {
                  lists: {
                    ...s.lists,
                    notes: [
                      {
                        ...r,
                        Client: client.Name,
                        Author: "Owner",
                        Time: new Date().toLocaleString(),
                      },
                      ...(s.lists.notes || []),
                    ],
                  },
                },
                "Private note saved",
              )
            }
          />
          <Records
            rows={(s.lists.notes || []).filter((x) => x.Client === client.Name)}
          />
        </>
      )}
    </Card>
  );
}

export function Plans(c: Context) {
  const { s, t, save } = c;
  const plan = s.settings.plan || { Name: "Essential", Renewal: day(30) };
  return (
    <Card title={"Current plan • " + plan.Name}>
      <p>
        Demo subscription • active until {plan.Renewal}. Prices are
        illustrative.
      </p>
      {t === 3 ? (
        <Records rows={s.lists.billing || []} />
      ) : (
        s.lists.plans
          .filter((r) => t === 2 || r.Name === plan.Name)
          .map((r, i) => {
            const price =
              r["Monthly price"] ||
              ({ Essential: "499", Growth: "999", Scale: "1999" } as Row)[
                r.Name
              ] ||
              "0";
            return (
              <div className="record" key={i}>
                <span className="grow">
                  <strong>
                    {r.Name} • {money(+price)}/month
                  </strong>
                  <small>
                    {r.Name === "Essential"
                      ? "Bookings, queue and billing"
                      : r.Name === "Growth"
                        ? "Essential plus campaigns and loyalty"
                        : "Growth plus multi-branch reporting"}
                  </small>
                </span>
                <button
                  onClick={() => {
                    if (!navigator.onLine)
                      return c.notice("Reconnect for checkout");
                    const renewal =
                      r.Name === plan.Name
                        ? new Date(plan.Renewal)
                        : new Date();
                    renewal.setDate(renewal.getDate() + 30);
                    if (confirm("Simulate " + money(+price) + " for 30 days?"))
                      save(
                        {
                          settings: {
                            ...s.settings,
                            plan: {
                              Name: r.Name,
                              Renewal: renewal.toISOString().slice(0, 10),
                            },
                          },
                          lists: {
                            ...s.lists,
                            billing: [
                              {
                                Name: r.Name,
                                Date: day(),
                                Amount: money(+price),
                                Status: "Paid",
                              },
                              ...(s.lists.billing || []),
                            ],
                          },
                        },
                        "Demo plan activated",
                      );
                  }}
                >
                  {plan.Name === r.Name ? "Renew" : "Select"}
                </button>
              </div>
            );
          })
      )}
    </Card>
  );
}
