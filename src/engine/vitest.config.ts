import { defineConfig } from "vitest/config";

// Resolve workspace packages from their TypeScript source (the "source" export condition),
// so tests never depend on a stale build.
export default defineConfig({
  resolve: { conditions: ["source"] },
  ssr: { resolve: { conditions: ["source"] } },
});
