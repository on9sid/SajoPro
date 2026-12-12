export type Row = Record<string, string>;
export type Entry = {
  id: string;
  name: string;
  service: string;
  staff: string;
  date: string;
  time: string;
  status: string;
  branch: string;
  price: number;
  duration: number;
  guest?: boolean;
  party?: number;
  joined?: number;
  started?: number;
  paid?: number;
  refund?: number;
  method?: string;
  tax?: number;
  tip?: number;
  completed?: number;
  extra?: string;
  deposit?: number;
  resource?: string;
  eta?: string;
};
export type Store = {
  role: number;
  branch: string;
  visits: Entry[];
  lists: Record<string, Row[]>;
  settings: Record<string, Row>;
  selected: string;
  history: string[];
  signedOut: boolean;
};
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
export const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(-2));
export function clock(time: string) {
  const h = Number(time.slice(0, 2));
  return (h % 12 || 12) + time.slice(2) + (h >= 12 ? " PM" : " AM");
}
export const finished = [
  "Completed",
  "Cancelled",
  "Left",
  "No-show",
  "Refunded",
];
export function waitRange(s: Store, v: Entry) {
  const active = s.visits.filter(
    (x) => x.branch === v.branch && x.date === v.date,
  );
  const ahead = active.filter(
    (x) => x.joined && ["Waiting", "Called"].includes(x.status),
  );
  const load = ahead
    .slice(0, Math.max(0, ahead.indexOf(v)))
    .reduce((a, x) => a + x.duration, 0);
  const busy = active
    .filter((x) => x.status === "Serving")
    .reduce(
      (n, x) =>
        n +
        Math.max(
          0,
          x.duration -
            (x.started ? (Date.now() - x.started) / 60000 : x.duration / 2),
        ),
      0,
    );
  const capacity = Math.max(
    1,
    s.lists.team.filter((x) => x.Availability !== "Off duty").length,
  );
  const time = Number(v.eta ?? Math.ceil((load + busy) / capacity));
  return time + "–" + (time + 10) + " min";
}
export function conflict(store: Store, visit: Entry) {
  const start = minutes(visit.time),
    buffer = Number(store.settings["26.1"]?.["Booking buffer"] || 0),
    end = start + visit.duration + buffer;
  const hours = store.settings["8.3"];
  if (
    start < minutes(hours?.Opens || "09:00") ||
    end > minutes(hours?.Closes || "21:00")
  )
    return "Choose a slot within business hours.";
  const employee = store.lists.team.find((r) => r.Name === visit.staff);
  if (
    employee?.Availability === "Off duty" ||
    start < minutes(employee?.Start || "09:00") ||
    end > minutes(employee?.End || "21:00")
  )
    return "This stylist is outside their shift.";
  if (
    store.lists.leave?.some(
      (r) =>
        r.Name === visit.staff &&
        r.Date === visit.date &&
        r.Status === "Approved",
    )
  )
    return "This stylist is on leave.";
  if (
    store.visits.some(
      (v) =>
        v.id !== visit.id &&
        v.date === visit.date &&
        !finished.includes(v.status) &&
        !["Waiting", "Pending arrival", "Called"].includes(v.status) &&
        (v.staff === visit.staff ||
          (visit.resource &&
            v.resource === visit.resource &&
            v.branch === visit.branch)) &&
        minutes(v.time) < end &&
        minutes(v.time) + v.duration + buffer > start,
    )
  )
    return "This time overlaps a reservation. Choose another time or stylist.";
  return "";
}
export function seed(): Store {
  const branch = "Park Street";
  const team = [
    "Ananya Roy",
    "Kabir Ali",
    "Mira Sen",
    "Dev Shah",
    "Tara Bose",
  ].map((Name, i) => ({
    Name,
    Role: ["Senior stylist", "Barber", "Colourist", "Stylist", "Therapist"][i],
    Commission: "10",
    Start: "09:00",
    End: "21:00",
    Availability: "On duty",
  }));
  const services = [
    "Haircut & styling",
    "Beard trim",
    "Global colour",
    "Hair spa",
    "Classic facial",
    "Blow dry",
    "Balayage",
    "Head massage",
  ].map((Name, i) => ({
    Name,
    Price: String([850, 350, 2400, 1200, 1500, 600, 3200, 450][i]),
    Minutes: String([45, 25, 90, 60, 50, 30, 120, 20][i]),
    Category: i === 4 ? "Skin" : "Hair",
  }));
  const clients = [
    "Riya Kapoor",
    "Arjun Mehta",
    "Nisha Das",
    "Ishaan Rao",
    "Priya Nair",
    "Zara Khan",
    "Rehan Sen",
    "Meera Joshi",
    "Simran Kaur",
    "Karan Jain",
    "Aarav Gupta",
    "Anika Sharma",
    "Ira Paul",
    "Sahil Dev",
    "Aditi Roy",
    "Ravi Das",
    "Sonia Shah",
    "Neel Bose",
  ];
  const visits: Entry[] = clients.map((name, i) => {
    const service =
      services[[0, 1, 2, 3, 4, 5, 1, 6, 3, 0, 5, 2, 4, 1, 7, 0, 1, 3][i]];
    const status =
      i < 5
        ? "Completed"
        : i < 7
          ? "Serving"
          : i < 14
            ? "Confirmed"
            : "Waiting";
    return {
      id: "SP-" + (101 + i),
      name,
      service: service.Name,
      staff: team[i % 5].Name,
      date: day(),
      time: [
        "09:00",
        "09:15",
        "09:30",
        "09:45",
        "10:00",
        "11:00",
        "11:15",
        "11:30",
        "12:00",
        "12:30",
        "13:00",
        "13:30",
        "14:00",
        "14:30",
        "11:25",
        "11:30",
        "11:35",
        "11:40",
      ][i],
      status,
      branch,
      price: +service.Price,
      duration: +service.Minutes,
      paid: i < 5 ? +service.Price : 0,
      method: i < 5 ? "UPI" : "",
      joined: i >= 14 ? Date.now() - (18 - i) * 180000 : undefined,
    };
  });
  return {
    role: 0,
    branch,
    visits,
    selected: "",
    signedOut: false,
    history: ["Demo workspace opened"],
    settings: {
      "8.2": {
        Name: "The Studio",
        Locality: "Kolkata",
        Visibility: "Published",
      },
      "8.3": { Opens: "09:00", Closes: "21:00" },
      "13.3": { Grace: "10" },
      "26.3": {
        Tax: "0",
        Deposit: "0",
        Policy: "Cancel or reschedule before your visit.",
      },
    },
    lists: {
      team,
      services,
      clients: clients.map((Name) => ({ Name, Marketing: "No" })),
      branches: [
        { Name: branch, City: "Kolkata" },
        { Name: "Salt Lake", City: "Kolkata" },
      ],
      products: [
        {
          Name: "Hydrating shampoo",
          Stock: "4",
          Price: "650",
          Minimum: "5",
          Branch: branch,
        },
        {
          Name: "Styling clay",
          Stock: "12",
          Price: "550",
          Minimum: "4",
          Branch: branch,
        },
      ],
      salons: [
        { Name: "The Studio", City: "Kolkata", Status: "Verified" },
        { Name: "Cove Hair Co.", City: "Pune", Status: "Pending" },
      ],
      plans: ["Essential", "Growth", "Scale"].map((Name) => ({ Name })),
      offers: [
        {
          Name: "Welcome offer",
          Code: "HELLO10",
          Discount: "10",
          Expiry: day(30),
        },
      ],
    },
  };
}
// Session-scoped, synthetic records only. Replace this adapter with authenticated API calls.
export const demoRepository = {
  load(): Store {
    const raw = sessionStorage.getItem("sajo-v1");
    return raw ? JSON.parse(raw) : seed();
  },
  save(store: Store) {
    sessionStorage.setItem("sajo-v1", JSON.stringify(store));
  },
  clear() {
    sessionStorage.removeItem("sajo-v1");
  },
};
