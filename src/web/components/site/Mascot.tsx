"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Pip, the site's guide: a small owl with a magnifying glass who checks things. Decorative and optional: it floats in
 * the corner, blinks, dozes when the visitor is idle, and offers a tip on hover or click. It never covers content on
 * small screens, can be dismissed for the session, and stays still for visitors who prefer reduced motion.
 */
const TIPS = [
  "Psst. Every chatbot reply here is checked against the records before anyone sees it.",
  "I don't decide anything. Plain code does; I only point at the evidence.",
  "Try the staff console: switch on a fault and watch it get caught.",
  "Results on this site are read from committed records, bad numbers included.",
  "On the verify page, edit a receipt and watch the chain break.",
];
const IDLE_MS = 20_000;
/** Pip stops and perches when the pointer comes this close, so it can be clicked. */
const PERCH_PX = 150;
export const PIP_EVENT = "ep-pip-change";

/** Shows or hides Pip everywhere on the site; the choice is remembered on this device. */
export function setPip(on: boolean): void {
  try {
    localStorage.setItem("ep-pip", on ? "on" : "off");
  } catch {
    /* storage may be blocked; the change still applies to this page */
  }
  window.dispatchEvent(new Event(PIP_EVENT));
}
const SIZE = 112;

/** Where Pip should be for a scroll position: resting at the right or left margin, gliding across between them. */
function targetFor(scrollY: number, vw: number, vh: number): { x: number; y: number } {
  const right = vw - SIZE - 16;
  const left = 16;
  const phase = (scrollY / (vh * 1.2)) % 2; // one crossing every ~1.2 screens of scrolling
  const ease = (u: number) => u * u * (3 - 2 * u);
  let side: number; // 1 = right margin, 0 = left margin
  if (phase < 0.65) side = 1;
  else if (phase < 1) side = 1 - ease((phase - 0.65) / 0.35);
  else if (phase < 1.65) side = 0;
  else side = ease((phase - 1.65) / 0.35);
  const bob = Math.sin((scrollY / vh) * Math.PI) * 0.08; // a gentle rise and dip while travelling
  return { x: left + (right - left) * side, y: vh * (0.62 + bob) - SIZE / 2 };
}

export function Mascot() {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(true);
  const [tip, setTip] = useState<number | null>(null);
  const [asleep, setAsleep] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tipOpen = useRef(false);
  const [onLeft, setOnLeft] = useState(false);

  useEffect(() => {
    const read = () => {
      try {
        setHidden(localStorage.getItem("ep-pip") === "off");
      } catch {
        setHidden(false);
      }
    };
    read();
    window.addEventListener(PIP_EVENT, read);
    const wake = () => {
      setAsleep(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setAsleep(true), IDLE_MS);
    };
    wake();
    const events = ["pointermove", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      window.clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, wake));
      window.removeEventListener(PIP_EVENT, read);
    };
  }, []);

  // Flight: Pip chases the mouse pointer around the page, trailing just behind and beside it, and flies back to its
  // resting place on the margin (which moves with the scroll) a few seconds after the pointer stops. It faces the
  // way it flies and flaps harder while moving. While chasing it ignores clicks, so it never blocks the page.
  useEffect(() => {
    if (hidden) return;
    const el = rootRef.current;
    if (el === null) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pos = targetFor(window.scrollY, window.innerWidth, window.innerHeight);
    let mouse: { x: number; y: number } | null = null;
    let lastMove = 0;
    let facingLeft = false;
    let leftSide = false;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      lastMove = performance.now();
    };
    const onLeave = () => {
      lastMove = 0;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    const step = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // When the pointer reaches for Pip (or its tip bubble is open and hovered), Pip perches and holds still.
      const near =
        mouse !== null &&
        Math.hypot(mouse.x - (pos.x + SIZE / 2), mouse.y - (pos.y + SIZE / 2)) < PERCH_PX;
      const overBubble = el.matches(":hover");
      if (near || overBubble) {
        el.classList.remove("pip-chasing", "pip-flying");
        el.classList.add("pip-perched");
        frame = window.requestAnimationFrame(step);
        return;
      }
      el.classList.remove("pip-perched");
      const chasing = !still && mouse !== null && performance.now() - lastMove < 2500;
      let target = targetFor(window.scrollY, vw, vh);
      if (chasing && mouse !== null) {
        // Sit beside the pointer on the side with more room, slightly below it.
        const side = mouse.x > vw - SIZE - 80 ? -SIZE - 36 : 36;
        target = {
          x: Math.min(Math.max(mouse.x + side, 8), vw - SIZE - 8),
          y: Math.min(Math.max(mouse.y - SIZE / 3, 70), vh - SIZE - 8),
        };
      }
      const k = chasing ? 0.07 : 0.05;
      const vx = still ? 0 : (target.x - pos.x) * k;
      pos = still ? target : { x: pos.x + vx, y: pos.y + (target.y - pos.y) * k };
      if (vx < -0.6) facingLeft = true;
      else if (vx > 0.6) facingLeft = false;
      const nowLeft = pos.x < vw / 2;
      if (nowLeft !== leftSide) {
        leftSide = nowLeft;
        setOnLeft(nowLeft);
      }
      // Only the owl travels: an open tip card closes as soon as Pip starts to fly.
      if (Math.abs(vx) > 0.6 && tipOpen.current) {
        tipOpen.current = false;
        setTip(null);
      }
      const tilt = Math.max(-16, Math.min(16, vx * 0.9));
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${tilt}deg)`;
      el.style.setProperty("--pip-face", facingLeft ? "-1" : "1");
      el.classList.toggle("pip-flying", Math.abs(vx) > 0.6);
      el.classList.toggle("pip-chasing", chasing);
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [hidden]);

  // The working app (chat and staff console) is full of content; Pip stays on the public pages.
  tipOpen.current = tip !== null;
  if (hidden || pathname.startsWith("/workspace")) return null;
  const dismiss = () => {
    setPip(false);
    setTip(null);
  };
  const next = () => setTip((t) => (t === null ? 0 : (t + 1) % TIPS.length));

  return (
    <div
      ref={rootRef}
      className="pointer-events-none fixed left-0 top-0 z-40 hidden will-change-transform lg:block"
      style={{ width: SIZE, height: SIZE }}
      aria-live="polite"
    >
      {tip !== null && (
        <div
          className={`pointer-events-auto absolute bottom-full mb-1 w-60 ${onLeft ? "left-2" : "right-2"}`}
        >
          <div className="relative animate-pop animate-pop rounded-2xl bg-white p-3.5 text-sm text-ink shadow-lift ring-1 ring-lilac-200 dark:bg-ink-800 dark:text-slate-100 dark:ring-ink-600">
            <p>{TIPS[tip]}</p>
            <div className="mt-2 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={next}
                className="font-semibold text-lilac-500 hover:text-lilac-700 dark:text-lilac-300"
              >
                Another tip →
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="text-muted hover:text-ink dark:text-slate-400"
              >
                Hide Pip
              </button>
            </div>
            <span
              className={`absolute -bottom-1.5 h-3 w-3 rotate-45 bg-white ring-1 ring-lilac-200 [clip-path:polygon(100%_0,100%_100%,0_100%)] dark:bg-ink-800 dark:ring-ink-600 ${onLeft ? "left-10" : "right-10"}`}
              aria-hidden="true"
            />
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={next}
        onMouseEnter={() => setTip((t) => t ?? 0)}
        aria-label={tip === null ? "Pip, the site guide: show a tip" : "Pip: next tip"}
        className={`pip pointer-events-auto relative h-full w-full cursor-pointer ${asleep ? "pip-asleep" : ""}`}
      >
        <span className="pip-float block h-full w-full">
          <svg
            viewBox="0 0 120 120"
            style={{ transform: "scaleX(var(--pip-face, 1))", transition: "transform 0.35s ease" }}
            className="h-full w-full drop-shadow-[0_10px_14px_rgba(32,29,25,0.18)]"
            aria-hidden="true"
          >
            {/* sparkle trail from the glass */}
            <g className="pip-sparkles" fill="#e0894f">
              <path d="M100 30l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" />
              <path d="M110 44l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" />
              <path d="M104 56l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" />
            </g>
            {/* wings (leaf-shaped) */}
            <g className="pip-wing-l" style={{ transformOrigin: "44px 62px" }}>
              <path d="M44 62 C24 50 12 58 14 72 C16 84 32 84 46 72 Z" fill="#f6c189" />
              <path d="M44 64 C30 60 22 66 22 72" stroke="#e0a066" strokeWidth="1.6" fill="none" />
            </g>
            <g className="pip-wing-r" style={{ transformOrigin: "76px 62px" }}>
              <path d="M76 62 C96 50 108 58 106 72 C104 84 88 84 74 72 Z" fill="#f6c189" />
              <path d="M76 64 C90 60 98 66 98 72" stroke="#e0a066" strokeWidth="1.6" fill="none" />
            </g>
            {/* body */}
            <ellipse cx="60" cy="68" rx="24" ry="27" fill="#c2622b" />
            <ellipse cx="60" cy="76" rx="15" ry="16" fill="#fae6cf" />
            <path
              d="M54 72 q6 4 12 0 M53 80 q7 4 14 0 M55 88 q5 3 10 0"
              stroke="#efc9a3"
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
            />
            {/* ear tufts */}
            <path d="M42 46 L40 34 L50 43 Z" fill="#a24c1d" />
            <path d="M78 46 L80 34 L70 43 Z" fill="#a24c1d" />
            {/* eyes */}
            <g className="pip-eyes" style={{ transformOrigin: "60px 58px" }}>
              <circle cx="51" cy="57" r="8.5" fill="#fffcf6" />
              <circle cx="69" cy="57" r="8.5" fill="#fffcf6" />
              <circle cx="52" cy="58" r="4.6" fill="#201d19" />
              <circle cx="68" cy="58" r="4.6" fill="#201d19" />
              <circle cx="53.6" cy="56.4" r="1.6" fill="#fffcf6" />
              <circle cx="69.6" cy="56.4" r="1.6" fill="#fffcf6" />
            </g>
            <g
              className="pip-closed"
              stroke="#201d19"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            >
              <path d="M45 58 q6 4 12 0" />
              <path d="M63 58 q6 4 12 0" />
            </g>
            {/* beak and cheeks */}
            <path d="M57 64 L63 64 L60 69 Z" fill="#e8a23c" />
            <circle cx="45" cy="66" r="3" fill="#e98f7b" opacity="0.55" />
            <circle cx="75" cy="66" r="3" fill="#e98f7b" opacity="0.55" />
            {/* feet */}
            <path
              d="M53 94 v4 M50 98 h6 M67 94 v4 M64 98 h6"
              stroke="#a24c1d"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* magnifying glass wand */}
            <g className="pip-wand" style={{ transformOrigin: "80px 80px" }}>
              <path d="M80 82 L92 50" stroke="#7e3a14" strokeWidth="3.4" strokeLinecap="round" />
              <circle
                cx="95"
                cy="42"
                r="9"
                fill="#dbe6f0"
                fillOpacity="0.75"
                stroke="#2c5883"
                strokeWidth="3"
              />
              <path
                d="M90.5 39 q3 -4 7 -2"
                stroke="#fffcf6"
                strokeWidth="1.8"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </span>
        <span
          className="pip-zzz pointer-events-none absolute -top-1 left-2 font-mono text-sm font-bold text-lilac-500"
          aria-hidden="true"
        >
          z<span className="text-xs">z</span>
          <span className="text-[10px]">z</span>
        </span>
        <span
          className="pip-shadow pointer-events-none absolute bottom-0 left-1/2 h-2 w-12 -translate-x-1/2 rounded-full bg-ink/15 blur-[2px]"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
