import { StartForm } from "@/components/StartForm";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-sm font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
        EvalProof · open source (MIT)
      </p>
      <h1 className="mt-3 text-4xl font-semibold leading-tight">
        Nothing a chatbot says reaches a customer until it is checked against the records.
      </h1>
      <p className="mt-5 text-lg text-slate-600 dark:text-slate-300">
        EvalProof sits between a company&apos;s chatbot and its customers. A team of agents splits
        every reply into claims and finds the evidence in the company&apos;s records and approved
        policy; deterministic code decides whether each claim holds. The reply is sent with a
        &quot;checked&quot; badge, sent back to the chatbot with a correction, or held for a person.
        Actions such as refunds run only after the customer confirms the exact details, and every
        decision is written to a tamper-evident receipt.
      </p>
      <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        <li className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <strong>Customer view.</strong> Chat with the sample company&apos;s chatbot and see what
          is checked.
        </li>
        <li className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <strong>Staff view.</strong> Tickets, findings with evidence, traces of every step, and
          fault switches.
        </li>
        <li className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <strong>Receipts.</strong> Verify the hash chain of decisions in your own browser.
        </li>
      </ul>
      <StartForm />
      <p className="mt-8 text-xs text-slate-500">
        The company (Northwind Outfitters), its orders and its customers are invented sample data.
        Conversations are simulated and kept only in memory for this session.
      </p>
    </main>
  );
}
