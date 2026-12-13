import React, { useRef, useState, useEffect } from "react";
import type { Model } from "vosk-browser";
let model: Promise<Model> | undefined;
async function init() {
  const { createModel } = await import("vosk-browser");
  if (!navigator.serviceWorker?.controller)
    throw Error("Reopen the installed app to enable offline voice.");
  return new Promise<Model>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Model timed out. Reopen and retry.")),
      90000,
    );
    createModel(new URL("./es42.tar.gz", location.href).href, -1)
      .then(resolve, reject)
      .finally(() => clearTimeout(timer));
  });
}
async function transcribe(blob: Blob) {
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    const engine = await model!;
    return await new Promise<string>((resolve, reject) => {
      const rec = new engine.KaldiRecognizer(audio.sampleRate);
      const timeout = setTimeout(() => {
        rec.remove();
        reject(Error("Voice timed out."));
      }, 20000);
      rec.setWords(true);
      rec.on("result", (msg) => {
        if (msg.event !== "result") return;
        clearTimeout(timeout);
        rec.remove();
        const { text, result } = msg.result;
        const words = result?.filter(
          (w) =>
            ![
              "hice",
              "ya",
              "completé",
              "complete",
              "ahora",
              "saqué",
              "repeticiones",
            ].includes(w.word),
        );
        if (
          /^(?:(?:ya |sea )?que|saqueo) [a-z]+$/.test(text) &&
          (result?.at(-1)?.conf ?? 0) >= 0.9
        ) {
          const check = new engine.KaldiRecognizer(
            audio.sampleRate,
            JSON.stringify([
              "saqué",
              "no",
              "[unk]",
              "seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte",
            ]),
          );
          const end = setTimeout(() => {
            check.remove();
            reject(Error("Please repeat."));
          }, 4000);
          check.on("result", (r) => {
            if (r.event !== "result") return;
            clearTimeout(end);
            check.remove();
            if (r.result.text === "saqué " + text.split(" ").at(-1))
              resolve(r.result.text);
            else reject(Error("Please repeat or type: " + text));
          });
          check.acceptWaveform(audio);
          check.retrieveFinalResult();
          return;
        }
        if (text.startsWith("y se ")) words?.splice(0, 2);
        if (!text || !words?.length || words.some((w) => w.conf < 0.8))
          reject(
            Error("Please repeat or type: " + (text || "no speech detected")),
          );
        else resolve(text.replace(/^y se /, "hice "));
      });
      rec.on("error", () => {
        clearTimeout(timeout);
        rec.remove();
        reject(Error("Speech unavailable."));
      });
      rec.acceptWaveformFloat(
        audio.getChannelData(0).slice(),
        audio.sampleRate,
      );
      rec.retrieveFinalResult();
    });
  } finally {
    await context.close();
  }
}
export function Voice({
  name,
  run,
  close,
}: {
  name: string;
  run: (text: string) => void;
  close: () => void;
}) {
  const [busy, set] = useState(""),
    [text, write] = useState(""),
    [error, warn] = useState("");
  const el = useRef<HTMLDialogElement>(null),
    alive = useRef(true),
    rec = useRef<MediaRecorder | null>(null);
  useEffect(() => {
    el.current?.showModal();
    return () => {
      alive.current = false;
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  const apply = (value: string) => {
    if (!alive.current) return;
    write(value);
    set("");
    try {
      run(value);
    } catch (e) {
      warn(String(e).replace(/^Error: /, ""));
    }
  };
  async function listen() {
    warn("");
    set("Loading Spanish…");
    let stream: MediaStream | undefined;
    try {
      model ??= init().catch((e) => {
        model = undefined;
        throw e;
      });
      await model;
      if (!alive.current) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true },
      });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = (rec.current = new MediaRecorder(stream));
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        stream?.getTracks().forEach((t) => t.stop());
        if (!alive.current) return;
        set("Reading…");
        try {
          apply(
            await transcribe(new Blob(chunks, { type: recorder.mimeType })),
          );
        } catch (e) {
          set("");
          warn(String(e));
        }
      };
      recorder.start();
      set("Listening");
      setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 12000);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      set("");
      warn(
        "Voice unavailable. Check connection, storage and mic access. " +
          String(e),
      );
    }
  }
  return (
    <dialog ref={el} onCancel={close}>
      <div className="line">
        <h3>{name}</h3>
        <span />
        <button onClick={close}>Cancel</button>
      </div>
      <p>
        Español · Processed on this device. First use downloads ~40 MB. Audio is
        discarded. Clear commands save automatically.
      </p>
      <small>
        {name === "Log by voice"
          ? "«En jalón hice doce, diez y nueve» · «Remo diez y en bíceps ocho»"
          : "«Hice diez con veinte kilos» · «Me quedaron dos» · «Perdón, fueron once»"}
      </small>
      <button
        className="lime wide"
        disabled={!!busy && busy !== "Listening"}
        onClick={() => (busy ? rec.current?.stop() : listen())}
      >
        {busy === "Listening" ? "Stop & log" : busy || "Speak"}
      </button>
      <p role="status">{error}</p>
      <input
        aria-label="Spanish command"
        placeholder="Hice diez con veinte kilos"
        disabled={!!busy}
        value={text}
        onChange={(e) => write(e.target.value)}
      />
      <button
        className="wide"
        disabled={!!busy || !text}
        onClick={() => apply(text)}
      >
        Log command
      </button>
    </dialog>
  );
}
