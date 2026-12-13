import type { Item, Session } from "./data";
export function history(s: Session, i: Item, sessions: Session[]) {
  return sessions
    .filter((a) => a.date < s.date && a.state !== "Skipped")
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((a) =>
      a.items
        .filter(
          (j) =>
            j.exerciseId === i.exerciseId &&
            j.load === i.load &&
            j.side === i.side &&
            (j.variant || "") === (i.variant || "") &&
            j.sets.some((r) => r.done),
        )
        .map((j) => ({ j, pain: a.discomfort })),
    );
}
export function advise(s: Session, i: Item, sessions: Session[], step: string) {
  const past = history(s, i, sessions),
    rows = i.sets.filter((r) => r.done),
    full = rows.length === i.sets.length;
  const next = rows.length && !full;
  const title = next ? "Next set" : full ? "Next workout" : "Start here";
  const say = (text: string) => ({ title, text });
  if (s.discomfort || (past[0]?.pain && !full))
    return {
      title: "Review first",
      text: "Stop painful movements. Review discomfort before progressing.",
    };
  const bounds = (j: Item) =>
    j.target.match(
      /^\s*(?:(\d+)\s*[x×]\s*)?(\d+)(?:\s*[-–]\s*(\d+))?(?:\s*\/\s*side)?\s*$/i,
    );
  const b = bounds(i);
  if (!b) return say("Enter a rep range, e.g. 3 × 8–10.");
  const lo = +b[2],
    hi = +(b[3] || b[2]);
  if (!lo || lo > hi) return say("Check the rep range.");
  const range = lo === hi ? String(lo) : lo + "–" + hi;
  const side = i.side ? " per side" : "";
  const base = full || next ? i : past[0]?.j;
  if (!base)
    return say(
      range + " reps" + side + " · Leave 2–3 in reserve. Log kg and RIR.",
    );
  const unit = i.load === "Total" ? " kg" : " kg each";
  const done = base.sets.filter((r) => r.done),
    last = done.at(-1)!;
  const kg = last.kg,
    label = kg !== "" ? kg + unit + " · " : "";
  const goal = (reps: string) =>
    say(label + reps + " reps" + side + " · RIR 2–3");
  if ((last.rir !== "" && +last.rir < 2) || +last.reps < lo)
    return say(
      "Recover first. Reduce by one step if needed. Aim for " +
        lo +
        side +
        " with 2–3 in reserve.",
    );
  if (!kg || !last.rir || done.some((r) => !r.rir || !r.kg))
    return say(
      "Last: " +
        label +
        last.reps +
        side +
        ". Log kg and RIR before increasing.",
    );
  if (next) {
    if (done.some((r) => +r.rir < 2))
      return say("Keep 2–3 in reserve. Lower the load if needed.");
    const n = Math.min(hi, +last.reps + (+last.rir >= 4 ? 1 : 0));
    return goal(
      +last.rir >= 4 || n === lo ? String(n) : Math.max(lo, n - 1) + "–" + n,
    );
  }
  const comparable = (j: Item) => {
    const a = bounds(j);
    return (
      a &&
      +a[2] === lo &&
      +(a[3] || a[2]) === hi &&
      (!a[1] || +a[1] === j.sets.length) &&
      j.sets.length === i.sets.length &&
      j.sets.every(
        (r) =>
          r.done &&
          r.kg !== "" &&
          +r.kg === +kg &&
          r.rir !== "" &&
          +r.rir >= 2 &&
          +r.reps >= lo,
      )
    );
  };
  if (!comparable(base) || (b[1] && +b[1] !== i.sets.length))
    return say(
      "Last: " +
        label +
        last.reps +
        side +
        ". Review sets, load and RIR before progressing.",
    );
  const top = (j: Item) => comparable(j) && j.sets.every((r) => +r.reps >= hi);
  const prior = past[full ? 0 : 1];
  if (top(base)) {
    if (!prior || prior.pain || !top(prior.j))
      return say(
        label + hi + side + " each set · Repeat once before increasing.",
      );
    if (+step > 0 && +step <= +kg * 0.1 && +kg + +step <= 99999)
      return say(
        +(+kg + +step).toFixed(3) +
          unit +
          " × " +
          lo +
          side +
          " · Two sessions at target. Keep RIR ≥ 2.",
      );
    return say(
      label +
        hi +
        side +
        " · Hold. Set an available increment ≤ 10% to progress.",
    );
  }
  const targets = done.map((r) => Math.min(hi, +r.reps));
  const k = targets.findIndex((v, n) => v < hi && +done[n].rir >= 3);
  if (k >= 0) targets[k]++;
  return goal(targets.join(" / "));
}
