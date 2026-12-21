import type { Metadata } from "next";
import { Suspense } from "react";

import { Workspace } from "@/components/Workspace";

export const metadata: Metadata = { title: "Workspace" };

export default function WorkspacePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading your session…</p>}>
      <Workspace />
    </Suspense>
  );
}
