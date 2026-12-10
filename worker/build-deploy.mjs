// Builds the Cloudflare deploy bundle into worker/.deploy/ (gitignored).
// Injects the CoinGecko key from the ABYSS .env into the worker copy — the
// generated file is server-side only and is NEVER committed or served.
//
// Push alerts (KV + cron) need the KV namespace id for PUSH_REGISTRATIONS.
// It is resolved, in order, from:
//   1. env SNIFF_PUSH_KV_ID
//   2. worker/kv-namespace-id.txt (one line, gitignored — written by the
//      operator after `wrangler kv namespace create PUSH_REGISTRATIONS`)
// If neither exists, the bundle is still emitted WITHOUT the kv_namespaces
// binding (so the existing endpoints keep deploying) and the push endpoints
// answer 503 "Push storage not configured" until the id is configured.
// Cron triggers are always emitted: */15 * * * *.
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

let kvId = (process.env.SNIFF_PUSH_KV_ID || "").trim();
if (!kvId) {
  const idFile = path.join(DIR, "kv-namespace-id.txt");
  if (fs.existsSync(idFile)) kvId = fs.readFileSync(idFile, "utf8").trim();
}
const wrangler = {
  name: "sniff-proxy",
  main: "worker.js",
  compatibility_date: "2025-06-01",
  triggers: { crons: ["*/15 * * * *"] },
};
if (/^[0-9a-f]{32}$/i.test(kvId)) {
  wrangler.kv_namespaces = [{ binding: "PUSH_REGISTRATIONS", id: kvId }];
  console.log(`KV binding PUSH_REGISTRATIONS -> ${kvId}`);
} else {
  console.warn(
    "WARNING: no KV namespace id configured (SNIFF_PUSH_KV_ID or worker/kv-namespace-id.txt). " +
    "Bundle emitted WITHOUT the PUSH_REGISTRATIONS binding; /api/push/* will answer 503 until it is set. " +
    "Create it with: wrangler kv namespace create PUSH_REGISTRATIONS",
  );
}
fs.writeFileSync(path.join(dir, "wrangler.jsonc"), JSON.stringify(wrangler, null, 2));
console.log("deploy bundle written to worker/.deploy/ (worker.js with key injected, wrangler.jsonc)");
