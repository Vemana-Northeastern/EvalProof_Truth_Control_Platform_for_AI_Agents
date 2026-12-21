import Link from "next/link";

import { NAV, SITE } from "@/lib/site";

import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";
import { PipToggle } from "./PipToggle";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <>
      <div className="relative z-30 bg-lilac-500 px-4 py-2 text-center text-xs text-white sm:text-sm dark:bg-lilac-700">
        <span className="font-semibold">Open source (MIT).</span> Every result on this site is read
        from a committed record; illustrations are labelled.{" "}
        <Link
          href="/#evidence"
          className="font-semibold underline decoration-white/50 underline-offset-2 hover:decoration-white"
        >
          See the evidence →
        </Link>
      </div>
      <header className="sticky top-0 z-30 border-b border-lilac-100/80 bg-canvas/75 backdrop-blur-xl dark:border-ink-700/70 dark:bg-ink-900/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <Logo />
            <span className="text-lg">{SITE.name}</span>
          </Link>
          <nav aria-label="Main" className="hidden flex-1 items-center gap-0.5 xl:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="whitespace-nowrap rounded-full px-3 py-2 text-sm text-muted transition hover:bg-lilac-100 hover:text-ink dark:text-slate-300 dark:hover:bg-ink-800 dark:hover:text-white"
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a
              href={SITE.repoUrl}
              className="hidden rounded-full border border-lilac-200 bg-white px-4 py-2 text-sm text-ink transition hover:border-lilac-500 sm:inline-flex dark:border-ink-600 dark:bg-transparent dark:text-slate-200"
            >
              GitHub
            </a>
            <PipToggle />
            <ThemeToggle />
            <Link
              href="/#try"
              className="whitespace-nowrap rounded-lg bg-primary-strong px-3 py-2 text-sm font-semibold text-white sm:px-4 shadow-lg shadow-primary-strong/30 transition hover:bg-primary hover:text-ink-900"
            >
              <span className="sm:hidden">Try it</span>
              <span className="hidden sm:inline">Try the live demo</span>
            </Link>
            <MobileNav />
          </div>
        </div>
      </header>
    </>
  );
}
