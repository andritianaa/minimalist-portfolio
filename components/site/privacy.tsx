"use client";

import { useSyncExternalStore } from "react";

import type { Labels } from "@/lib/labels";
import { measured, setMeasured } from "@/lib/track";

const EVENT = "stats-choice";
const subscribe = (update: () => void) => {
  window.addEventListener(EVENT, update);
  return () => window.removeEventListener(EVENT, update);
};

export function Privacy({ t }: { t: Labels }) {
  const on = useSyncExternalStore(subscribe, measured, () => true);
  function choose() {
    setMeasured(!on);
    window.dispatchEvent(new Event(EVENT));
  }
  return (
    <p className="foot-note">
      {on ? t.statsOn : t.statsOff}{" "}
      <button type="button" onClick={choose}>{on ? t.statsRefuse : t.statsAccept}</button>
    </p>
  );
}
