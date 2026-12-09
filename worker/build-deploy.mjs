// Builds the Cloudflare deploy bundle into worker/.deploy/ (gitignored).
// Injects the CoinGecko key from the ABYSS .env into the worker copy — the
// generated file is server-side only and is NEVER committed or served.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const env = {};
for (const line of fs.readFileSync("/home/hatch/workspace/abyss/.env", "utf8").split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const key = env.COINGECKO_API_KEY;
if (!key) { console.error("COINGECKO_API_KEY missing from abyss .env"); process.exit(1); }
const src = fs.readFileSync(path.join(DIR, "sniff-worker.js"), "utf8");
if (!src.includes("__CG_KEY__")) { console.error("placeholder not found in worker source"); process.exit(1); }
const out = src.replace("__CG_KEY__", key);
const dir = path.join(DIR, ".deploy");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "worker.js"), out);
fs.writeFileSync(path.join(dir, "wrangler.jsonc"), JSON.stringify({
  name: "sniff-proxy",
  main: "worker.js",
  compatibility_date: "2025-06-01",
}, null, 2));
console.log("deploy bundle written to worker/.deploy/ (worker.js with key injected, wrangler.jsonc)");
