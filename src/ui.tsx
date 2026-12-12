"use client";
import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronRight, Search, Plus } from "lucide-react";
import type { Row, Store, Entry } from "./data";
export type Context = {
  s: Store;
  id: number;
  t: number;
  go: (id: number, t?: number) => void;
  save: (patch: Partial<Store>, message: string) => void;
  open: (v: Entry, id?: number, t?: number) => void;
  visits: Entry[];
  current?: Entry;
  notice: (message: string) => void;
};
export function Avatar({ name }: { name: string }) {
  return (
    <span className={"avatar tone" + (name.charCodeAt(0) % 5)}>
      {name
        .split(" ")
        .slice(0, 2)
        .map((p) => p[0])
        .join("")}
    </span>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className={"badge " + String(children).split(" ")[0]}>
      {children}
    </span>
  );
}
export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"card " + className}>
      {(title || action) && (
        <div className="between">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export function Form({
  fields,
  initial = {},
  submit,
  onSave,
  children,
}: {
  fields: string[];
  initial?: Row;
  submit: string;
  onSave: (values: Row) => string | void;
  children?: ReactNode;
}) {
  const [error, setError] = useState("");
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget)) as Row;
        for (const field of fields) {
          const [key] = field.split("|");
          values[key] = values[key]?.trim() || "";
          if (!key.endsWith("?") && !values[key])
            return setError("Enter " + key.toLowerCase() + ".");
        }
        const failure = onSave(values);
        setError(failure || "");
        if (!failure) e.currentTarget.reset();
      }}
    >
      {fields.map((field) => {
        const [key, type = "text", ...opts] = field.split("|");
        const props = {
          name: key,
          required: !key.endsWith("?"),
          defaultValue: initial[key],
          autoComplete: "off",
        };
        return (
          <label key={key}>
            {key.replace("?", " (optional)")}
            {type === "select" ? (
              <select {...props}>
                {opts.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : type === "textarea" ? (
              <textarea rows={3} {...props} />
            ) : (
              <input
                {...props}
                type={type}
                min={opts[0] || undefined}
                max={opts[1] || undefined}
                step={type === "number" ? "0.01" : undefined}
                pattern={type === "tel" ? "[0-9]{10}" : undefined}
                title={type === "tel" ? "Use 10 digits" : undefined}
                minLength={type === "password" ? 8 : undefined}
              />
            )}
          </label>
        );
      })}
      {children}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary">
        {submit}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
export function Records({
  rows,
  select,
  extra,
  add,
}: {
  rows: Row[];
  select?: (row: Row) => void;
  extra?: (r: Row) => ReactNode;
  add?: () => void;
}) {
  const [search, setSearch] = useState("");
  const shown = rows.filter((r) =>
    Object.values(r).join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="line">
        <label className="search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search records"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {add && (
          <button className="primary" onClick={add}>
            <Plus size={16} />
            Add
          </button>
        )}
      </div>
      {shown.map((r, i) => {
        const [title, ...details] = Object.entries(r).filter(
          ([k, v]) => !!v && !k.startsWith("_"),
        );
        const body = (
          <>
            <Avatar name={title?.[1] || "•"} />
            <span className="grow">
              <strong>{title?.[1]}</strong>
              <small>
                {details
                  .filter(([k]) => k !== "Status")
                  .map(([k, v]) => k.replace("?", "") + " " + v)
                  .join(" · ")}
              </small>
            </span>
            {r.Status && <Badge>{r.Status}</Badge>}
          </>
        );
        return (
          <div className="record" key={i}>
            {select ? (
              <button className="grow plain line" onClick={() => select(r)}>
                {body}
                <ChevronRight size={16} />
              </button>
            ) : (
              body
            )}
            {extra?.(r)}
          </div>
        );
      })}
      {!shown.length && (
        <Empty>
          {search ? "No matches. Try a different search." : "No records yet."}
        </Empty>
      )}
    </>
  );
}
