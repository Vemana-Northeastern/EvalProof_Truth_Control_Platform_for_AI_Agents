import type { Metadata } from "next";

import { Eyebrow } from "@/components/home/ui";
import { SiteFooter } from "@/components/site/Footer";
import { SiteHeader } from "@/components/site/Header";
import changelog from "@/lib/changelog.json";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Changelog" };

interface Entry {
  hash: string;
  date: string;
  type: string;
  title: string;
}

const TAG: Record<string, { label: string; cls: string }> = {
  feat: { label: "NEW", cls: "bg-verified/15 text-verified-strong dark:text-verified" },
  fix: {
    label: "FIXED",
    cls: "bg-contradicted/15 text-contradicted-strong dark:text-contradicted",
  },
  perf: { label: "FASTER", cls: "bg-primary/15 text-primary-strong dark:text-primary" },
  refactor: { label: "IMPROVED", cls: "bg-primary/15 text-primary-strong dark:text-primary" },
  test: { label: "TESTED", cls: "bg-missing/15 text-missing-strong dark:text-missing" },
  docs: { label: "DOCS", cls: "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300" },
  build: {
    label: "BUILD",
    cls: "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300",
  },
  ci: { label: "CI", cls: "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300" },
  chore: {
    label: "CHORE",
    cls: "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300",
  },
};

export default function ChangelogPage() {
  const entries = changelog as Entry[];
  const byDate = new Map<string, Entry[]>();
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const counts = Object.entries(
    entries.reduce<Record<string, number>>(
      (acc, e) => ({ ...acc, [e.type]: (acc[e.type] ?? 0) + 1 }),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-4xl px-5 py-20">
        <Eyebrow>Changelog</Eyebrow>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          Every change, from the git history.
        </h1>
        <p className="mt-5 text-lg text-slate-600 dark:text-slate-300">
          Generated from the repository&apos;s commits ({entries.length} so far), newest first. Each
          links to its commit.
        </p>
        <div className="mt-8 flex flex-wrap gap-2">
          {counts.map(([type, n]) => (
            <span
              key={type}
              className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${TAG[type]?.cls ?? ""}`}
            >
              {TAG[type]?.label ?? type} · {n}
            </span>
          ))}
        </div>
        {[...byDate.entries()].map(([date, list]) => (
          <section key={date} className="mt-12 grid gap-6 md:grid-cols-[140px_1fr]">
            <div>
              <p className="sticky top-24 font-mono text-sm font-semibold">{date}</p>
            </div>
            <ol className="relative space-y-3 border-l border-slate-200 pl-6 dark:border-ink-700">
              {list.map((e) => (
                <li key={e.hash} className="relative">
                  <span
                    className="absolute -left-[29px] top-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-primary dark:border-ink-900"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${TAG[e.type]?.cls ?? ""}`}
                    >
                      {TAG[e.type]?.label ?? e.type}
                    </span>
                    <span className="text-sm">{e.title}</span>
                    <a
                      href={`${SITE.repoUrl}/commit/${e.hash}`}
                      className="font-mono text-xs text-slate-500 hover:text-primary"
                    >
                      {e.hash}
                    </a>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
