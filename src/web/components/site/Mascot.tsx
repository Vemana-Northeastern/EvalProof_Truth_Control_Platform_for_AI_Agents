"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Pip, the site's guide: a small owl with a magnifying glass who checks things. Decorative and optional: it flies after the pointer,
 * blinks, dozes when the visitor is idle, and offers a tip when clicked. Hidden, it rests tucked in at a screen edge until
 * clicked. It never covers content on small screens and stays still for visitors who prefer reduced motion.
 */
const TIPS = [
  "Psst. Every chatbot reply here is checked against the records before anyone sees it.",
  "I don't decide anything. Plain code does; I only point at the evidence.",
  "Try the staff console: switch on a fault and watch it get caught.",
  "Results on this site are read from committed records, bad numbers included.",
  "On the verify page, edit a receipt and watch the chain break.",
];
const IDLE_MS = 20_000;
export const PIP_EVENT = "ep-pip-change";

/** Where the pointer last was, so a hidden Pip tucks in on that side of the screen. */
let lastPointerX: number | null = null;

/**
 * Brings Pip out, or sends it to rest: it flies to the screen edge on the side of the pointer and tucks in there,
 * peeking, until clicked. The choice is remembered on this device.
 */
export function setPip(on: boolean): void {
  try {
    localStorage.setItem("ep-pip", on ? "on" : "off");
    if (!on && lastPointerX !== null)
      localStorage.setItem("ep-pip-side", lastPointerX < window.innerWidth / 2 ? "left" : "right");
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
  // null until read from storage (so nothing flashes on load); true when Pip is resting at the screen edge.
  const [docked, setDocked] = useState<boolean | null>(null);
  const dockedRef = useRef(false);
  const [tip, setTip] = useState<number | null>(null);
  const [asleep, setAsleep] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tipOpen = useRef(false);
  const sparkRef = useRef<HTMLDivElement | null>(null);
  const [onLeft, setOnLeft] = useState(false);

  useEffect(() => {
    const read = () => {
      try {
        setDocked(localStorage.getItem("ep-pip") === "off");
      } catch {
        setDocked(false);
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

  // Flight. Pip flies freely after the mouse pointer: when the pointer is far away it flies over and settles a little
  // way from it, then hovers about on its own. When the pointer comes close it waits, so it can be clicked; when the
  // pointer is right on it, it perches still. With no mouse (touch, or before the first move) it rides along the
  // page margins with the scroll. While flying it leaves a trail of stars.
  useEffect(() => {
    if (docked === null) return;
    dockedRef.current = docked;
    const el = rootRef.current;
    const layer = sparkRef.current;
    if (el === null || layer === null) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pos = targetFor(window.scrollY, window.innerWidth, window.innerHeight);
    let anchor = pos;
    let mouse: { x: number; y: number } | null = null;
    let facingLeft = false;
    let leftSide = false;
    let frame = 0;
    let lastSpark = 0;
    const COLOURS = ["#e0894f", "#f6c189", "#e6b85c", "#a24c1d", "#ffd27a"];
    const STARS = ["✦", "✧", "⋆", "✦", "✶"];
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      lastPointerX = e.clientX;
    };
    const onLeave = () => {
      mouse = null;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);

    const spark = (x: number, y: number, vx: number, vy: number) => {
      if (layer.childElementCount > 140) return;
      const s = document.createElement("span");
      s.className = "pip-spark";
      s.textContent = STARS[Math.floor(Math.random() * STARS.length)] ?? "✦";
      s.style.left = `${x + (Math.random() - 0.5) * 22}px`;
      s.style.top = `${y + (Math.random() - 0.5) * 22}px`;
      s.style.fontSize = `${14 + Math.random() * 16}px`;
      s.style.color = COLOURS[Math.floor(Math.random() * COLOURS.length)] ?? "#e0894f";
      s.style.setProperty("--dx", `${-vx * 6 + (Math.random() - 0.5) * 30}px`);
      s.style.setProperty("--dy", `${-vy * 6 + 10 + Math.random() * 24}px`);
      s.addEventListener("animationend", () => s.remove(), { once: true });
      layer.appendChild(s);
    };

    const step = (now: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = pos.x + SIZE / 2;
      const cy = pos.y + SIZE / 2;
      let target: { x: number; y: number };
      let k = 0.06;
      if (dockedRef.current) {
        // Resting: tucked in at the screen edge on the side the pointer was, half peeking out.
        let side = "right";
        try {
          side = localStorage.getItem("ep-pip-side") ?? "right";
        } catch {
          /* default side */
        }
        target = { x: side === "left" ? -SIZE * 0.42 : vw - SIZE * 0.58, y: vh * 0.72 - SIZE / 2 };
        anchor = target;
        k = 0.08;
      } else if (mouse === null) {
        target = targetFor(window.scrollY, vw, vh);
        k = 0.05;
        anchor = target;
      } else {
        const dx = mouse.x - cx;
        const dy = mouse.y - cy;
        const dist = Math.hypot(dx, dy);
        const onPip = Math.abs(dx) < SIZE / 2 + 12 && Math.abs(dy) < SIZE / 2 + 12;
        if (onPip || tipOpen.current) {
          // Perched: hold still so it can be clicked (and its card read).
          target = pos;
          anchor = pos;
        } else if (dist > 200) {
          // Fly over and settle about 120 px from the pointer.
          const r = (dist - 120) / dist;
          anchor = {
            x: Math.min(Math.max(pos.x + dx * r, 8), vw - SIZE - 8),
            y: Math.min(Math.max(pos.y + dy * r, 70), vh - SIZE - 8),
          };
          target = anchor;
          k = 0.07;
        } else {
          // Close by: hover about on its own around where it settled.
          const t = now / 1000;
          target = { x: anchor.x + Math.sin(t * 0.9) * 22, y: anchor.y + Math.cos(t * 1.3) * 14 };
          k = 0.04;
        }
      }
      const vx = still ? 0 : (target.x - pos.x) * k;
      const vy = still ? 0 : (target.y - pos.y) * k;
      pos = still ? target : { x: pos.x + vx, y: pos.y + vy };
      const speed = Math.hypot(vx, vy);
      if (dockedRef.current && Math.abs(vx) < 0.5)
        facingLeft = pos.x > vw / 2; // face inward while resting
      else if (vx < -0.5) facingLeft = true;
      else if (vx > 0.5) facingLeft = false;
      const nowLeft = pos.x < vw / 2;
      if (nowLeft !== leftSide) {
        leftSide = nowLeft;
        setOnLeft(nowLeft);
      }
      const flying = speed > 1.2;
      // Only the owl travels: an open card closes as soon as Pip flies off.
      if (flying && tipOpen.current) {
        tipOpen.current = false;
        setTip(null);
      }
      // A trail of stars from behind Pip while it flies.
      if (!still && speed > 0.7 && now - lastSpark > 16) {
        // As many stars as the time passed allows, so the trail is just as full on slower screens.
        const slots = Math.min(5, Math.floor((now - lastSpark) / 16));
        lastSpark = now;
        const back = Math.max(speed, 0.001);
        const count = Math.min(7, slots * (speed > 4 ? 3 : speed > 2 ? 2 : 1));
        for (let i = 0; i < count; i += 1) {
          const d = 28 + (i % 4) * 14;
          spark(
            pos.x + SIZE / 2 - (vx / back) * d,
            pos.y + SIZE / 2 - (vy / back) * d * 0.8,
            vx,
            vy,
          );
        }
      }
      const tilt = Math.max(-16, Math.min(16, vx * 0.9));
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) rotate(${tilt}deg)`;
      el.style.setProperty("--pip-face", facingLeft ? "-1" : "1");
      el.classList.toggle("pip-flying", flying);
      el.classList.toggle("pip-docked", dockedRef.current);
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      layer.replaceChildren();
    };
  }, [docked]);

  // The working app (chat and staff console) is full of content; Pip stays on the public pages.
  tipOpen.current = tip !== null;
  if (docked === null || pathname.startsWith("/workspace")) return null;
  const dismiss = () => {
    setPip(false);
    setTip(null);
  };
  const next = () => setTip((t) => (t === null ? 0 : (t + 1) % TIPS.length));

  return (
    <>
      <div
        ref={sparkRef}
        className="pointer-events-none fixed inset-0 z-[39] hidden overflow-hidden lg:block"
        aria-hidden="true"
      />
      <div
        ref={rootRef}
        className="pointer-events-none fixed left-0 top-0 z-40 hidden will-change-transform lg:block"
        style={{ width: SIZE, height: SIZE }}
        aria-live="polite"
      >
        {tip !== null && !docked && (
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
          onClick={docked ? () => setPip(true) : next}
          aria-label={
            docked
              ? "Pip is resting at the edge of the screen: click to bring Pip back"
              : tip === null
                ? "Pip, the site guide: show a tip"
                : "Pip: next tip"
          }
          title={docked ? "Bring Pip back" : undefined}
          className={`pip pointer-events-auto relative h-full w-full cursor-pointer ${asleep || docked ? "pip-asleep" : ""}`}
        >
          <span className="pip-float block h-full w-full">
            <svg
              viewBox="0 0 120 120"
              style={{
                transform: "scaleX(var(--pip-face, 1))",
                transition: "transform 0.35s ease",
              }}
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
                <path
                  d="M44 64 C30 60 22 66 22 72"
                  stroke="#e0a066"
                  strokeWidth="1.6"
                  fill="none"
                />
              </g>
              <g className="pip-wing-r" style={{ transformOrigin: "76px 62px" }}>
                <path d="M76 62 C96 50 108 58 106 72 C104 84 88 84 74 72 Z" fill="#f6c189" />
                <path
                  d="M76 64 C90 60 98 66 98 72"
                  stroke="#e0a066"
                  strokeWidth="1.6"
                  fill="none"
                />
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
    </>
  );
}
