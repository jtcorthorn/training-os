import { build, useUpdates } from "./updates";
import { Voice } from "./voice";
import { dictate } from "./speech";
import { advise, history } from "./coach";
import { Mic } from "lucide-react";
import { ExercisePhoto, guide } from "./motion";

import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Dumbbell,
  CalendarDays,
  ChartNoAxesColumn,
  BookOpen,
  Timer,
  Check,
  Plus,
  ChevronRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  X,
  HardDrive,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "./style.css";
import {
  type Data,
  type Move,
  type Session,
  type Item,
  load,
  save,
  preUpdateJournal,
  parse,
  days,
  program,
  slots,
  empty,
  count,
} from "./data";
import { localDate } from "./data";
const today = localDate();
const date = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    ...(d.slice(0, 4) !== today.slice(0, 4)
      ? { year: "numeric" as const }
      : {}),
    month: "short",
    day: "numeric",
  });
const tabs = ["Today", "Program", "Progress", "Library"],
  icons = [Dumbbell, CalendarDays, ChartNoAxesColumn, BookOpen];
const uid = () => crypto.randomUUID();
const root = createRoot(document.querySelector("#root")!);
load()
  .then((data) => root.render(<App start={data} />))
  .catch(() =>
    root.render(
      <main>
        Unable to read local data. Keep this browser’s storage intact and reopen
        Training OS.
      </main>,
    ),
  );
function App({ start }: { start: Data }) {
  const updates = useUpdates();
  const offline = updates.cached;
  const [resume] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("training-resume") || "null",
      ) as { id: string; tab: number; top: number; paused: number } | null;
    } catch {
      return null;
    }
  });
  const restored = start.sessions.findIndex((item) => item.id === resume?.id);
  const [data, set] = useState(start),
    [index, pick] = useState(
      restored >= 0
        ? restored
        : Math.max(
            0,
            start.sessions.findIndex(
              (s) => s.date === today && s.items.length,
            ) >= 0
              ? start.sessions.findIndex(
                  (s) => s.date === today && s.items.length,
                )
              : start.sessions.findIndex((s) => s.date === today),
          ),
    ),
    [tab, go] = useState(resume?.tab ?? 0);
  const [voice, mic] = useState<string | null>(null),
    [receipt, notice] = useState<{ before: Data; after: Data; text: string }>(),
    [repeatDate, chooseDate] = useState(today);
  const [panel, show] = useState(""),
    [slot, select] = useState(""),
    [status, report] = useState("Local only"),
    [err, error] = useState(""),
    [now, tick] = useState(Date.now()),
    [query, search] = useState(""),
    [editing, edit] = useState<Move>(),
    [paused, pause] = useState(resume?.paused ?? 0);
  const [original, setOriginal] = useState<unknown>();
  const modal = useRef<HTMLDialogElement>(null),
    chain = useRef(Promise.resolve()),
    pending = useRef(0);
  const s = data.sessions[index],
    first = s.id === days[0] || !!s.paired,
    offDay = !s.items.length && s.title === "Rest",
    locked = s.state !== "Open",
    all = s.items.flatMap((i) => i.sets),
    total = all.length,
    done = count(s);
  const left = Math.max(
      0,
      Math.ceil((data.until - Math.max(now, Date.now())) / 1000),
    ),
    clock = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  useEffect(() => {
    if (panel === "Local data") {
      preUpdateJournal()
        .then(setOriginal)
        .catch(() => setOriginal(undefined));
    }
    if (panel) modal.current?.showModal();
    else modal.current?.close();
  }, [panel]);
  useEffect(() => {
    if (resume) {
      sessionStorage.removeItem("training-resume");
      requestAnimationFrame(() => window.scrollTo(0, resume.top));
    }
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const [applying, apply] = useState(false);
  const [updateError, updateWarning] = useState("");
  async function reloadSaved() {
    if (applying || voice !== null || err) return;
    apply(true);
    try {
      await chain.current;
      if (pending.current) throw Error();
      sessionStorage.setItem(
        "training-resume",
        JSON.stringify({ id: s.id, tab, top: window.scrollY, paused }),
      );
      location.reload();
    } catch {
      apply(false);
      updateWarning("Could not confirm save. Export JSON before reloading.");
    }
  }
  const updateButton = (
    <button
      className="lime"
      disabled={applying || !!err || voice !== null || status === "Saving…"}
      onClick={reloadSaved}
    >
      {applying ? "Saving…" : "Update now"}
    </button>
  );
  function commit(next: Data, backup?: Data) {
    try {
      parse(next);
    } catch {
      alert(
        "Check the values. Use positive whole reps and non-negative kg and RIR.",
      );
      return;
    }
    set(next);
    report("Saving…");
    pending.current++;
    chain.current = chain.current
      .then(() => save(next, backup))
      .then(() => {
        if (!--pending.current) report("Saved locally");
      });
    chain.current.catch((e) => error(String(e)));
  }
  function update(p: Partial<Session>, seconds = 0) {
    commit({
      ...data,
      until: seconds ? Date.now() + seconds * 1000 : data.until,
      sessions: data.sessions.map((a) => (a.id === s.id ? { ...a, ...p } : a)),
    });
  }
  function change(i: Item, p: Partial<Item>, seconds = 0) {
    update(
      { items: s.items.map((a) => (a === i ? { ...i, ...p } : a)) },
      seconds,
    );
  }
  function open(i: number) {
    pick(i);
    go(0);
    window.scrollTo(0, 0);
  }
  function timer(n: number) {
    tick(Date.now());
    commit({ ...data, until: n ? Date.now() + n * 1000 : 0 });
  }
  function attach(key: string) {
    select(key);
    edit(undefined);
    show("Add exercise");
  }
  function assign(m: Move, library = data.library) {
    const item: Item = {
      exerciseId: m.id,
      slot,
      target: "",
      sets: [empty()],
      side: false,
      load: "Total",
    };
    commit({
      ...data,
      library,
      sessions: data.sessions.map((a) =>
        a !== s ? a : { ...s, items: [...s.items, item] },
      ),
    });
    show("");
  }
  function exportData(snapshot: unknown = data, prefix = "Training_OS_") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = prefix + today + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  async function restore(file: File) {
    try {
      const d = parse(JSON.parse(await file.text()));
      if (
        confirm(
          "Replace this journal with " +
            d.sessions.reduce((n, a) => n + count(a), 0) +
            " completed sets? Export your current journal first to keep a portable copy.",
        )
      ) {
        commit(d, data);
        show("");
        open(0);
      }
    } catch {
      alert("Unsupported or invalid journal. Your current data is unchanged.");
    }
  }
  const lookup = (id: string) => data.library.find((m) => m.id === id)!;
  function info(m: Move) {
    return (
      <details>
        <summary>Technique & evidence</summary>
        <p>{m.technique || "No technique notes yet."}</p>
        <p>Alternatives · {m.alternatives || "None recorded"}</p>
        <p>Review · {m.caution || "Use only familiar, pain-free movements."}</p>
        {m.source && <p>Evidence · {m.source}</p>}
        {guide(m.name) && (
          <p>
            <a target="_blank" rel="noreferrer" href={guide(m.name)!}>
              Technique guide ↗
            </a>{" "}
            · Exercise reference, not a clinical review of this clip.
          </p>
        )}
      </details>
    );
  }
  function repeat() {
    if (
      !repeatDate ||
      repeatDate <= s.date ||
      data.sessions.some((a) => a.date === repeatDate)
    )
      return alert("Choose a later date outside the existing schedule.");
    const copy: Session = {
      id: uid(),
      date: repeatDate,
      title: s.title,
      state: "Open",
      paired: first,
      energy: "",
      notes: "",
      discomfort: false,
      items: s.items.map((i) => ({
        ...i,
        step: undefined,
        sets: i.sets.map(() => empty()),
      })),
    };
    commit({ ...data, sessions: [...data.sessions, copy] });
    open(data.sessions.length);
  }
  function restAfter(i: Item, n: number) {
    const mate = s.items.find(
      (a) => a.slot === i.slot[0] + (i.slot[1] === "1" ? "2" : "1"),
    );
    return s.discomfort
      ? 0
      : first && mate?.sets[n] && !mate.sets[n].done
        ? 45
        : 120;
  }
  function logSpeech(t: string) {
    let current = s;
    const changes = t
      .split(/\s+(?:y\s+)?(?:luego|despu[eé]s|y en|y para)\s+|[;]/i)
      .map((part) => {
        const result = dictate(part, current, data.library, voice || undefined);
        current = {
          ...current,
          items: current.items.map((j) =>
            j === result.i ? { ...j, sets: result.sets } : j,
          ),
        };
        return result;
      });
    const { i, n, edit } = changes.at(-1)!;
    const rest = edit ? 0 : restAfter(i, n);
    const after = {
      ...data,
      until: rest ? Date.now() + rest * 1000 : data.until,
      sessions: data.sessions.map((a) => (a !== s ? a : current)),
    };
    parse(after);
    if (!edit) pause(0);
    commit(after);
    notice({
      before: data,
      after,
      text: changes
        .map(
          ({ i, sets }) =>
            lookup(i.exerciseId).name +
            " · " +
            sets
              .filter((r) => r.done)
              .map(
                (r) =>
                  (r.kg ? r.kg + " kg × " : "") +
                  r.reps +
                  (r.rir ? " @ RIR " + r.rir : ""),
              )
              .join(" / "),
        )
        .join(" · "),
    });
    mic(null);
  }
  function card(key: string) {
    const i = s.items.find((a) => a.slot === key);
    if (!i)
      return locked ? null : (
        <button
          className="add"
          key={key}
          disabled={total >= 25}
          onClick={() => attach(key)}
        >
          <b>{key}</b> Add exercise <Plus />
        </button>
      );
    const m = lookup(i.exerciseId);
    const past = history(s, i, data.sessions);
    const step =
      i.step ?? past.find((x) => x.j.step !== undefined)?.j.step ?? "";
    const advice = advise(s, i, data.sessions, step);
    const prev = past[0]?.j.sets
      .filter((r) => r.done)
      .map((r) => ({ ...r, load: i.load, side: i.side }))
      .at(-1);
    return (
      <article id={"move-" + key} key={key}>
        <div className="line">
          <b>{first ? key : <Dumbbell />}</b>
          <h3>{m.name}</h3>
          {!locked && i.sets.every((r) => !r.done) && (
            <button
              aria-label="Remove exercise"
              onClick={() =>
                confirm("Remove exercise and its unfinished entries?") &&
                update({ items: s.items.filter((a) => a !== i) })
              }
            >
              <X />
            </button>
          )}
        </div>
        <small>
          {m.primary}{" "}
          {prev &&
            " · Last " +
              (prev.kg || "—") +
              " kg (" +
              prev.load +
              ") × " +
              prev.reps +
              (prev.side ? " per side" : "")}
        </small>
        <ExercisePhoto move={m} />
        {info(m)}
        <aside className="coach" aria-live="polite">
          <div>
            <b>{advice.title}</b>
            <div>{advice.text}</div>
          </div>
          {!locked && (
            <button
              aria-label={"Dictate " + m.name}
              onClick={() => mic(i.exerciseId)}
            >
              <Mic />
            </button>
          )}
        </aside>
        <fieldset disabled={locked}>
          <details>
            <summary>Equipment & progression</summary>
            <label>
              Variant / machine
              <input
                disabled={i.sets.some((r) => r.done)}
                placeholder="Standard"
                value={i.variant || ""}
                onChange={(e) =>
                  change(i, { variant: e.target.value, step: undefined })
                }
              />
            </label>
            <label>
              Smallest step (kg)
              <input
                inputMode="decimal"
                placeholder="e.g. 2"
                value={step}
                onChange={(e) => {
                  const v = e.target.value.replace(",", ".");
                  if (/^(\d+(\.\d{0,3})?)?$/.test(v)) change(i, { step: v });
                }}
              />
            </label>
            <p>
              Build reps first. After two comparable sessions at the top with
              RIR ≥ 2, try one available step up to 10%. Keep the same equipment
              label. Suggestions only.
            </p>
            <a
              href="https://pubmed.ncbi.nlm.nih.gov/36199287/"
              target="_blank"
              rel="noreferrer"
            >
              Reps & load research
            </a>{" "}
            ·{" "}
            <a
              href="https://pubmed.ncbi.nlm.nih.gov/41843416/"
              target="_blank"
              rel="noreferrer"
            >
              ACSM 2026
            </a>
          </details>
          <div className="line">
            <input
              aria-label="Planned sets and reps"
              placeholder="Target, e.g. 2 × 10"
              value={i.target}
              onChange={(e) => change(i, { target: e.target.value })}
            />
            <select
              aria-label="Load basis"
              disabled={i.sets.some((r) => r.done)}
              value={i.load}
              onChange={(e) =>
                change(i, {
                  load: e.target.value as Item["load"],
                  step: undefined,
                })
              }
            >
              <option>Total</option>
              <option>Per dumbbell</option>
            </select>
          </div>
          <label>
            <input
              type="checkbox"
              checked={i.side}
              disabled={i.sets.some((r) => r.done)}
              onChange={() => change(i, { side: !i.side })}
            />{" "}
            Reps per side
          </label>
          <div className="grid">
            <small>Set</small>
            <small>kg</small>
            <small>{i.side ? "Reps/side" : "Reps"}</small>
            <small>RIR</small>
            <small>Done</small>
          </div>
          {i.sets.map((r, n) => (
            <div className="grid" key={n}>
              {n + 1}
              {(["kg", "reps", "rir"] as const).map((k) => (
                <input
                  key={k}
                  inputMode={k === "reps" ? "numeric" : "decimal"}
                  aria-label={k + " " + (n + 1)}
                  placeholder="·"
                  readOnly={r.done}
                  value={r[k]}
                  onChange={(e) => {
                    const v = e.target.value.replace(",", ".");
                    if ((k === "reps" ? /^\d*$/ : /^(\d+(\.\d*)?)?$/).test(v))
                      change(i, {
                        sets: i.sets.map((a) =>
                          a === r ? { ...r, [k]: v } : a,
                        ),
                      });
                  }}
                />
              ))}
              <button
                aria-label={"Done " + (n + 1)}
                aria-pressed={r.done}
                className={r.done ? "lime" : ""}
                onClick={() => {
                  if (!r.done && !Number(r.reps))
                    return alert("Enter reps first.");
                  const rest = restAfter(i, n);
                  pause(0);
                  change(
                    i,
                    {
                      sets: i.sets.map((a) =>
                        a === r
                          ? {
                              ...r,
                              done: !r.done,
                              timestamp: r.done ? "" : new Date().toISOString(),
                            }
                          : a,
                      ),
                    },
                    r.done || s.discomfort ? 0 : rest,
                  );
                }}
              >
                <Check />
              </button>
            </div>
          ))}
          <div className="line">
            <button
              disabled={first && total >= 25}
              onClick={() => change(i, { sets: [...i.sets, empty()] })}
            >
              + Set
            </button>
            {i.sets.length > 1 && !i.sets.at(-1)?.done && (
              <button onClick={() => change(i, { sets: i.sets.slice(0, -1) })}>
                Remove last
              </button>
            )}
          </div>
        </fieldset>
      </article>
    );
  }
  const volume: Record<string, number[]> = Object.create(null);
  for (const a of data.sessions)
    for (const j of a.items) {
      const m = lookup(j.exerciseId);
      [m.primary || "Unassigned", m.secondary].forEach((v, n) => {
        if (j.sets.some((r) => r.done) && v && (!n || v !== m.primary))
          (volume[v] ??= [0, 0])[n] += j.sets.filter((r) => r.done).length;
      });
    }
  return (
    <>
      <header>
        <div>
          <img src="./192.png" width="35" alt="" />
          Training OS
          <span />
          <button onClick={() => show("Rest timer")}>
            <Timer />
            {left ? clock : paused ? "Paused" : data.until ? "Ready" : "Rest"}
          </button>
          <button aria-label="Local data" onClick={() => show("Local data")}>
            <HardDrive />
          </button>
        </div>
      </header>
      {voice !== null && (
        <Voice
          name={voice ? lookup(voice).name : "Log by voice"}
          close={() => mic(null)}
          run={logSpeech}
        />
      )}
      {receipt && receipt.after === data && (
        <div className="receipt" role="status">
          {receipt.text}
          <button
            onClick={() => {
              commit(receipt.before);
              notice(undefined);
            }}
          >
            Undo
          </button>
        </div>
      )}
      <main>
        {err && <p role="alert">{err}</p>}
        {updates.status === "ready" && (
          <div className="coach upgrade" role="status">
            <div>
              <b>Update ready</b>Resume here after saving.
            </div>
            {updateButton}
          </div>
        )}
        {updateError && <p role="alert">{updateError}</p>}
        {tab === 0 ? (
          <>
            <section>
              <small>Strength training</small>
              <h1>{s.title || "Open session"}</h1>
              <button onClick={() => go(1)}>
                {date(s.date)} <ChevronRight />
              </button>
            </section>
            {offDay ? (
              <p>
                No workout scheduled. Open Program to see your training days.
              </p>
            ) : (
              <>
                <div className="line">
                  <strong>
                    {done} / {total} sets
                  </strong>
                  <span />
                  {locked ? s.state : status}
                  {!locked && !!total && (
                    <button aria-label="Log by voice" onClick={() => mic("")}>
                      <Mic />
                    </button>
                  )}
                </div>
                <progress value={done} max={total || 1} />
                {first ? (
                  <details open={!total}>
                    <summary>5 pairs · 25 sets max</summary>Alternate 1 and 2.
                    Rest 30–45s between movements and 90–120s after each pair,
                    longer if needed. Finish extra sets individually. If
                    fatigued or detrained, reduce to 1–2 sets per exercise.
                  </details>
                ) : (
                  <p>
                    {s.id === days[6] ? "Optional · Skip if fatigued. " : ""}
                    Provisional · Review before training.
                  </p>
                )}
                <p>
                  Exclude warm-up sets. Start at 2–3 RIR or more. No failure.
                  Use familiar, pain-free movements only.
                </p>
                <label className="pain">
                  <input
                    type="checkbox"
                    checked={s.discomfort}
                    onChange={() => update({ discomfort: !s.discomfort })}
                  />{" "}
                  Knee pain or other discomfort
                </label>
                {s.discomfort && (
                  <p role="alert">
                    Stop the painful movement. Review with a sports
                    physiotherapist before progressing.
                  </p>
                )}
                {!total && !locked && (
                  <p>
                    Exercise details pending. Add your own movements to start
                    logging.
                  </p>
                )}
                {total > 0 && (
                  <details className="outline">
                    <summary>Exercise list · {s.items.length}</summary>
                    {[...s.items]
                      .sort((a, b) =>
                        first ? a.slot.localeCompare(b.slot) : 0,
                      )
                      .map((i, n) => (
                        <button
                          key={i.slot}
                          onClick={() =>
                            document
                              .getElementById("move-" + i.slot)
                              ?.scrollIntoView({ block: "start" })
                          }
                        >
                          <b>{first ? i.slot : n + 1}</b>
                          {lookup(i.exerciseId).name}
                          <span />
                          <small>{i.target}</small>
                        </button>
                      ))}
                  </details>
                )}
                {first
                  ? "ABCDE".split("").map((l) => (
                      <div className="pair" key={l}>
                        <h2>Pair {l}</h2>
                        {slots.filter((k) => k.startsWith(l)).map(card)}
                      </div>
                    ))
                  : s.items.map((a) => card(a.slot))}
                {!first && !locked && (
                  <button className="add" onClick={() => attach(uid())}>
                    <Plus /> Add exercise
                  </button>
                )}
              </>
            )}
            {!!total && (
              <details>
                <summary>Repeat workout</summary>
                <label>
                  New date
                  <input
                    type="date"
                    value={repeatDate}
                    onChange={(e) => chooseDate(e.target.value)}
                  />
                </label>
                <button onClick={repeat}>Create empty session</button>
              </details>
            )}
            <h2>Session notes</h2>
            <input
              placeholder="How’s your energy?"
              aria-label="Energy"
              value={s.energy}
              onChange={(e) => update({ energy: e.target.value })}
            />
            <textarea
              aria-label="Notes"
              placeholder="Performance, recovery or discomfort"
              value={s.notes}
              onChange={(e) => update({ notes: e.target.value })}
            />
            <button
              className="lime wide"
              disabled={!locked && !done}
              onClick={() => update({ state: locked ? "Open" : "Finished" })}
            >
              {locked ? "Reopen session" : "Finish session"}
            </button>
            {s.id === days[6] && !locked && !done && (
              <button
                className="wide"
                onClick={() => update({ state: "Skipped" })}
              >
                Skip optional session
              </button>
            )}
          </>
        ) : (
          <>
            <h1>{tabs[tab]}</h1>
            {tab === 1 ? (
              <>
                <p>
                  11-day starter plan ·{" "}
                  <a href="./guide.html">Guía e instalación</a>
                </p>
                <p>{program.goals.join(" · ")}</p>
                <p>
                  Adjust dates below. To train beyond this plan, open a workout
                  and repeat it on a later date.
                </p>
                {data.sessions
                  .map((a, i) => ({ a, i }))
                  .sort((x, y) => x.a.date.localeCompare(y.a.date))
                  .map(({ a, i }) => (
                    <div key={a.id} className="line day">
                      <button onClick={() => open(i)}>
                        {a.title || "Day " + (days.indexOf(a.id) + 1)}
                        <small>
                          {a.items.length
                            ? a.state +
                              " · " +
                              count(a) +
                              "/" +
                              a.items.flatMap((i) => i.sets).length +
                              " sets"
                            : "No workout"}
                        </small>
                      </button>
                      <span />
                      <select
                        aria-label={
                          "Date " +
                          (days.includes(a.id) ? a.id : a.date + " " + a.title)
                        }
                        value={a.date}
                        onChange={(e) =>
                          commit({
                            ...data,
                            sessions: data.sessions.map((b) =>
                              b === a ? { ...a, date: e.target.value } : b,
                            ),
                          })
                        }
                      >
                        {[
                          ...new Set([
                            ...days.map((_, n) =>
                              localDate(
                                n,
                                new Date(data.sessions[0].date + "T12:00:00"),
                              ),
                            ),
                            ...data.sessions.map((a) => a.date),
                          ]),
                        ]
                          .sort()
                          .map((d) => (
                            <option value={d} key={d}>
                              {date(d)}
                            </option>
                          ))}
                      </select>
                      <button
                        aria-label={
                          "Open " +
                          (days.includes(a.id) ? a.id : a.date + " " + a.title)
                        }
                        onClick={() => open(i)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  ))}
              </>
            ) : tab === 2 ? (
              <>
                <h2>Muscle volume</h2>
                <p>
                  Each completed set counts once for its primary muscle and once
                  for a distinct secondary muscle. Per-side work counts once.
                </p>
                {Object.entries(volume).map(([name, v]) => (
                  <p key={name}>
                    {name} · {v[0]} primary · {v[1]} secondary
                  </p>
                ))}
                <h2>History</h2>
                {!data.sessions.some((a) => count(a) || a.state !== "Open") && (
                  <p>No completed sets yet.</p>
                )}
                {data.sessions.map((a, i) =>
                  count(a) || a.state !== "Open" ? (
                    <article key={a.id}>
                      <button onClick={() => open(i)}>
                        {date(a.date)} · {a.state}
                        <ChevronRight />
                      </button>
                      {a.discomfort && (
                        <p role="alert">
                          Discomfort · Review before progressing
                        </p>
                      )}
                      {a.items.map((j) => (
                        <div key={j.slot}>
                          {j.sets
                            .filter((r) => r.done)
                            .map((r, n) => (
                              <p key={n}>
                                {lookup(j.exerciseId).name} · {r.kg || "—"} kg (
                                {j.load}) × {r.reps}
                                {j.side ? " per side" : ""} · RIR {r.rir || "—"}
                                <br />
                                <small>
                                  {new Date(r.timestamp).toLocaleString(
                                    "en-US",
                                  )}
                                </small>
                              </p>
                            ))}
                        </div>
                      ))}
                      {a.notes}
                    </article>
                  ) : null,
                )}
              </>
            ) : (
              <>
                <button
                  className="lime wide"
                  onClick={() => {
                    edit(undefined);
                    show("New exercise");
                  }}
                >
                  <Plus /> New exercise
                </button>
                <input
                  placeholder="Search exercises"
                  aria-label="Search"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {!data.library.length && (
                  <p>
                    Your exercises will appear here when you add them to a
                    session or the library.
                  </p>
                )}
                {data.library
                  .filter((m) =>
                    m.name.toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((m) => (
                    <article key={m.id}>
                      <h3>{m.name}</h3>
                      {m.primary}
                      <ExercisePhoto move={m} />
                      {info(m)}
                      <button
                        onClick={() => {
                          edit(m);
                          show("Edit exercise");
                        }}
                      >
                        Edit exercise
                      </button>
                    </article>
                  ))}
              </>
            )}
          </>
        )}
      </main>
      <nav>
        {tabs.map((t, n) => {
          const Icon = icons[n];
          return (
            <button
              key={t}
              aria-current={tab === n}
              onClick={() => {
                if (!n)
                  open(
                    Math.max(
                      0,
                      data.sessions.findIndex((a) => a.date === today),
                    ),
                  );
                else {
                  go(n);
                  window.scrollTo(0, 0);
                }
              }}
            >
              <Icon />
              {t}
            </button>
          );
        })}
      </nav>
      <dialog ref={modal} onCancel={() => show("")}>
        <div className="line">
          <h2>{panel}</h2>
          <span />
          <button aria-label="Close" onClick={() => show("")}>
            <X />
          </button>
        </div>
        {panel === "Rest timer" ? (
          <>
            <h1 aria-live="off">
              {left
                ? clock
                : paused
                  ? paused + "s"
                  : data.until
                    ? "Rest complete"
                    : "0:00"}
            </h1>
            <div className="line">
              {[30, 45, 90, 120].map((n) => (
                <button
                  key={n}
                  onClick={() => {
                    pause(0);
                    timer(n);
                  }}
                >
                  {n}s
                </button>
              ))}
            </div>
            <div className="line">
              <button
                onClick={() => {
                  pause(left);
                  timer(paused);
                }}
                disabled={!left && !paused}
              >
                {left ? <Pause /> : <Play />}
              </button>
              <button
                onClick={() => {
                  pause(0);
                  timer(left + 15);
                }}
              >
                +15s
              </button>
              <button
                aria-label="Reset"
                onClick={() => {
                  pause(0);
                  timer(0);
                }}
              >
                <RotateCcw />
              </button>
            </div>
          </>
        ) : panel === "Local data" ? (
          <>
            <p>
              {offline
                ? "Journal ready offline · Demos cache in the background"
                : "Offline cache not confirmed"}{" "}
              · {status}
            </p>
            <div className="coach">
              <div>
                <b>Training OS · {build.slice(0, 7)}</b>
                <div role="status">{updates.text}</div>
              </div>
              {updates.status === "ready" ? (
                updateButton
              ) : (
                <button
                  disabled={["checking", "downloading"].includes(
                    updates.status,
                  )}
                  onClick={updates.check}
                >
                  Check for updates
                </button>
              )}
            </div>
            {updateError && <p role="alert">{updateError}</p>}
            <p>
              Stored on this browser only. Clearing site data erases your
              journal. JSON backups are unencrypted. Keep them private.
            </p>
            <button className="wide lime" onClick={() => exportData()}>
              <ArrowDownToLine />
              Export JSON
            </button>
            {original !== undefined && (
              <button
                className="wide"
                onClick={() =>
                  exportData(original, "Training_OS_before_update_")
                }
              >
                <ArrowDownToLine /> Export pre-update JSON
              </button>
            )}
            <label>
              <ArrowUpFromLine />
              Import JSON
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) restore(f);
                  e.target.value = "";
                }}
              />
            </label>
          </>
        ) : (
          panel && (
            <>
              {panel === "Add exercise" &&
                data.library
                  .filter((m) => !s.items.some((i) => i.exerciseId === m.id))
                  .map((m) => (
                    <button
                      className="wide"
                      key={m.id}
                      onClick={() => assign(m)}
                    >
                      {m.name}
                      <Plus />
                    </button>
                  ))}
              <form
                key={panel}
                onSubmit={(e) => {
                  e.preventDefault();
                  const m = {
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    id: editing?.id || uid(),
                  } as Move;
                  m.name = m.name.trim();
                  if (
                    !m.name ||
                    data.library.some(
                      (a) =>
                        a.id !== m.id &&
                        a.name.toLowerCase() === m.name.toLowerCase(),
                    )
                  )
                    return alert("Use a unique exercise name.");
                  const library = editing
                    ? data.library.map((a) => (a.id === m.id ? m : a))
                    : [...data.library, m];
                  if (panel === "Add exercise") assign(m, library);
                  else {
                    commit({ ...data, library });
                    show("");
                  }
                }}
              >
                {Object.entries({
                  name: "Exercise name",
                  primary: "Primary muscle",
                  secondary: "Secondary muscle",
                  technique: "Technique",
                  alternatives: "Alternatives",
                  caution: "Limitations",
                  source: "Evidence reference",
                }).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      name={key}
                      required={key === "name"}
                      defaultValue={editing?.[key as keyof Move]}
                    />
                  </label>
                ))}
                <button className="lime wide">Save exercise</button>
              </form>
            </>
          )
        )}
      </dialog>
    </>
  );
}
