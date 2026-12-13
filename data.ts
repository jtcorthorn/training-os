import { catalog, plans } from "./strength";
import { z } from "zod";
export const days = Array.from({ length: 11 }, (_, i) => "day-" + (i + 1));
export function localDate(offset = 0, start = new Date()) {
  return new Date(
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate() + offset),
  )
    .toISOString()
    .slice(0, 10);
}
export const program = {
  id: "strength",
  version: 1,

  goals: ["Hypertrophy", "Legs twice weekly", "Core"],
};
export const slots = "ABCDE".split("").flatMap((l) => [l + "1", l + "2"]);
const str = z.string(),
  id = str.regex(/^[a-zA-Z0-9-]+$/);
const move = z.strictObject({
  id,
  name: str.trim().min(1),
  primary: str,
  secondary: str,
  technique: str,
  alternatives: str,
  caution: str,
  source: str,
});
const num = (max: number, whole = false) =>
  str.refine(
    (v) =>
      v === "" ||
      ((whole ? /^\d+$/ : /^\d+(\.\d*)?$/).test(v) && Number(v) <= max),
  );
const row = z
  .strictObject({
    kg: num(99999),
    reps: num(9999, true),
    rir: num(99),
    done: z.boolean(),
    timestamp: z.union([z.literal(""), z.iso.datetime()]),
  })
  .refine((r) => !r.done || (+r.reps > 0 && !!r.timestamp));
const item = z.strictObject({
  slot: id,
  exerciseId: id,
  target: str,
  variant: str.optional(),
  step: num(999).optional(),
  load: z.enum(["Total", "Per dumbbell"]),
  side: z.boolean(),
  sets: z.array(row).min(1),
});
const session = z.strictObject({
  id,
  paired: z.boolean().optional(),
  date: z.iso.date(),
  title: str,
  state: z.enum(["Open", "Finished", "Skipped"]),
  items: z.array(item),
  energy: str,
  discomfort: z.boolean(),
  notes: str,
});
const schema = z.strictObject({
  planVersion: z.literal(1).optional(),
  version: z.literal(3),
  program: z.literal("strength"),
  library: z.array(move),
  sessions: z.array(session).min(11),
  until: z.number().nonnegative(),
});
export type Data = z.infer<typeof schema>;
export type Move = z.infer<typeof move>;
export type Session = z.infer<typeof session>;
export type Item = z.infer<typeof item>;
export const empty = () => ({
  kg: "",
  reps: "",
  rir: "",
  done: false,
  timestamp: "",
});
export const count = (s: Session) =>
  s.items.flatMap((i) => i.sets).filter((r) => r.done).length;
function seed(data: Data): Data {
  if (data.planVersion) return data;
  const ids = catalog.map(({ sets, reps, ...move }) => {
    const existing = data.library.find(
      (m) => m.name.toLowerCase() === move.name.toLowerCase(),
    );
    if (existing) {
      if (!existing.technique) existing.technique = move.technique;
      if (!existing.primary) existing.primary = move.primary;
      return existing.id;
    }
    while (data.library.some((m) => m.id === move.id)) move.id += "-seed";
    data.library.push(move);
    return move.id;
  });
  for (const s of data.sessions) {
    const day = days.indexOf(s.id),
      plan = plans[day];
    s.title = plan?.title ?? "Rest";
    if (!plan || s.state === "Finished") continue;
    plan.order.forEach((k, index) => {
      const slot = day === 0 ? slots[index] : "plan-" + index,
        exerciseId = ids[k],
        m = catalog[k];
      if (s.items.some((i) => i.slot === slot || i.exerciseId === exerciseId))
        return;
      const sets = [4, 6, 10].includes(day) ? 2 : m.sets;
      if (day === 0 && s.items.flatMap((i) => i.sets).length + sets > 25)
        return;
      s.items.push({
        exerciseId,
        slot,
        target: sets + " × " + m.reps,
        load: m.name.includes("dumbbell") ? "Per dumbbell" : "Total",
        side: m.reps.includes("/side"),
        sets: Array.from({ length: sets }, empty),
      });
    });
  }
  data.planVersion = 1;
  return data;
}
export function initial(): Data {
  return seed({
    version: 3,
    program: "strength",
    until: 0,
    library: [],
    sessions: days.map((id, i) => ({
      id,
      date: localDate(i),
      title:
        i === 0 ? "Paired sets" : i === 5 ? "Pull" : i === 6 ? "Optional" : "",
      state: "Open",
      items: [],
      energy: "",
      discomfort: false,
      notes: "",
    })),
  });
}
function unique(ids: string[]) {
  return new Set(ids).size === ids.length;
}
export function parse(raw: any): Data {
  // Version 1 of the native format predates the persistent timer.
  const data = schema.parse(
    [1, 2].includes(raw?.version) ? { until: 0, ...raw, version: 3 } : raw,
  );
  seed(data);
  const ids = data.library.map((m) => m.id);
  if (
    !days.every((d, n) => data.sessions[n]?.id === d) ||
    !unique(ids) ||
    !unique(data.sessions.map((s) => s.id))
  )
    throw Error("Duplicate ID");
  for (const s of data.sessions) {
    if (
      !unique(s.items.map((i) => i.slot)) ||
      !unique(s.items.map((i) => i.exerciseId)) ||
      s.items.some((i) => !ids.includes(i.exerciseId)) ||
      ((s.id === days[0] || s.paired) &&
        (s.items.some((i) => !slots.includes(i.slot)) ||
          s.items.flatMap((i) => i.sets).length > 25)) ||
      (s.state === "Skipped" && (s.id !== days[6] || count(s)))
    )
      throw Error("Invalid session");
  }
  return data;
}
let db: IDBDatabase,
  rev = 0;
export async function load() {
  db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("training-os-public", 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("journal"))
        req.result.createObjectStore("journal");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return new Promise<Data>((resolve, reject) => {
    const req = db.transaction("journal").objectStore("journal").get("current");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      try {
        rev = req.result?.rev || 0;
        if (req.result) resolve(parse(req.result.data ?? req.result));
        else {
          const first = initial();
          save(first).then(() => resolve(first), reject);
        }
      } catch (e) {
        reject(e);
      }
    };
  });
}
export function save(data: Data, backup?: Data) {
  const value = parse(data);
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("journal", "readwrite"),
      store = tx.objectStore("journal"),
      get = store.get("current");
    get.onsuccess = () => {
      if ((get.result?.rev || 0) !== rev) {
        tx.abort();
        return;
      }
      const previous = get.result?.data ?? get.result;
      if (previous && [1, 2].includes(previous.version))
        store.put(previous, "pre-coach-" + crypto.randomUUID());
      if (backup) store.put(backup, "backup-" + crypto.randomUUID());
      store.put({ data: value, rev: rev + 1 }, "current");
    };
    tx.oncomplete = () => {
      rev++;
      resolve();
    };
    tx.onabort = () =>
      reject(
        Error(
          "Storage unavailable or changed in another tab. Export your edits before reloading.",
        ),
      );
  });
}

// The first v3 write archives the old journal atomically. Before it, current is still v2.
export function preUpdateJournal(): Promise<unknown | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("journal", "readonly");
    const store = tx.objectStore("journal");
    const previous = store.get(IDBKeyRange.bound("pre-coach-", "pre-coach-~"));
    const current = store.get("current");
    tx.onabort = () => reject(tx.error);
    tx.oncomplete = () => {
      const raw = current.result?.data ?? current.result;
      resolve(
        previous.result ?? ([1, 2].includes(raw?.version) ? raw : undefined),
      );
    };
  });
}
