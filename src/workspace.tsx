"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Scissors,
  ReceiptText,
  Clock3,
  Package,
  ChartNoAxesCombined,
  Settings2,
  Megaphone,
  PanelsTopLeft,
  PanelLeft,
  Bell,
  ChevronDown,
  Plus,
  Store as Shop,
  ArrowUpRight,
  ArrowRight,
  UserRoundPlus,
  Menu,
  X,
  Search,
  Flower,
  LogOut,
  MapPin,
  ChevronRight,
  Heart,
  Star,
  Wallet,
  CalendarCheck,
  Ellipsis,
} from "lucide-react";
import { groups, roles, homes, pathFor, allowed } from "./catalog";
import {
  waitRange,
  day,
  clock,
  money,
  seed,
  demoRepository,
  finished,
  type Store,
  type Entry,
} from "./data";
import { type Context, Avatar, Card, Badge, Empty } from "./ui";
import Operations from "./operations";
import Management from "./management";
import Customer from "./customer";
import Common from "./common";
const navigation = [
  [7, 12, 13, 14, 15, 11, 10, 16, 17, 24, 26],
  [42, 43, 45, 44, 46, 47],
  [27, 28, 31, 32, 40, 36, 38],
  [0, 12, 10, 15, 23, 8],
  [48, 49, 50, 51, 54, 55, 56],
  [54, 4, 5],
];
const names: Record<number, string> = {
  7: "Overview",
  12: "Appointments",
  13: "Live queue",
  14: "Clients",
  15: "Billing",
  11: "Team",
  10: "Services",
  16: "Inventory",
  17: "Marketing",
  24: "Reports",
  26: "Settings",
  27: "Home",
  28: "Explore",
  31: "Bookings",
  32: "My queue",
  42: "Today",
  43: "Schedule",
  45: "My queue",
  48: "Overview",
  49: "Salons",
  50: "Users",
  51: "Plans",
  54: "Tickets",
  55: "Reports",
  56: "Settings",
  0: "Home visits",
};
const icons = [
  LayoutDashboard,
  CalendarDays,
  Clock3,
  Users,
  ReceiptText,
  UserRoundPlus,
  Scissors,
  Package,
  Megaphone,
  ChartNoAxesCombined,
  Settings2,
];
const account = [
  "Aarohi Sen",
  "Ananya Roy",
  "Diya Rao",
  "Tara Bose",
  "Avi Sen",
  "Anil Roy",
];
function Dashboard(c: Context) {
  const { s, visits, go, open } = c;
  const todays = visits.filter(
    (v) =>
      v.date === day() &&
      !["Cancelled", "No-show", "Left", "Blocked"].includes(v.status),
  );
  const queue = todays.filter((v) =>
    ["Waiting", "Called", "Pending arrival"].includes(v.status),
  );
  const slots = todays.filter((v) => !v.joined);
  const [filter, setFilter] = useState("Upcoming");
  const list = slots
    .filter(
      (v) =>
        filter === "All" ||
        (filter === "Upcoming"
          ? !finished.includes(v.status)
          : v.status === filter),
    )
    .sort((a, b) => a.time.localeCompare(b.time));
  const income = todays.reduce(
    (n, v) =>
      n +
      (v.paid
        ? (v.paid - (v.tax || 0) - (v.tip || 0)) *
          (1 - (v.refund || 0) / v.paid)
        : 0),
    0,
  );
  const metrics = [
    ["Net revenue", money(income), Wallet, 23],
    ["Appointments", slots.length, CalendarCheck, 12],
    ["In queue", queue.length, Clock3, 8],
    ["Clients served", todays.filter((v) => v.paid).length, Users, 14],
  ] as const;
  return (
    <>
      <div className="headline">
        <div>
          <h1>Good day, {account[s.role].split(" ")[0]}</h1>
          <p>
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <div className="line">
          <button onClick={() => go(13, 2)}>
            <UserRoundPlus />
            Walk-in
          </button>
          <button className="primary" onClick={() => go(12, 3)}>
            <Plus />
            New appointment
          </button>
        </div>
      </div>
      <div className="metrics">
        {metrics.map(([title, value, Icon, target], i) => (
          <button
            key={title}
            className={"metric tone" + i}
            onClick={() => go(target)}
          >
            <span className="line">
              <Icon />
              {title}
            </span>
            <strong>{value}</strong>
            <span className="sub">
              {
                [
                  todays.filter((v) => v.paid).length + " paid bills",
                  slots.filter((v) => v.status === "Confirmed").length +
                    " upcoming",
                  queue.length ? "Next • " + queue[0].name : "Queue clear",
                  todays.filter((v) => v.status === "Serving").length +
                    " in service",
                ][i]
              }
            </span>
            <ArrowUpRight className="corner" />
          </button>
        ))}
      </div>
      <div className="dashboard">
        <Card
          title="Today’s appointments"
          action={
            <button className="text" onClick={() => go(12)}>
              Calendar <ArrowRight />
            </button>
          }
        >
          <div className="seg">
            {["Upcoming", "Completed", "All"].map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="visit legend">
            <span>Time</span>
            <span>Client & service</span>
            <span>Stylist</span>
            <span>Status</span>
          </div>
          {list.slice(0, 7).map((v) => (
            <button className="visit plain" key={v.id} onClick={() => open(v)}>
              <b>{clock(v.time)}</b>
              <span className="line">
                <Avatar name={v.name} />
                <span>
                  <strong>{v.name}</strong>
                  <small>{v.service}</small>
                </span>
              </span>
              <span>{v.staff.split(" ")[0]}</span>
              <Badge>{v.status}</Badge>
            </button>
          ))}
          {!list.length && <Empty>No appointments in this view.</Empty>}
          <button className="text full" onClick={() => go(12, 2)}>
            View all appointments <ChevronRight />
          </button>
        </Card>
        <div className="stack">
          <Card
            title="Live queue"
            action={
              <span className="live">
                <i />
                Live
              </span>
            }
          >
            {queue.slice(0, 4).map((v) => (
              <button
                className="record plain"
                key={v.id}
                onClick={() => open(v, 13, 1)}
              >
                <span className="ticket">{v.id.slice(-3)}</span>
                <span className="grow">
                  <strong>{v.name}</strong>
                  <small>{v.service}</small>
                </span>
                <span className="eta">{waitRange(s, v)}</span>
              </button>
            ))}
            {!queue.length && <Empty>No one waiting.</Empty>}
            <button className="full soft" onClick={() => go(13)}>
              Manage queue <ArrowRight />
            </button>
          </Card>
          <Card title="Daily insights">
            <p>
              {
                s.lists.products.filter(
                  (x) => x.Branch === s.branch && +x.Stock <= +x.Minimum,
                ).length
              }{" "}
              products at or below reorder level. Today’s schedule has{" "}
              {slots.filter((v) => v.status === "Confirmed").length} confirmed
              visits.
            </p>
            <button onClick={() => go(16)}>Review stock</button>
          </Card>
          <Card
            title="Team on duty"
            action={
              <button className="text" onClick={() => go(11)}>
                View team
              </button>
            }
          >
            {s.lists.team
              .filter((r) => r.Availability !== "Off duty")
              .map((r) => (
                <div className="record" key={r.Name}>
                  <Avatar name={r.Name} />
                  <strong className="grow">{r.Name}</strong>
                  <Badge>
                    {todays.some(
                      (v) => v.staff === r.Name && v.status === "Serving",
                    )
                      ? "Busy"
                      : "Available"}
                  </Badge>
                </div>
              ))}
          </Card>
        </div>
      </div>
    </>
  );
}
export default function Workspace() {
  const router = useRouter(),
    path = usePathname();
  const [store, setStore] = useState<Store | null>(null),
    [panel, setPanel] = useState(""),
    [search, setSearch] = useState(""),
    [toast, notice] = useState(""),
    [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    const load = () => {
      try {
        const data = demoRepository.load();
        if (/^\/(29|32)-/.test(location.pathname)) data.role = 2;
        setStore(data);
      } catch {
        setStore(seed());
        notice("Demo storage unavailable. Changes may be lost.");
      }
      sync();
    };
    queueMicrotask(load);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => notice("Offline support unavailable"));
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanel("");
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notice(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    document
      .querySelector(".tabs [aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);
  useEffect(() => {
    if (!panel) return;
    const previous = document.activeElement;
    const drawer = document.querySelector<HTMLElement>(".drawer");
    drawer?.querySelector<HTMLElement>("input,button")?.focus();
    function trap(e: KeyboardEvent) {
      if (e.key !== "Tab" || !drawer) return;
      const controls = Array.from(
        drawer.querySelectorAll<HTMLElement>("button, input, summary"),
      ).filter((el) => el.offsetWidth);
      const start = controls[0],
        end = controls[controls.length - 1];
      if (e.shiftKey && document.activeElement === start) {
        e.preventDefault();
        end.focus();
      } else if (!e.shiftKey && document.activeElement === end) {
        e.preventDefault();
        start.focus();
      }
    }
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, [panel]);
  if (!store)
    return (
      <div className="empty" role="status">
        Opening SajoPro…
      </div>
    );
  const s = store,
    role = s.role,
    home = homes[role],
    nav = navigation[role];
  const id = path === "/" ? home : parseInt(path.split("/")[1]),
    t = groups[id]?.findIndex((_, i) => i > 0 && pathFor(id, i) === path);
  const tab = path === "/" ? 1 : t;
  function go(group: number, view = 1) {
    setPanel("");
    setSearch("");
    router.push(pathFor(group, view));
  }
  function save(patch: Partial<Store>, msg: string) {
    const data = {
      ...s,
      ...patch,
      history: msg
        ? [new Date().toLocaleTimeString() + " • " + msg, ...s.history].slice(
            0,
            150,
          )
        : s.history,
    };
    setStore(data);
    try {
      demoRepository.save(data);
      if (msg) notice(msg);
    } catch {
      notice("Storage full. Changes only last until reload.");
    }
  }
  function open(v: Entry, group = 12, view = 4) {
    save({ selected: v.id }, "");
    go(group, view);
  }
  const visits = s.visits.filter((v) =>
    role === 2
      ? v.guest
      : role === 3
        ? v.staff === account[3] && v.branch === s.branch
        : role === 1
          ? v.staff === account[1] && v.branch === s.branch
          : role === 0 && v.branch === s.branch,
  );
  const current = visits.find((v) => v.id === s.selected);
  const ctx = { s, id, t: tab, go, save, open, visits, current, notice };
  const menu = (i: number, index: number) => {
    const Icon =
      role === 0
        ? icons[index]
        : [PanelsTopLeft, CalendarDays, Clock3, Scissors, Heart, Star, Wallet][
            index
          ];
    return (
      <button
        key={i}
        className={id === i ? "active" : ""}
        onClick={() => go(i)}
      >
        <Icon />
        {names[i] || groups[i][0]}
        {i === 13 && (
          <em>{visits.filter((v) => v.status === "Waiting").length}</em>
        )}
      </button>
    );
  };
  const valid = groups[id] && tab > 0;
  const authorized =
    valid &&
    allowed(role, id) &&
    (!s.signedOut ||
      [1, 2, 5, 6, 27, 28, 29, 30, 31, 32, 33, 34, 39, 57, 58, 59, 60].includes(
        id,
      ));
  const title = valid ? groups[id][tab] : "Page not found";
  return (
    <div className="shell">
      <aside>
        <button className="brand" onClick={() => go(home)}>
          <Flower />
          SajoPro
        </button>
        <nav>
          {nav.map(menu)}
          <button onClick={() => setPanel("all")}>
            <Ellipsis />
            More tools
          </button>
        </nav>
        <button className="support" onClick={() => go(5)}>
          <PanelLeft />
          Help & support
        </button>
      </aside>
      <div className="body">
        <header>
          <button
            className="mobile plain"
            aria-label="Open menu"
            onClick={() => setPanel("all")}
          >
            <Menu />
          </button>
          <button
            className="plain branch"
            onClick={() => setPanel(role === 0 ? "branch" : "all")}
          >
            <Shop />
            {role === 0
              ? s.lists.branches.find((r) => r.Name === s.branch)?.Name
              : roles[role]}
            <ChevronDown />
          </button>
          <span className="demo">Demo</span>
          <div className="grow" />
          <button
            className="plain"
            aria-label="Search screens"
            onClick={() => setPanel("all")}
          >
            <Search />
          </button>
          <button
            className="plain bell"
            aria-label="Notifications"
            onClick={() => go(4)}
          >
            <Bell />
          </button>
          <button
            className="plain user"
            aria-label="Profile and switch role"
            onClick={() => setPanel("user")}
          >
            <Avatar name={account[role]} />
            <span>
              {account[role]}
              <small>{roles[role]}</small>
            </span>
            <ChevronDown />
          </button>
        </header>
        {offline && (
          <div className="error">
            Offline • Last saved demo data. Reconnect to book or pay.
          </div>
        )}
        <main key={path + role + s.branch}>
          {authorized && id === 7 && tab === 1 ? (
            <Dashboard {...ctx} />
          ) : !authorized ? (
            <Card title={valid ? "Access denied" : "Page not found"}>
              <button onClick={() => go(s.signedOut ? 1 : home)}>
                Return home
              </button>
            </Card>
          ) : (
            <>
              <div className="headline">
                <div>
                  <button className="text" onClick={() => go(home)}>
                    {roles[role]} <ChevronRight /> {groups[id][0]}
                  </button>
                  <h1>{title}</h1>
                </div>
              </div>
              <div className="tabs">
                {groups[id].slice(1).map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={tab === i + 1}
                    onClick={() => go(id, i + 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {id >= 57 || (id > 0 && id <= 6) ? (
                <Common {...ctx} />
              ) : id >= 27 && id <= 41 && id !== 38 ? (
                <Customer {...ctx} />
              ) : [
                  0, 12, 13, 15, 16, 23, 24, 38, 42, 43, 44, 45, 46, 47,
                ].includes(id) ? (
                <Operations {...ctx} />
              ) : (
                <Management {...ctx} />
              )}
            </>
          )}
        </main>
      </div>
      <nav className="bottom">
        {nav.slice(0, 4).map(menu)}
        <button onClick={() => setPanel("all")}>
          <Menu />
          More
        </button>
      </nav>
      {panel && (
        <>
          <button
            className="scrim"
            aria-label="Dismiss"
            onClick={() => setPanel("")}
          />
          <section
            aria-modal="true"
            role="dialog"
            aria-label="Workspace menu"
            className="drawer"
          >
            <div className="between">
              <h2>
                {panel === "all"
                  ? "All tools"
                  : panel === "branch"
                    ? "Select branch"
                    : "Demo profile"}
              </h2>
              <button aria-label="Close menu" onClick={() => setPanel("")}>
                <X />
              </button>
            </div>
            {panel === "branch" ? (
              s.lists.branches.map((row) => (
                <button
                  key={row.Name}
                  onClick={() => {
                    save({ branch: row.Name, selected: "" }, "Branch changed");
                    go(home);
                  }}
                >
                  <MapPin />
                  {row.Name}
                </button>
              ))
            ) : panel === "user" ? (
              <>
                <button onClick={() => go(3)}>My profile</button>
                <button onClick={() => go(57)}>Install SajoPro</button>
                <h3>Switch demo role</h3>
                {roles.map((r, i) => (
                  <button
                    key={r}
                    aria-pressed={i === role}
                    onClick={() => {
                      save(
                        { role: i, selected: "", signedOut: false },
                        "Viewing " + r,
                      );
                      go(homes[i]);
                    }}
                  >
                    {r}
                  </button>
                ))}
                <button
                  onClick={() => {
                    demoRepository.clear();
                    setStore({ ...seed(), signedOut: true });
                    go(1);
                  }}
                >
                  <LogOut />
                  Sign out & clear demo
                </button>
              </>
            ) : (
              <>
                <input
                  placeholder="Find a screen…"
                  aria-label="Find a screen"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {groups.map(
                  ([name, ...views], i) =>
                    allowed(role, i) &&
                    [name, ...views]
                      .join(" ")
                      .toLowerCase()
                      .includes(search.toLowerCase()) && (
                      <details key={i} open={search ? true : undefined}>
                        <summary>{name}</summary>
                        {views.map((v, j) => (
                          <button
                            className="plain"
                            key={v}
                            onClick={() => go(i, j + 1)}
                          >
                            {v}
                          </button>
                        ))}
                      </details>
                    ),
                )}
              </>
            )}
          </section>
        </>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
