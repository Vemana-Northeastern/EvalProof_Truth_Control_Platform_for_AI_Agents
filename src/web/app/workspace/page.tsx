import { Suspense } from "react";

import { Workspace } from "@/components/Workspace";

export default function WorkspacePage() {
  return (
    <Suspense fallback={<p className="p-6">Loading…</p>}>
      <Workspace />
    </Suspense>
  );
}
