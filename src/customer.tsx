import { useState } from "react";
import { Heart } from "lucide-react";
import { Card, Form, Records, Badge, type Context } from "./ui";
import { Booking, Queue, VisitList } from "./booking";
import { day, money, type Row } from "./data";
export default function Customer(c: Context) {
  const { s, id, t, go, save, open, visits, current, notice } = c;
  const [query, setQuery] = useState(""),
    [max, setMax] = useState("");
  const lists = s.lists,
    profile = s.settings["8.2"],
    favs = lists.favourites || [];
  function add(key: string, row: Row) {
    save({ lists: { ...lists, [key]: [row, ...(lists[key] || [])] } }, "Saved");
  }
  function heart(Name: string, Type: string) {
    const found = favs.find((x) => x.Name === Name && x.Type === Type);
    return (
      <button
        aria-label={"Favourite " + Name}
        aria-pressed={!!found}
        onClick={() =>
          found
            ? save(
                {
                  lists: {
                    ...lists,
                    favourites: favs.filter((r) => r !== found),
                  },
                },
                "Removed",
              )
            : add("favourites", { Name, Type })
        }
      >
        <Heart />
      </button>
    );
  }
  if (id === 30 || (id === 31 && t === 4)) return <Booking {...c} />;
  if (id === 32) return <Queue {...c} />;
  if (id === 41 && t === 1)
    return (
      <Card title="Personal details">
        <Form
          fields={["Name", "Phone|tel", "Email?|email"]}
          initial={s.settings.personal}
          submit="Save profile"
          onSave={(r) =>
            save({ settings: { ...s.settings, personal: r } }, "Profile saved")
          }
        />
      </Card>
    );
  if (id === 31 || (id === 41 && t === 2)) {
    const rows = visits.filter(
      (v) =>
        ["Completed", "Cancelled", "Refunded", "Left", "No-show"].includes(
          v.status,
        ) === (t === 3 || id === 41),
    );
    return (
      <Card title="Visits">
        {t === 2 && current && id === 31 ? (
          <>
            <Badge>{current.status}</Badge>
            <h2>
              {current.service} • {money(current.price)}
            </h2>
            <p>
              {current.date} at {current.time} with {current.staff}
            </p>
            {current.status === "Confirmed" && (
              <button onClick={() => go(31, 4)}>Change or cancel</button>
            )}
            {current.paid ? (
              <button onClick={() => go(38, 4)}>Invoice</button>
            ) : current.status === "Ready to bill" ? (
              <button onClick={() => go(38)}>Pay now</button>
            ) : null}
          </>
        ) : (
          <VisitList c={c} items={rows} choose={(r) => open(r, 31, 2)} />
        )}
        <button className="primary" onClick={() => go(30)}>
          Book again
        </button>
      </Card>
    );
  }
  if (id === 40)
    return (
      <Card>
        <Records
          rows={favs.filter(
            (r) => r.Type === ["", "Salon", "Service", "Stylist"][t],
          )}
          extra={(r) => heart(r.Name, r.Type)}
        />
      </Card>
    );
  if (id === 39)
    return (
      <Card>
        {t === 4 ? (
          <Records rows={lists.reviews || []} />
        ) : (
          <Form
            fields={[
              "Rating|select|5|4|3|2|1",
              "Feedback|textarea",
              "Visibility|select|Private|Public",
            ]}
            submit="Submit feedback"
            onSave={(r) => {
              add("reviews", {
                ...r,
                Visit: visits.find((v) => v.paid)?.id || "Unverified",
              });
              go(39, 4);
            }}
          />
        )}
      </Card>
    );
  if (id === 35)
    return (
      <Card>
        <Records
          rows={lists.offers.filter((r) => r.Expiry >= day())}
          extra={(r) => (
            <button
              disabled={!!s.settings[r.Code]?.used}
              onClick={() =>
                save(
                  {
                    settings: {
                      ...s.settings,
                      [r.Code]: { used: "yes" },
                      coupon: r,
                    },
                  },
                  "Coupon reserved for checkout",
                )
              }
            >
              {s.settings[r.Code]?.used ? "Reserved" : "Redeem"}
            </button>
          )}
        />
      </Card>
    );
  if (id === 36) {
    const points =
      visits.filter((v) => v.paid && v.status === "Completed").length *
        Number(s.settings["19.1"]?.["Points per visit"] || 10) +
      (lists.points || []).reduce((a, r) => a + Number(r.Change), 0);
    return (
      <Card title={points + " points"}>
        {t === 2 ? (
          <Records rows={lists.points || []} />
        ) : (
          <Records
            rows={lists.rewards || []}
            extra={(r) => (
              <button
                disabled={+r.Points > points}
                onClick={() =>
                  add("points", {
                    Reward: r.Reward,
                    Change: String(-Number(r.Points)),
                    Date: day(),
                  })
                }
              >
                Redeem
              </button>
            )}
          />
        )}
      </Card>
    );
  }
  if (id === 37)
    return (
      <Card title={s.settings["20.1"]?.["Referral code"] || "DIYA10"}>
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(
                location.origin + "/29-salon-details/salon-profile?ref=DIYA10",
              )
              .then(() => add("referrals", { Date: day(), Status: "Copied" }))
              .catch(() => notice("Copy the code above"))
          }
        >
          Copy invite link
        </button>
        <Records rows={lists.referrals || []} />
      </Card>
    );
  if (id === 33 || id === 34 || id === 41)
    return (
      <Card title={id === 41 ? "Preferences" : "Find your style"}>
        {id === 33 && t === 2 ? (
          <button
            onClick={() =>
              notice(
                "Your draw • " +
                  ["Soft waves", "French crop", "Side part"][
                    Math.floor(Math.random() * 3)
                  ],
              )
            }
          >
            Draw a look
          </button>
        ) : (
          <>
            <p>
              For an easier consultation, save a reference and tell your stylist
              how much time you spend styling each day.
            </p>
            <Form
              fields={[
                "Style|select|Natural|Classic|Bold",
                "Routine|select|Under 5 minutes|15 minutes|30 minutes",
                "Notes?|textarea",
                "Marketing|select|No|Yes",
              ]}
              initial={s.settings.preferences}
              submit="Save preferences"
              onSave={(r) =>
                save(
                  { settings: { ...s.settings, preferences: r } },
                  "Preferences saved",
                )
              }
            />
            {s.settings.preferences && (
              <h2>
                {s.settings.preferences.Style === "Bold"
                  ? "Balayage"
                  : "Haircut & styling"}
              </h2>
            )}
            <Records rows={lists.content || []} />
          </>
        )}
        <button onClick={() => go(32, 2)}>Check queue</button>
      </Card>
    );
  const services = lists.services.filter(
    (r) =>
      (!max || +r.Price <= +max) &&
      r.Name.toLowerCase().includes(query.toLowerCase()),
  );
  if (profile.Visibility === "Hidden")
    return <Card>Salon currently unavailable.</Card>;
  return (
    <>
      <Card
        className="spotlight"
        title={profile.Name}
        action={heart(profile.Name, "Salon")}
      >
        <p>
          {s.branch}, {profile.Locality} • {s.settings["8.3"].Opens} –{" "}
          {s.settings["8.3"].Closes}
        </p>
        <div className="actions">
          <button className="primary" onClick={() => go(30)}>
            Book a visit
          </button>
          <button onClick={() => go(32)}>Join queue</button>
          <button onClick={() => go(0, 2)}>Home service</button>
        </div>
      </Card>
      {id === 29 && t >= 4 ? (
        <Card>
          <Records
            rows={
              t === 4
                ? lists.team.map(({ Name, Role }) => ({ Name, Role }))
                : t === 5
                  ? lists["8.4"] || []
                  : (lists.reviews || []).filter(
                      (r) => r.Visibility === "Public",
                    )
            }
            extra={(r) => t === 4 && heart(r.Name, "Stylist")}
          />
        </Card>
      ) : (
        <Card title="Service menu">
          <div className="pair">
            <label>
              Find a service
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Maximum price
              <input
                type="number"
                min="0"
                value={max}
                onChange={(e) => setMax(e.target.value)}
              />
            </label>
          </div>
          {id === 28 && t === 3 && (
            <a
              href={
                "https://maps.google.com/?q=" +
                encodeURIComponent(s.branch + " " + profile.Locality)
              }
              target="_blank"
              rel="noreferrer"
            >
              View locality on map
            </a>
          )}
          {services.map((r) => (
            <div key={r.Name} className="record">
              <button
                className="grow plain"
                onClick={() => {
                  save(
                    {
                      settings: { ...s.settings, booking: { Service: r.Name } },
                    },
                    "",
                  );
                  go(30, 2);
                }}
              >
                {r.Name}
                <small>{r.Minutes} min</small>
              </button>
              {money(+r.Price)}
              {heart(r.Name, "Service")}
            </div>
          ))}
          {!services.length && <p>No services match these filters.</p>}
          <div className="actions">
            <button onClick={() => go(29)}>Salon details</button>
            <button onClick={() => go(35)}>Offers</button>
            <button onClick={() => go(39)}>Leave feedback</button>
          </div>
        </Card>
      )}
    </>
  );
}
