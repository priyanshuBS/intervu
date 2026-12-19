"use client";

import { useSyncExternalStore } from "react";

const CHANGED = "stored-choice";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** An on/off choice that this browser remembers. It is on until the user turns it off. */
export function useStoredChoice(name: string) {
  const isOn = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(name) !== "off",
    () => true,
  );
  const setOn = (on: boolean) => {
    localStorage.setItem(name, on ? "on" : "off");
    window.dispatchEvent(new Event(CHANGED));
  };
  return [isOn, setOn] as const;
}
