"use client";

import { useEffect, useState } from "react";

/** Shows a notice when this site's live chat is paused (a host setting); shows nothing otherwise. */
export function LiveChatNotice({ className = "" }: { className?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    void fetch("/api/status", { cache: "no-store" })
      .then((r) =>
        r.ok ? (r.json() as Promise<{ liveChatPaused: boolean; message: string | null }>) : null,
      )
      .then((s) => setMessage(s?.liveChatPaused ? s.message : null))
      .catch(() => setMessage(null));
  }, []);
  if (message === null) return null;
  return (
    <div
      role="status"
      className={`rounded-2xl bg-butter-50 px-5 py-4 text-sm text-butter-700 ring-1 ring-butter-300 dark:bg-butter-600/10 dark:text-butter-300 ${className}`}
    >
      <b>Live chat paused.</b>{" "}
      {message.replace(
        /^The live chat is paused on this site, so no model is called\. /,
        "No model is called. ",
      )}
    </div>
  );
}
