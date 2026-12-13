import { useState, useEffect, useRef } from "react";

export const build =
  document.querySelector<HTMLMetaElement>('meta[name="training-build"]')
    ?.content || "";
type Status =
  | "idle"
  | "checking"
  | "current"
  | "downloading"
  | "ready"
  | "failed"
  | "offline";
export function useUpdates() {
  const [status, set] = useState<Status>("idle");
  const [cached, mark] = useState(false);
  const check = useRef<() => void>(() => {});
  useEffect(() => {
    if (!navigator.serviceWorker) {
      set("failed");
      return;
    }
    const manager = navigator.serviceWorker;
    let alive = true,
      busy = false,
      last = 0,
      ready = false,
      reg: ServiceWorkerRegistration | undefined;
    const seen = new WeakSet<ServiceWorker>();
    const report = (s: Status) => {
      if (alive && !ready) set(s);
    };
    const compare = async () => {
      const worker = manager.controller;
      if (!worker) return;
      const result = await new Promise<string>((resolve) => {
        const channel = new MessageChannel();
        const end = (v: string) => {
          channel.port1.close();
          resolve(v);
        };
        const timer = setTimeout(() => end(""), 3000);
        channel.port1.onmessage = (e) => {
          clearTimeout(timer);
          end(e.data);
        };
        try {
          worker.postMessage("TRAINING_BUILD", [channel.port2]);
        } catch {
          clearTimeout(timer);
          end("");
        }
      });
      if (!alive || worker !== manager.controller) return;
      if (!result) {
        if (!reg?.installing) report("failed");
        return;
      }
      mark(true);
      if (navigator.onLine && result === build)
        worker.postMessage("TRAINING_MEDIA");
      if (result !== build) {
        ready = true;
        set("ready");
      } else if (!reg?.installing && !reg?.waiting)
        report(navigator.onLine ? "current" : "offline");
    };
    function track() {
      const worker = reg?.installing || reg?.waiting;
      if (!worker || seen.has(worker)) return;
      seen.add(worker);
      report("downloading");
      worker.addEventListener("statechange", () => {
        if (worker.state === "redundant")
          report(navigator.onLine ? "failed" : "offline");
        if (worker.state === "activated") void compare();
      });
    }
    const run = async (force = false) => {
      if (!alive || ready || busy || (!force && Date.now() - last < 60000))
        return;
      if (!navigator.onLine) {
        report("offline");
        return;
      }
      busy = true;
      last = Date.now();
      report("checking");
      try {
        if (!reg) {
          reg = await manager.register("./sw.js", { updateViaCache: "none" });
          if (!alive) return;
          reg.addEventListener("updatefound", track);
        }
        if (!reg.installing && !reg.waiting) await reg.update();
        track();
        if (!reg.installing && !reg.waiting) await compare();
      } catch {
        report(navigator.onLine ? "failed" : "offline");
      } finally {
        busy = false;
      }
    };
    check.current = () => {
      void run(true);
    };
    const focus = () => {
      if (!document.hidden) void run();
    };
    const reconnect = () => {
      void run(true);
    };
    manager.addEventListener("controllerchange", compare);
    document.addEventListener("visibilitychange", focus);
    window.addEventListener("online", reconnect);
    const poll = setInterval(focus, 15 * 60 * 1000);
    void compare();
    void run();
    return () => {
      alive = false;
      clearInterval(poll);
      manager.removeEventListener("controllerchange", compare);
      document.removeEventListener("visibilitychange", focus);
      window.removeEventListener("online", reconnect);
      reg?.removeEventListener("updatefound", track);
    };
  }, []);
  return {
    status,
    cached,
    check: () => check.current(),
    text: {
      idle: "Checking version…",
      checking: "Checking for updates…",
      current: "Up to date",
      downloading: "Downloading update…",
      ready: "Update ready",
      failed: "Could not verify the update. Try again online.",
      offline: "Offline · Check again when connected",
    }[status],
  };
}
