/** Links and labels used across the public pages. One place to change them. */
export const SITE = {
  name: "EvalProof",
  tagline: "Truth control for AI agents",
  description:
    "EvalProof checks every chatbot reply and action against a company's records and approved rules before it reaches a customer. Code decides, agents gather the evidence, and every decision is written to a tamper-evident receipt.",
  repoUrl: "https://github.com/Vemana-Northeastern/EvalProof_Truth_Control_Platform_for_AI_Agents",
  /** Set to the published video's URL (YouTube embed or an .mp4) when it exists; until then the page shows a placeholder. */
  demoVideoUrl: "/evalproof-demo.mp4" as string | null,
  /** The video's length, shown on the play button once the video exists, e.g. "4:30". */
  demoVideoLength: "5:58" as string | null,
} as const;

export const NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/#architecture", label: "Architecture" },
  { href: "/#evidence", label: "Evidence" },
  { href: "/tour", label: "Tour" },
  { href: "/guide", label: "Guide" },
  { href: "/#project", label: "Reviewers" },
  { href: "/changelog", label: "Changelog" },
] as const;
