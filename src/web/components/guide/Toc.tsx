"use client";

import { useEffect, useState } from "react";

/** Sticky table of contents that highlights the section being read. */
export function Toc({
  groups,
}: {
  groups: { title: string; items: { id: string; label: string }[] }[];
}) {
  const [active, setActive] = useState<string>("");
  useEffect(() => {
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).map((e) => e.target.id);
        if (seen[0]) setActive(seen[0]);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [groups]);
  return (
    <nav
      aria-label="Guide contents"
      className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-auto rounded-3xl bg-white/80 p-5 text-sm shadow-soft ring-1 ring-lilac-100 dark:bg-ink-800 dark:ring-ink-700"
    >
      {groups.map((g) => (
        <div key={g.title} className="mb-5 last:mb-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-lilac-700 dark:text-lilac-300">
            {g.title}
          </p>
          <ul className="mt-2 space-y-1">
            {g.items.map((i) => (
              <li key={i.id}>
                <a
                  href={`#${i.id}`}
                  className={`block rounded-lg px-2.5 py-1.5 transition ${active === i.id ? "bg-lilac-100 font-semibold text-ink dark:bg-lilac-500/20 dark:text-white" : "text-muted hover:bg-lilac-50 hover:text-ink dark:text-slate-400 dark:hover:bg-ink-700"}`}
                >
                  {i.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
