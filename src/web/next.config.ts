import type { NextConfig } from "next";

// The workspace packages are consumed from their TypeScript source (the "source" export condition), and their
// imports use ".js" for ".ts" files, as Node's module resolution requires.
const config: NextConfig = {
  transpilePackages: [
    "@evalproof/agents",
    "@evalproof/demo-bot",
    "@evalproof/engine",
    "@evalproof/ledger",
    "@evalproof/shared",
  ],
  webpack: (cfg: {
    resolve: { conditionNames?: string[]; extensionAlias?: Record<string, string[]> };
  }) => {
    cfg.resolve.conditionNames = ["source", "import", "module", "require", "node", "default"];
    cfg.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
    return cfg;
  },
};

export default config;
