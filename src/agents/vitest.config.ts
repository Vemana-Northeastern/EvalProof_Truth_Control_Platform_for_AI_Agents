import { defineConfig } from "vitest/config";

// Resolve workspace packages from their TypeScript source (the "source" export condition),
// so tests never depend on a stale build. Tests that call a real model (*.live.test.ts) run only when
// EVALPROOF_LIVE=1 is set, so the normal and clean-machine runs never need a model.
export default defineConfig({
  resolve: { conditions: ["source"] },
  ssr: { resolve: { conditions: ["source"] } },
  test: {
    include:
      process.env.EVALPROOF_LIVE === "1" ? ["tests/**/*.live.test.ts"] : ["tests/**/*.test.ts"],
    exclude:
      process.env.EVALPROOF_LIVE === "1" ? [] : ["tests/**/*.live.test.ts", "**/node_modules/**"],
    testTimeout: process.env.EVALPROOF_LIVE === "1" ? 300_000 : 5_000,
  },
});
