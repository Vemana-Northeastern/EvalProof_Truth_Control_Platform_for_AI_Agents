"use client";

import { useEffect, useRef, useState } from "react";

export interface TerminalLine {
  kind: "cmd" | "out" | "ok" | "warn" | "dim";
  text: string;
}

/** Types out real commands from the repository and the output they gave, once the terminal scrolls into view. */
export function Terminal({ title, lines }: { title: string; lines: TerminalLine[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(0);
  const [typed, setTyped] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(lines.length);
      return;
    }
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) {
        setStarted(true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [lines.length]);

  useEffect(() => {
    if (!started || shown >= lines.length) return;
    const line = lines[shown];
    if (line === undefined) return;
    if (line.kind === "cmd" && typed < line.text.length) {
      const id = window.setTimeout(() => setTyped((t) => t + 1), 28);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(
      () => {
        setShown((s) => s + 1);
        setTyped(0);
      },
      line.kind === "cmd" ? 380 : 110,
    );
    return () => window.clearTimeout(id);
  }, [started, shown, typed, lines]);

  const colour: Record<TerminalLine["kind"], string> = {
    cmd: "text-white",
    out: "text-slate-300",
    ok: "text-verified",
    warn: "text-missing",
    dim: "text-slate-500",
  };

  return (
    <div
      ref={ref}
      className="overflow-hidden rounded-2xl border border-white/10 bg-ink-950 shadow-2xl shadow-black/40"
    >
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="ml-3 font-mono text-xs text-slate-400">{title}</span>
      </div>
      <pre
        className="h-[360px] overflow-auto p-5 font-mono text-[12.5px] leading-6"
        aria-label={lines.map((l) => l.text).join("\n")}
      >
        {lines.slice(0, shown).map((l, i) => (
          <div key={i} className={colour[l.kind]}>
            {l.kind === "cmd" ? <span className="text-primary">$ </span> : null}
            {l.text}
          </div>
        ))}
        {shown < lines.length && lines[shown]?.kind === "cmd" && (
          <div className="text-white">
            <span className="text-primary">$ </span>
            {lines[shown]?.text.slice(0, typed)}
            <span className="ml-0.5 inline-block h-4 w-2 animate-caret bg-primary align-middle" />
          </div>
        )}
      </pre>
    </div>
  );
}
