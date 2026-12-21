"use client";

import { useEffect, useState } from "react";

import { PIP_EVENT, setPip } from "./Mascot";

/** A header button that shows or hides Pip, the site guide, on every page. */
export function PipToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const read = () => {
      try {
        setOn(localStorage.getItem("ep-pip") !== "off");
      } catch {
        setOn(true);
      }
    };
    read();
    window.addEventListener(PIP_EVENT, read);
    return () => window.removeEventListener(PIP_EVENT, read);
  }, []);
  return (
    <button
      type="button"
      onClick={() => setPip(!on)}
      aria-pressed={on}
      aria-label={on ? "Hide Pip, the site guide" : "Show Pip, the site guide"}
      title={on ? "Hide Pip" : "Show Pip"}
      className={`hidden h-9 w-9 place-items-center rounded-full border transition lg:grid ${on ? "border-lilac-300 bg-lilac-50 text-lilac-700 dark:border-lilac-500/50 dark:bg-lilac-500/10 dark:text-lilac-300" : "border-lilac-200 bg-white text-muted hover:text-lilac-700 dark:border-ink-600 dark:bg-transparent dark:text-slate-400"}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[18px] w-[18px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M7 6L6 3l3.5 2.2M17 6l1-3-3.5 2.2" />
        <ellipse cx="12" cy="13" rx="7" ry="8" />
        <circle cx="9.3" cy="11.5" r="2" />
        <circle cx="14.7" cy="11.5" r="2" />
        <path d="M11 15l1 1.4 1-1.4" />
        {!on && <path d="M3 21L21 3" />}
      </svg>
    </button>
  );
}
