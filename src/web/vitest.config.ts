import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // "@/" is the app's import root (tsconfig paths), so tests can import route handlers as the app does.
  resolve: { conditions: ["source"], alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  ssr: { resolve: { conditions: ["source"] } },
  test: { include: ["tests/**/*.test.ts"] },
});
