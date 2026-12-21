import Link from "next/link";

import { SITE } from "@/lib/site";

import { Logo } from "./Logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#how", label: "How it works" },
      { href: "/start", label: "Live demo" },
      { href: "/tour", label: "Guided tour" },
      { href: "/guide", label: "User and technical guide" },
      { href: "/verify", label: "Verify receipts" },
    ],
  },
  {
    title: "Evidence",
    links: [
      { href: "/#evidence", label: "Results" },
      { href: "/#limits", label: "What it can't know" },
      { href: "/changelog", label: "Changelog" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: SITE.repoUrl, label: "Source code" },
      { href: `${SITE.repoUrl}/blob/main/HONEST_RUN.md`, label: "Honest run" },
      { href: `${SITE.repoUrl}/tree/main/docs/decisions`, label: "Decision records" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-lilac-100 bg-white dark:border-ink-700 dark:bg-ink-950">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <Logo />
            <span className="text-lg">{SITE.name}</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm text-slate-600 dark:text-slate-400">
            {SITE.tagline}. A capstone project, open source under the MIT licence. The demo company
            and its customers are invented sample data.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h2 className="font-mono text-xs uppercase tracking-widest text-slate-500">
              {c.title}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="text-muted transition hover:text-lilac-700 dark:text-slate-300 dark:hover:text-lilac-300"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-200 py-5 text-center text-xs text-slate-500 dark:border-ink-800">
        © 2026 EvalProof · MIT licence · No real customer data is used anywhere on this site.
      </div>
    </footer>
  );
}
