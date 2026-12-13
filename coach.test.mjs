import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({
  resolve(spec, c, next) {
    return next(
      ["./strength", "./data"].includes(spec) ? spec + ".ts" : spec,
      c,
    );
  },
});
const { initial, parse } = await import("./data.ts");
const { advise } = await import("./coach.ts");
const { dictate } = await import("./speech.ts");
const d = initial(),
  s = d.sessions[0],
  i = s.items[0];
const speech = (t, focus = i.exerciseId) => dictate(t, s, d.library, focus);
const row = (reps, rir = "3", kg = "20") => ({
  done: true,
  reps: String(reps),
  kg,
  rir,
  timestamp: new Date().toISOString(),
});
const tip = (past = [], step = "2") => advise(s, i, past, step).text;
assert.equal(parse({ ...d, version: 2 }).version, 3);
assert.throws(() => parse({ ...d, sessions: [] }));
assert.deepEqual(
  speech("tres de doce con veinte kilos").sets.map((r) => r.kg + "x" + r.reps),
  Array(3).fill("20x12"),
);
assert.deepEqual(
  speech("En jalón hice doce, diez y nueve", "").sets.map((r) => r.reps),
  ["12", "10", "9"],
);
assert.equal(speech("hice diez con doce coma cinco kilos").sets[0].kg, "12.5");
assert.equal(speech("hice diez y me quedaron dos").sets[0].rir, "2");
for (const t of [
  "diez o doce",
  "no hice diez",
  "creo que ocho",
  "entre ocho y diez",
  "cero",
  "hice dos series",
  "cuatro de ocho",
  "hice diez pero me duele",
  "-2",
  "otra vez",
  "diez de press",
  "remo y jalón diez",
])
  assert.throws(() => speech(t), t);
i.sets[0] = row(8, "4");
assert.match(tip(), /9 reps/);
i.sets[0] = row(10, "3");
assert.match(tip(), /9–10/);
i.sets[1] = row(9, "2");
assert.match(tip(), /8–9/);
i.sets[1].rir = "1";
assert.match(tip(), /Recover/);
i.sets[1].rir = "";
assert.match(tip(), /Log kg/);
i.sets = [row(10), row(9), row(8)];
assert.match(tip(), /10 . 10 . 8/);
i.sets = [row(10), row(10), row(10)];
assert.match(tip(), /Repeat/);
const prev = structuredClone(s);
prev.date = "2000-01-01";
prev.id = "old";
assert.match(tip([prev]), /22 kg each/);
assert.doesNotMatch(tip([prev], "2.5"), /22.5 kg/);
for (const patch of [
  { variant: "Other" },
  { load: "Total" },
  { side: true },
  { target: "3 × 10–12" },
]) {
  const p = structuredClone(prev);
  Object.assign(p.items[0], patch);
  assert.doesNotMatch(tip([p]), /22 kg/);
}
prev.discomfort = true;
assert.doesNotMatch(tip([prev]), /22 kg/);
s.discomfort = true;
assert.match(tip([prev]), /Stop/);
s.discomfort = false;
prev.discomfort = false;
prev.date = "2099-01-01";
assert.doesNotMatch(tip([prev]), /22 kg/);
i.sets[2].rir = "";
assert.doesNotMatch(tip([prev]), /22 kg/);
console.log(
  "PASS speech parsing and ambiguity, progression, pain, equipment, dates, migration",
);
