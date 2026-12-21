"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

export function StartForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: name }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      setError(body.error ?? "Could not start a session.");
      return;
    }
    router.push("/workspace?role=customer");
  }

  return (
    <form
      onSubmit={start}
      className="mt-8 rounded-xl border border-indigo-200 bg-white p-5 dark:border-indigo-900 dark:bg-slate-900"
    >
      <label htmlFor="name" className="block text-sm font-medium">
        Try it now with a display name
      </label>
      <p className="mt-1 text-xs text-slate-500">
        Don&apos;t use your real name or anything personal. No email or password is needed.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="e.g. Blue Heron"
          className="flex-1 rounded-md border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {busy ? "Starting…" : "Start with Northwind Outfitters"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
