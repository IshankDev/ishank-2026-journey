#!/usr/bin/env node
import { existsSync, renameSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const apiDir = join(root, "src/app/api");
const apiBackup = join(root, ".api-backup");
const askOrigin = process.env.NEXT_PUBLIC_ASK_ORIGIN || "";

function restoreApi() {
  if (existsSync(apiBackup) && !existsSync(apiDir)) {
    renameSync(apiBackup, apiDir);
  }
}

if (!askOrigin) {
  console.error("Set NEXT_PUBLIC_ASK_ORIGIN to the Netlify Ask API origin before the Pages build.");
  process.exit(1);
}

if (existsSync(apiBackup)) {
  rmSync(apiBackup, { recursive: true, force: true });
}

try {
  if (existsSync(apiDir)) {
    renameSync(apiDir, apiBackup);
  }

  const result = spawnSync("npx", ["next", "build"], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      PAGES_STATIC: "1",
      NEXT_PUBLIC_BASE_PATH: "/2026",
      NEXT_PUBLIC_ASK_ORIGIN: askOrigin,
      NEXT_PUBLIC_SITE_URL: "https://ishankdev.in/2026",
    },
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  const outDir = join(root, "out");
  if (!existsSync(join(outDir, "index.html"))) {
    console.error("Pages build did not write out/index.html");
    process.exit(1);
  }

  console.log("Pages export ready in out/");
} finally {
  restoreApi();
}
