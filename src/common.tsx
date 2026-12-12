import { Card, Form, Records, type Context } from "./ui";
import { groups, roles, homes } from "./catalog";
export default function Common(c: Context) {
  const { id, t, s, save, go, notice } = c;
  const key = id + "." + t;
  if (id === 1) {
    const fields = [
      [],
      ["Email|email", "Password|password"],
      ["Name", "Email|email", "Password|password"],
      ["Code"],
      ["Email|email"],
      ["New password|password", "Repeat password|password"],
    ][t];
    return (
      <Card title="SajoPro demo">
        <p>Use fictional details. Demo code 123456. Passwords are discarded.</p>
        <Form
          fields={fields}
          submit={groups[id][t]}
          onSave={(r) => {
            if (t === 3 && r.Code !== "123456") return "Invalid demo code.";
            if (t === 5 && r["New password"] !== r["Repeat password"])
              return "Passwords must match.";
            if (t === 2 && s.settings.account?.Email === r.Email)
              return "Account exists. Sign in.";
            if (t === 2 || t === 4) {
              save(
                {
                  settings: {
                    ...s.settings,
                    challenge: { flow: String(t) },
                    ...(t === 2
                      ? { account: { Name: r.Name, Email: r.Email } }
                      : {}),
                  },
                },
                "Use code 123456",
              );
              go(1, 3);
              return;
            }
            if (t === 3 && s.settings.challenge?.flow === "4") {
              go(1, 5);
              return;
            }
            if (t === 5) {
              go(1);
              return;
            }
            save({ signedOut: false }, "Demo session started");
            go(t === 3 ? 2 : homes[s.role]);
          }}
        >
          {t === 2 && (
            <label className="check">
              <input type="checkbox" required />I agree to the demo terms
            </label>
          )}
        </Form>
        <button
          onClick={() => {
            save({ role: 2 }, "");
            go(27);
          }}
        >
          Continue as guest
        </button>
      </Card>
    );
  }
  if (key === "2.1")
    return (
      <Card>
        {roles.slice(0, 4).map((role, i) => (
          <button
            key={role}
            onClick={() => {
              save({ role: i, signedOut: false }, "Role selected");
              go(i ? homes[i] : 2, i ? 1 : 2);
            }}
          >
            {role}
          </button>
        ))}
      </Card>
    );
  if (key === "4.1")
    return (
      <Card>
        <Records
          rows={s.history
            .filter(
              (Event) =>
                s.role === 0 ||
                s.role === 4 ||
                Event.includes("Viewing ") ||
                Event.includes("Demo session"),
            )
            .map((Event) => ({ Event }))}
        />
      </Card>
    );
  if (id === 5 && t < 3)
    return (
      <Card title="How do I book?">
        <p>
          Open the customer view, choose a service and stylist, then confirm a
          time. Use My Appointments to change a visit.
        </p>
        <button onClick={() => go(5, 3)}>Contact support</button>
      </Card>
    );
  if (key === "5.4")
    return (
      <Card>
        <Records rows={s.lists.tickets || []} />
      </Card>
    );
  if (id === 6 && t < 3)
    return (
      <Card>
        <p>
          {t === 1
            ? "Demo bookings and transactions are simulated. Your salon’s cancellation terms appear at booking."
            : "Demo information stays in this browser session. Sign out to clear it. Use fictional client details."}
        </p>
        <button onClick={() => go(6, 3)}>Manage consent</button>
      </Card>
    );
  if (id >= 57) {
    const messages: Record<number, string[]> = {
      57: [
        "Open your browser menu and select Install app.",
        "On iPhone, use Safari → Share → Add to Home Screen.",
      ],
      58: [
        "You are offline. Changes to bookings and payments need a connection.",
        navigator.onLine ? "Connection restored" : "Waiting for connection",
        "Session data is stored locally.",
      ],
      59: [
        "Loading…",
        "No appointments yet.",
        "Unable to load visits. Retry when connected.",
        "Maintenance in progress. Try again shortly.",
      ],
      60: [
        "Your session expired. Sign in again.",
        "This role cannot access the requested screen.",
        "We could not find that page.",
      ],
      61: [
        "Check for an updated version of SajoPro.",
        "Reload to apply a waiting update.",
      ],
    };
    return (
      <Card>
        <p>{messages[id][t - 1]}</p>
        <button
          onClick={async () => {
            if (id === 61 && "serviceWorker" in navigator) {
              const worker = await navigator.serviceWorker.getRegistration();
              await worker?.update();
              if (worker?.waiting) {
                worker.waiting.postMessage("update");
                location.reload();
              } else notice("No waiting update");
            } else go(id === 60 ? 1 : homes[s.role]);
          }}
        >
          {id === 61
            ? "Check for updates"
            : id === 60
              ? "Sign in"
              : "Return home"}
        </button>
      </Card>
    );
  }
  const fields: Record<string, string[]> = {
    "2.2": ["Name", "Locality", "Visibility|select|Published|Hidden"],
    "2.3": ["Opens|time", "Closes|time"],
    "3.1": ["Name", "Email|email"],
    "3.2": ["Name", "Email|email"],
    "3.3": ["Current password|password", "New password|password"],
    "3.4": ["Time format|select|12 hour|24 hour"],
    "4.2": ["Email|select|On|Off", "SMS|select|Off|On", "Push|select|Off|On"],
    "5.3": ["Subject", "Details|textarea"],
    "6.3": ["Promotions|select|No|Yes", "Photos|select|No|Yes"],
  };
  const target = id === 2 ? "8." + t : id === 3 && t === 1 ? "3.2" : key;
  return (
    <Card>
      <Form
        fields={fields[key]}
        initial={s.settings[target]}
        submit={id === 5 ? "Submit ticket" : "Save"}
        onSave={(r) => {
          if (id === 5) {
            save(
              {
                lists: {
                  ...s.lists,
                  tickets: [
                    { ...r, Status: "Pending" },
                    ...(s.lists.tickets || []),
                  ],
                },
              },
              "Ticket submitted",
            );
            go(5, 4);
            return;
          }
          if (key === "3.3") {
            notice("Demo password validated");
            return;
          }
          if (r.Opens && r.Opens >= r.Closes) return "Check business hours.";
          save({ settings: { ...s.settings, [target]: r } }, "Saved");
          if (id === 2) go(t === 2 ? 2 : 7, t === 2 ? 3 : 1);
        }}
      />
    </Card>
  );
}
