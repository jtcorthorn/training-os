import type { Session, Move, Item } from "./data";
import { catalog } from "./strength";
const aliases = [
  "press inclinado|inclinado|pecho inclinado|press de pecho inclinado",
  "jalon|jalones|polea alta",
  "press plano|plano|pecho plano|press de pecho plano",
  "remo|remo apoyado",
  "laterales|elevaciones laterales|hombros",
  "pajaros|posteriores|pec deck inverso",
  "biceps|curl inclinado|curl de biceps",
  "triceps|cuerda|extension de triceps",
  "abdominales|crunch|abdominal",
  "pallof|palof|palo f|press pallof",
  "prensa|prensa inclinada",
  "extension de piernas|extensiones|cuadriceps",
  "sentadilla|sentadillas",
  "femoral|femorales|curl de piernas",
  "gemelos|pantorrillas|pantorrilla",
];
const nums =
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve".split(
    " ",
  );
const clean = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[,;:!¿?¡]|[.]($|\s)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
function numberWords(t: string) {
  return t
    .replace(/\b(una|un)\b/g, "uno")
    .replace(
      /\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)(?: y (uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?\b/g,
      (_, a, b) =>
        String(
          30 +
            "treinta cuarenta cincuenta sesenta setenta ochenta noventa"
              .split(" ")
              .indexOf(a) *
              10 +
            (b ? nums.indexOf(b) : 0),
        ),
    )
    .replace(/[a-z]+/g, (w) => (nums.includes(w) ? String(nums.indexOf(w)) : w))
    .replace(/(\d+) (coma|punto) (\d+)/g, "$1.$3")
    .replace(/(\d+) y medio\b/g, "$1.5");
}
export function dictate(
  raw: string,
  s: Session,
  library: Move[],
  focus?: string,
) {
  const fail = (message: string): never => {
    throw Error(message);
  };
  if (s.state !== "Open") fail("Session locked.");
  let t = clean(raw);
  if (
    !t ||
    /\d\s*-\s*\d|^\s*-/.test(t) ||
    /\b(no|o|creo|quizas|dolor|duele|menos|mas o menos|entre|unas|unos|calentamiento)\b/.test(
      t,
    )
  )
    fail("Check the wording. Nothing logged.");
  const choices = s.items
    .flatMap((i) => {
      const m = library.find((m) => m.id === i.exerciseId)!;
      const index = catalog.findIndex((c) => clean(c.name) === clean(m.name));
      return [clean(m.name), ...(aliases[index]?.split("|") || [])]
        .filter((a) => (" " + t + " ").includes(" " + a + " "))
        .map((a) => ({ i, a }));
    })
    .sort((x, y) => y.a.length - x.a.length);
  const match = choices[0];
  if (
    choices.some((x) => x.i !== match.i) ||
    (match && focus && match.i.exerciseId !== focus)
  )
    fail("Choose one exercise at a time.");
  let item: Item | undefined =
    match?.i || s.items.find((i) => i.exerciseId === focus);
  if (match) t = (" " + t + " ").replace(" " + match.a + " ", " ").trim();
  const correction =
    /\b(perdon|corrige|corrijo|eran|fueron en realidad)\b/.test(t);
  const reserve =
    /\b(me quedaban|me quedaron|en reserva|rir|en recamara)\b/.test(t);
  if (!item && (correction || (reserve && !/\bhice\b/.test(t))))
    item = s.items
      .flatMap((i) => i.sets.filter((r) => r.done).map((r) => ({ i, r })))
      .sort((a, b) => b.r.timestamp.localeCompare(a.r.timestamp))[0]?.i;
  const i = item ?? fail("Select the exercise mic or say its name.");
  if (!i.side && /\b(lado|lados)\b/.test(t)) fail("Check per-side settings.");
  if (!i.side && /\bpor pierna\b/.test(t)) fail("Check per-side settings.");
  if (
    (i.load === "Total" && /mancuerna|cada una/.test(t)) ||
    (i.load !== "Total" && /\btotal\b/.test(t))
  )
    fail("Check load basis.");
  t = numberWords(t).replace(/\b(\d+)\s*x\s*(\d+)\b/g, "$1 x $2");
  if (/\b\d+ series?\s*$/.test(t)) fail("Say the reps for each set.");
  if (/\bcon \d+(?:\.\d+)?$/.test(t)) t += " kilos";
  let kg = "",
    rir = "";
  t = t.replace(
    /\b(?:con |peso )?(\d+(?:\.\d+)?)\s*(?:kilos?|kilogramos?|kg)\b(?: por mancuerna| cada una| en total)?/,
    (_, n) => {
      kg = n;
      return " ";
    },
  );
  t = t.replace(
    /\b(?:(?:me quedaban|me quedaron|rir) (\d+)(?: mas)?|(\d+) (?:en reserva|en recamara))\b/,
    (_, a, b) => {
      rir = a || b;
      return " ";
    },
  );
  if (/\bcon\b/.test(t)) fail("Please specify the load in kg.");
  t = t
    .replace(
      /\b(yo|hice|acabo de hacer|saque|logre|complete|termine|van|otras?|mas|repeticiones|reps|por lado|cada lado|perdon|corrige|corrijo|eran|fueron|en realidad|en|de|el|la|los|las|para|con|del|ahora|ya|y|me|salieron|fueron|serie|series)\b/g,
      (w) => (w === "de" ? "de" : " "),
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(de )+/, "")
    .replace(/ de$/, "");
  const sets = i.sets.map((r) => ({ ...r }));
  let n = -1;
  if (correction || (!t && rir)) {
    n =
      sets
        .map((r, k) => ({ r, k }))
        .filter((x) => x.r.done)
        .sort((a, b) => b.r.timestamp.localeCompare(a.r.timestamp))[0]?.k ?? -1;
    if (n < 0 || kg || (t && !/^[1-9]\d?$/.test(t)) || (!t && !rir))
      fail("Which completed set should change?");
    if (t) sets[n].reps = t;
    if (rir) sets[n].rir = rir;
  } else {
    const repeat = t.match(/^([1-9]) (?:de|por|x) ([1-9]\d?)$/);
    if (!repeat && /\b(?:con|por)\b/.test(t)) fail("Check the load and reps.");
    if (!repeat && !/^[1-9]\d?( [1-9]\d?)*$/.test(t))
      fail("Say reps, e.g. «hice diez con veinte kilos».");
    const reps = repeat
      ? Array<string>(+repeat[1]).fill(repeat[2])
      : t.split(" ");
    if (reps.length > 1 && rir) fail("Specify RIR for a single set.");
    const now = Date.now();
    reps.forEach((rep, k) => {
      n = sets.findIndex((r) => !r.done);
      const r = sets[n];
      if (
        !r ||
        r.reps ||
        (kg && r.kg && +kg !== +r.kg) ||
        (rir && r.rir && +rir !== +r.rir)
      )
        fail("Check available sets and existing values.");
      sets[n] = {
        done: true,
        kg: kg || r.kg,
        reps: rep,
        rir: rir || r.rir,
        timestamp: new Date(now + k).toISOString(),
      };
    });
  }
  return { i, sets, n, edit: correction || !t };
}
