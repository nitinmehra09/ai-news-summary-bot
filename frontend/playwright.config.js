import { defineConfig } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python =
  process.env.DISPATCH_PYTHON ||
  path.join(
    root,
    ".venv",
    process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
  );

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8843",
    channel: process.env.DISPATCH_BROWSER || undefined,
  },
  webServer: {
    command: '"' + python + '" -B tests/serve_fixture.py',
    url: "http://127.0.0.1:8843/api/editions",
    timeout: 45000,
    reuseExistingServer: false,
  },
});
