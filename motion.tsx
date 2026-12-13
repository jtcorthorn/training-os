import React, { useEffect, useRef, useState } from "react";
import {
  Maximize2,
  Pause,
  Play,
  X,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { catalog } from "./strength";
import type { Move } from "./data";
const guides =
  "incline-dumbbell-press lat-pulldown-with-neutral-grip dumbbell-chest-press seated-machine-row cable-lateral-raise reverse-machine-fly incline-dumbbell-curl tricep-pushdown-with-rope cable-crunch pallof-press leg-press leg-extension squat lying-leg-curl standing-calf-raise".split(
    " ",
  );
export function guide(name: string) {
  const n = catalog.findIndex(
    (c) => c.name.toLowerCase() === name.toLowerCase(),
  );
  return n < 0
    ? null
    : n === 0
      ? "https://www.muscleandstrength.com/exercises/incline-dumbbell-bench-press.html"
      : "https://www.strengthlog.com/" + guides[n] + "/";
}
const cues = [
  "Incline bench · Lower under control, then press above your chest. Keep the wrists over the elbows.",
  "Neutral handles · Pull elbows toward your sides and return overhead without rocking.",
  "Flat bench · Keep the shoulders supported. Lower both weights evenly and press back up.",
  "Incline bench · Keep chest against the pad as elbows travel back. Return without swinging.",
  "Cable · Raise to a comfortable height and lower smoothly. Avoid shrugging.",
  "Rear delts · Keep the chest supported and the bend in the elbows steady on the return.",
  "Incline bench · Curl without moving the upper arms forward. Lower under control.",
  "Rope · Extend the elbows, then let them flex again without rocking the torso.",
  "Kneeling · Curl ribs toward pelvis, then release slowly. Avoid pulling with the arms.",
  "Standing · Press away, hold for two seconds and return. Keep the torso still. Repeat on both sides.",
  "Inclined sled · Keep pelvis supported. Press and return only as far as comfortable.",
  "Seated · Align knees with the machine pivot. Extend smoothly and control the return.",
  "Bodyweight example · Use your familiar squat variation and pain-free depth. Stop if your knee hurts.",
  "Prone · Curl heels toward the hips and return without lifting the pelvis.",
  "Standing · Lift and lower heels under control, without bouncing.",
];
const sequence = [0, 1, 2, 3, 2, 1];
export function ExercisePhoto({ move }: { move: Move }) {
  const id =
    catalog.findIndex((m) => m.name.toLowerCase() === move.name.toLowerCase()) +
    1;
  if (!id) return null;
  return <PhotoLoop key={id} id={id} move={move} />;
}
function PhotoLoop({ id, move }: { id: number; move: Move }) {
  const box = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [position, go] = useState(0),
    [large, zoom] = useState(false),
    [visible, see] = useState(false),
    [run, play] = useState(
      () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [photo, still] = useState(false),
    [slow, speed] = useState(false),
    [failed, fail] = useState(false),
    [loaded, load] = useState(false);
  const frame = sequence[position];
  const original = "./photos/move-" + id + ".webp";
  const sheet = "./loops/" + id + ".webp";
  useEffect(() => {
    const el = box.current!;
    const obs = new IntersectionObserver(
      ([e]) => see(e.intersectionRatio >= 0.42),
      { threshold: [0, 0.42] },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    if (!run || !loaded || failed || photo || (!large && !visible)) return;
    const delay =
      (frame === 3
        ? id === 10
          ? 2000
          : 640
        : frame === 0
          ? 680
          : position > 3
            ? 390
            : 330) * (slow ? 2 : 1);
    const handle = setTimeout(
      () => go((old) => (old + 1) % sequence.length),
      delay,
    );
    return () => clearTimeout(handle);
  }, [position, visible, large, run, slow, photo, loaded, failed, id, frame]);
  function image(full: boolean) {
    const showOriginal = failed || (photo && full);
    return (
      <div className="pose" data-frame={frame}>
        <img alt={move.name} src={original} loading="lazy" />
        {!showOriginal && (
          <img
            src={sheet}
            data-clip={id}
            className="sheet"
            alt=""
            loading={full ? "eager" : "lazy"}
            onLoad={() => load(true)}
            onError={() => fail(true)}
            style={{
              opacity: loaded ? 1 : 0,
              left: frame % 2 ? "-100%" : "0",
              top: frame > 1 ? "-100%" : "0",
            }}
          />
        )}
      </div>
    );
  }
  const toggle = (
    <button
      className="play"
      aria-label={(run ? "Pause " : "Play ") + move.name}
      onClick={() => play(!run)}
    >
      {run ? <Pause /> : <Play />}
    </button>
  );
  function step(n: number) {
    play(false);
    go((position + n + sequence.length) % sequence.length);
  }
  return (
    <>
      <div ref={box} className="clip">
        <button
          className="exercise-photo"
          aria-label={"Enlarge " + move.name}
          onClick={() => {
            still(false);
            zoom(true);
            dialog.current?.showModal();
          }}
        >
          {image(false)}
          <small>
            {failed
              ? "Original"
              : id === 10 && frame === 3
                ? "Hold · 2 s"
                : id === 13
                  ? "Bodyweight"
                  : id === 14
                    ? "Lying"
                    : "Technique"}
          </small>
          <Maximize2 />
        </button>
        {!failed && toggle}
      </div>
      <dialog
        ref={dialog}
        className="zoom"
        onClose={() => {
          zoom(false);
          still(false);
          speed(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {large && (
          <>
            <div className="line">
              <h3>{move.name}</h3>
              <span />
              <button
                aria-label="Close demo"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            <div className="stage">{image(true)}</div>
            {!failed && !photo && (
              <>
                <div className="phaseTrack">
                  {[0, 1, 2, 3].map((n) => (
                    <i className={n === frame ? "active" : ""} key={n} />
                  ))}
                </div>
                <div className="line controls">
                  <button aria-label="Previous pose" onClick={() => step(-1)}>
                    <ChevronLeft />
                  </button>
                  {toggle}
                  <button aria-label="Next pose" onClick={() => step(1)}>
                    <ChevronRight />
                  </button>
                  <button aria-pressed={slow} onClick={() => speed(!slow)}>
                    {slow ? "1×" : "½× Slow"}
                  </button>
                </div>
              </>
            )}
            <p>{cues[id - 1]}</p>
            {move.technique && <p>{move.technique}</p>}
            <div className="line">
              {!failed && (
                <button onClick={() => still(!photo)}>
                  {photo ? "Show motion" : "Original photo"}
                </button>
              )}
              {document.fullscreenEnabled && (
                <button
                  onClick={() => {
                    if (document.fullscreenElement)
                      void document.exitFullscreen();
                    else
                      void dialog.current
                        ?.querySelector(".stage")
                        ?.requestFullscreen()
                        .catch(() => {});
                  }}
                >
                  Full screen
                </button>
              )}
            </div>
            <small>AI illustration · Follow a familiar, pain-free range.</small>
          </>
        )}
      </dialog>
    </>
  );
}
