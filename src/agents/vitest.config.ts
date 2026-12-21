import { defineConfig } from "vitest/config";

// Resolve workspace packages from their TypeScript source (the "source" export condition),
// so tests never depend on a stale build. Tests that call a real model (*.live.test.ts) run only when
// EVALPROOF_LIVE=1 is set, and the validation benchmark (*.bench.ts) only when EVALPROOF_BENCH=1, so the
// normal and clean-machine runs never need a model.
const live = process.env.EVALPROOF_LIVE === "1";
const bench = process.env.EVALPROOF_BENCH === "1";

export default defineConfig({
  resolve: { conditions: ["source"] },
  ssr: { resolve: { conditions: ["source"] } },
  test: {
    include: bench
      ? ["tests/**/*.bench.ts"]
      : live
        ? ["tests/**/*.live.test.ts"]
        : ["tests/**/*.test.ts"],
    exclude:
      live || bench ? ["**/node_modules/**"] : ["tests/**/*.live.test.ts", "**/node_modules/**"],
    testTimeout: live || bench ? 300_000 : 5_000,
  },
});
