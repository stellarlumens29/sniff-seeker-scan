// SNIFF — Cloudflare Worker proxy for CoinGecko on-chain data.
// The Pro API key lives ONLY here (injected at deploy from the local .env,
// never committed, never shipped in the app). The app talks to this worker;
// the worker talks to pro-api.coingecko.com with the x-cg-pro-api-key header.
// Same pattern as the ABYSS worker. Budget: under 10 subrequests per call
// on this account.
//
// Endpoints:
//   GET /api/sniff?address=<solana mint>  — token + pool + holders + trades
//   GET /api/sniff?id=<coingecko coin id> — same, resolved via
//          /coins/{id} platforms.solana first (Death Watch rows carry ids)
//   GET /api/search?q=<text>             — pool search (name / symbol / address)
//   GET /api/trending                     — trending Solana pools
//   GET /api/wallet?address=<solana wallet> — token holdings + PnL (Analyst+)
//   GET /api/health                      — key installed check
//   POST /api/push/register { expoPushToken, rules[] }
//                                        — upsert a device's alert rules (KV)
//   POST /api/push/unregister { expoPushToken }
//                                        — remove a device's registration
//   GET /api/push/status?token=<ExpoPushToken>
//                                        — registered rule count (no secrets)
//   GET /api/push/check?token=<ExpoPushToken>
//                                        — dry-run evaluation, sends nothing
// Cron: scheduled() every 15 min evaluates all registrations and sends
// Expo pushes for newly-crossed rules (KV binding PUSH_REGISTRATIONS).

const API_KEY = "__CG_KEY__";
const BASE = "https://pro-api.coingecko.com/api/v3";
const NETWORK = "solana";

async function cg(pathname) {
  let res = await fetch(`${BASE}${pathname}`, {
    headers: { "x-cg-pro-api-key": API_KEY, accept: "application/json" },
  });
  if (res.status === 429 || res.status >= 500) {
    await new Promise((r) => setTimeout(r, 1200));
    res = await fetch(`${BASE}${pathname}`, {
      headers: { "x-cg-pro-api-key": API_KEY, accept: "application/json" },
    });
  }
  if (!res.ok) throw new Error(`CoinGecko ${res.status} on ${pathname}`);
  return res.json();
}

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

// Mint / freeze authority come back as "yes" / "no" strings. Normalise:
// "no" (renounced) -> null so the app reads it as safe.
const authority = (v) => {
  if (v == null) return null;
  const s = String(v).trim().toLowerCase();
  if (s === "" || s === "no" || s === "false" || s === "renounced" || s === "none") return null;
  return String(v);
};

const stripNetwork = (id) => (id ? String(id).replace(/^solana_/, "") : "");

async function sniff(address) {
  const enc = encodeURIComponent(address);
  // 1. Token data (price, mcap, volume). include=top_pools returns nothing
  // in practice, so pools come from their own call below.
  const token = await cg(`/onchain/networks/${NETWORK}/tokens/${enc}`);
  const td = token?.data;
  if (!td) throw new Error("Token not found on CoinGecko");
  const attr = td.attributes || {};

  // 2. Token info: authorities, holders, honeypot flag, GT score, decimals.
  let info = null;
  try {
    info = await cg(`/onchain/networks/${NETWORK}/tokens/${enc}/info`);
  } catch { /* info is Analyst+, keep going without it */ }
  const ia = info?.data?.attributes || {};

  // 3. Top pools: pick the deepest by reserve.
  let top = null;
  try {
    const pl = await cg(`/onchain/networks/${NETWORK}/tokens/${enc}/pools?page=1`);
    const rows = (pl?.data || []).slice();
    rows.sort((a, b) => (num(b.attributes?.reserve_in_usd) || 0) - (num(a.attributes?.reserve_in_usd) || 0));
    top = rows[0] || null;
  } catch { /* keep going without pool data */ }
  const pa = top?.attributes || {};
  const poolAddr = top?.id ? stripNetwork(top.id) : null;

  // 4. Top holders: top-10 concentration.
  let top10Share = null;
  let topHolderShare = null;
  try {
    const th = await cg(`/onchain/networks/${NETWORK}/tokens/${enc}/top_holders`);
    const rows = th?.data?.attributes?.holders || [];
    if (rows.length) {
      const shares = rows.map((r) => num(r.percentage) || 0);
      top10Share = shares.slice(0, 10).reduce((a, b) => a + b, 0) / 100;
      topHolderShare = (shares[0] || 0) / 100;
    }
  } catch { /* top holders is Analyst+, keep going without it */ }
  // Fallback: holder distribution inside /info.
  const dist = ia.holders?.distribution_percentage || null;
  if (top10Share == null && dist?.top_10 != null) top10Share = num(dist.top_10) / 100;
  const holders = ia.holders?.count != null ? num(ia.holders.count) : null;

  // 5. Recent trades on the top pool: buy vs sell split.
  let buyVolume24h = null;
  let sellVolume24h = null;
  let trades24h = null;
  if (poolAddr) {
    try {
      const tr = await cg(`/onchain/networks/${NETWORK}/pools/${poolAddr}/trades`);
      const rows = tr?.data || [];
      let b = 0, s = 0;
      for (const t of rows) {
        const v = num(t.attributes?.volume_in_usd) || 0;
        if (t.attributes?.kind === "buy") b += v;
        else if (t.attributes?.kind === "sell") s += v;
      }
      if (rows.length) {
        buyVolume24h = b;
        sellVolume24h = s;
        trades24h = rows.length;
      }
    } catch { /* trades optional */ }
  }

  const poolCreated = pa.pool_created_at || null;
  const poolAgeDays = poolCreated ? (Date.now() - new Date(poolCreated).getTime()) / 864e5 : null;
  const volume24h = num(pa.volume_usd?.h24) ?? num(attr.volume_usd?.h24);

  return {
    address,
    name: attr.name || "",
    symbol: (attr.symbol || "").toUpperCase(),
    image: attr.image_url || null,
    decimals: num(ia.decimals),
    priceUsd: num(attr.price_usd),
    mcapUsd: num(attr.market_cap_usd),
    fdvUsd: num(attr.fdv_usd),
    volume24hUsd: volume24h,
    priceChange24h: num(attr.price_change_percentage?.h24) ?? num(pa.price_change_percentage?.h24),
    liquidityUsd: num(pa.reserve_in_usd),
    poolName: pa.name || null,
    poolDex: top?.relationships?.dex?.data?.id || null,
    poolCreatedAt: poolCreated,
    poolAgeDays: poolAgeDays != null ? +poolAgeDays.toFixed(2) : null,
    mintAuthority: authority(ia.mint_authority),
    freezeAuthority: authority(ia.freeze_authority),
    honeypot: ia.is_honeypot === true ? true : ia.is_honeypot === false ? false : null,
    gtScore: num(ia.gt_score),
    holders,
    top10Share,
    topHolderShare,
    buyVolume24h,
    sellVolume24h,
    trades24h,
    fetchedAt: new Date().toISOString(),
  };
}

async function search(q) {
  const d = await cg(`/onchain/search/pools?query=${encodeURIComponent(q)}&network=${NETWORK}`);
  const rows = (d?.data || []).slice(0, 10);
  return {
    results: rows
      .map((p) => {
        const a = p.attributes || {};
        const baseId = stripNetwork(p.relationships?.base_token?.data?.id);
        const baseName = (a.name || "").split(" / ")[0] || "";
        return {
          address: baseId,
          name: baseName,
          symbol: baseName.toUpperCase(),
          image: null,
          priceUsd: num(a.base_token_price_usd),
          liquidityUsd: num(a.reserve_in_usd),
          volume24hUsd: num(a.volume_usd?.h24),
          poolName: a.name || null,
        };
      })
      .filter((r) => r.address),
  };
}

async function trending() {
  const d = await cg(`/onchain/networks/${NETWORK}/trending_pools?include=base_token`);
  const rows = (d?.data || []).slice(0, 20);
  return {
    tokens: rows
      .map((p) => {
        const a = p.attributes || {};
        const baseId = stripNetwork(p.relationships?.base_token?.data?.id);
        const baseName = (a.name || "").split(" / ")[0] || "";
        return {
          address: baseId,
          name: baseName,
          symbol: baseName.toUpperCase(),
          image: null,
          priceUsd: num(a.base_token_price_usd),
          priceChange24h: num(a.price_change_percentage?.h24),
          volume24hUsd: num(a.volume_usd?.h24),
          liquidityUsd: num(a.reserve_in_usd),
        };
      })
      .filter((r) => r.address),
  };
}

// ---- Server push alerts (Expo Push) ----
// Registrations live in KV (binding PUSH_REGISTRATIONS):
//   reg:<expoPushToken> -> { expoPushToken, rules: PushRule[], updatedAt }
//   cron:cursor         -> { offset }  (rotating slice for cron runs)
// A PushRule mirrors the local alert model (src/lib/store.ts AlertItem):
//   { id, address, symbol, kind, threshold, baselineLiquidityUsd?,
//     createdAt, lastFiredAt?, lastValue? }
//   kind: priceAbove | priceBelow | liquidityDropPct | bigSeller
//   threshold: price USD (priceAbove / priceBelow),
//              % drop 0-100 from baselineLiquidityUsd (liquidityDropPct),
//              sell volume USD per 24h (bigSeller).
// A fired rule stays quiet until the condition clears (re-arm) or 24h pass,
// so one crossing sends exactly one push.

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const TOKEN_RE = /^ExponentPushToken\[[A-Za-z0-9_-]+\]$/;
const ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const PUSH_KINDS = new Set(["priceAbove", "priceBelow", "liquidityDropPct", "bigSeller"]);
const MAX_RULES_PER_TOKEN = 50;
const MAX_REGISTRATIONS_PER_RUN = 50;
const MAX_TOKENS_PER_RUN = 8; // Workers Free = 50 subrequests/invocation; 8 tokens x ~5 CG fetches = 40 + send headroom
const REARM_MS = 24 * 3600 * 1000;
const SELL_SHARE_MIN = 0.6; // bigSeller also needs sells >= 60% of buy+sell volume

const fmtUsd = (v) => {
  if (v == null || !Number.isFinite(v)) return "n/a";
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(2)}K`;
  if (v >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toFixed(6)}`;
};

function validatePushRule(r) {
  if (!r || typeof r !== "object") return "rule must be an object";
  if (!ADDR_RE.test(r.address || "")) return "bad address";
  if (typeof r.symbol !== "string" || !r.symbol.trim() || r.symbol.length > 20) return "bad symbol";
  if (!PUSH_KINDS.has(r.kind)) return "bad kind";
  const t = Number(r.threshold);
  if (!Number.isFinite(t) || t <= 0) return "bad threshold";
  if (r.kind === "liquidityDropPct") {
    if (t > 100) return "liquidityDropPct threshold must be 0-100";
    const b = Number(r.baselineLiquidityUsd);
    if (!Number.isFinite(b) || b <= 0) return "liquidityDropPct needs baselineLiquidityUsd";
  }
  return null;
}

const regKey = (token) => `reg:${token}`;

async function getRegistration(env, token) {
  if (!env.PUSH_REGISTRATIONS) return null;
  const raw = await env.PUSH_REGISTRATIONS.get(regKey(token));
  return raw ? JSON.parse(raw) : null;
}

async function putRegistration(env, reg) {
  await env.PUSH_REGISTRATIONS.put(regKey(reg.expoPushToken), JSON.stringify(reg));
}

async function deleteRegistration(env, token) {
  await env.PUSH_REGISTRATIONS.delete(regKey(token));
}

function pushKvMissing() {
  return Response.json({ error: "Push storage not configured" }, { status: 503 });
}

// Evaluate one rule against one sniff() result. Returns { met, value, body }.
function evaluateRule(rule, d) {
  if (rule.kind === "priceAbove" || rule.kind === "priceBelow") {
    const v = d.priceUsd;
    if (v == null) return { met: false, value: null, body: null };
    const met = rule.kind === "priceAbove" ? v >= rule.threshold : v <= rule.threshold;
    return {
      met,
      value: v,
      body: `${rule.symbol} price ${rule.kind === "priceAbove" ? "rose to" : "fell to"} ${fmtUsd(v)}`,
    };
  }
  if (rule.kind === "liquidityDropPct") {
    const v = d.liquidityUsd;
    if (v == null) return { met: false, value: null, body: null };
    const dropPct = ((rule.baselineLiquidityUsd - v) / rule.baselineLiquidityUsd) * 100;
    return {
      met: dropPct >= rule.threshold,
      value: v,
      body: `${rule.symbol} liquidity dropped ${dropPct.toFixed(1)}% to ${fmtUsd(v)}`,
    };
  }
  // bigSeller: sell volume over threshold AND sells dominate the flow.
  const sell = d.sellVolume24h;
  const buy = d.buyVolume24h;
  if (sell == null || buy == null) return { met: false, value: sell, body: null };
  const share = buy + sell > 0 ? sell / (buy + sell) : 0;
  return {
    met: sell >= rule.threshold && share >= SELL_SHARE_MIN,
    value: sell,
    body: `${rule.symbol} sell volume hit ${fmtUsd(sell)} in 24h (${Math.round(share * 100)}% of volume is selling)`,
  };
}

function ruleSuppressed(rule, now) {
  if (!rule.lastFiredAt) return false;
  return now - new Date(rule.lastFiredAt).getTime() < REARM_MS;
}

async function sendExpoPush(to, title, body, data) {
  // Bounded: a hung Expo endpoint must never stall the whole cron run.
  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ to, title, body, data, sound: "default" }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await res.json().catch(() => null);
  return { ok: res.ok, json: j };
}

// Evaluate every rule of one registration. Each distinct token is fetched
// ONCE per run (shared `cache` map). dryRun=true never sends and never
// writes lastFiredAt — it only reports what would fire.
async function evaluateRegistration(env, reg, { dryRun, cache }) {
  const now = Date.now();
  const results = [];
  const byAddress = new Map();
  for (const r of reg.rules || []) {
    if (!byAddress.has(r.address)) byAddress.set(r.address, []);
    byAddress.get(r.address).push(r);
  }
  let changed = false;
  for (const [address, rules] of byAddress) {
    let d = cache.get(address);
    if (d === undefined) {
      try {
        d = await sniff(address);
      } catch (e) {
        d = null;
        for (const r of rules) {
          results.push({
            ruleId: r.id, address, symbol: r.symbol, kind: r.kind, threshold: r.threshold,
            value: null, conditionMet: false, suppressed: false, wouldSend: false,
            error: String(e.message || e),
          });
        }
        continue;
      }
      cache.set(address, d);
    }
    if (d === null) continue;
    for (const r of rules) {
      const ev = evaluateRule(r, d);
      const suppressed = ev.met && ruleSuppressed(r, now);
      // Re-arm: condition cleared -> forget the last firing.
      if (!ev.met && r.lastFiredAt) {
        r.lastFiredAt = null;
        r.lastValue = null;
        changed = true;
      }
      const wouldSend = ev.met && !suppressed;
      if (wouldSend && !dryRun) {
        let sent;
        try {
          sent = await sendExpoPush(
            reg.expoPushToken,
            `SNIFF alert: ${r.symbol}`,
            ev.body,
            { address, symbol: r.symbol, kind: r.kind },
          );
        } catch (e) {
          // One failed send must not kill the run or the other rules.
          results.push({
            ruleId: r.id, address, symbol: r.symbol, kind: r.kind, threshold: r.threshold,
            value: ev.value, conditionMet: true, suppressed: false, wouldSend: false,
            error: `push send failed: ${String(e.message || e)}`,
          });
          continue;
        }
        const ticket = sent.json?.data;
        if (ticket?.status === "error" && ticket?.details?.error === "DeviceNotRegistered") {
          results.push({
            ruleId: r.id, address, symbol: r.symbol, kind: r.kind, threshold: r.threshold,
            value: ev.value, conditionMet: true, suppressed: false, wouldSend: false,
            error: "DeviceNotRegistered — token removed",
          });
          await deleteRegistration(env, reg.expoPushToken);
          return { results, tokenRemoved: true };
        }
        if (!sent.ok) {
          results.push({
            ruleId: r.id, address, symbol: r.symbol, kind: r.kind, threshold: r.threshold,
            value: ev.value, conditionMet: true, suppressed: false, wouldSend: false,
            error: "push send failed",
          });
          continue;
        }
        r.lastFiredAt = new Date(now).toISOString();
        r.lastValue = ev.value;
        changed = true;
      }
      results.push({
        ruleId: r.id, address, symbol: r.symbol, kind: r.kind, threshold: r.threshold,
        value: ev.value, conditionMet: ev.met, suppressed, wouldSend,
      });
    }
  }
  if (changed && !dryRun) {
    reg.updatedAt = new Date(now).toISOString();
    await putRegistration(env, reg);
  }
  return { results, tokenRemoved: false };
}

// Cron pass: rotating slice of registrations, max 20 distinct tokens.
// Returns a summary; one bad token never kills the run.
async function runPushCron(env) {
  if (!env.PUSH_REGISTRATIONS) return { ok: false, error: "PUSH_REGISTRATIONS KV not bound" };
  const listed = await env.PUSH_REGISTRATIONS.list({ prefix: "reg:", limit: MAX_REGISTRATIONS_PER_RUN });
  const keys = listed.keys.map((k) => k.name);
  if (!keys.length) return { ok: true, registrations: 0, tokensChecked: 0, sent: 0, tokenRemoved: 0 };
  const cursorRaw = await env.PUSH_REGISTRATIONS.get("cron:cursor");
  let offset = 0;
  try { offset = (JSON.parse(cursorRaw || "{}").offset || 0) % keys.length; } catch { offset = 0; }
  // Walk registrations from the cursor, stopping before the distinct-token
  // cap is exceeded, so the next run picks up where this one stopped.
  const slice = [];
  const tokens = new Set();
  let i = offset;
  for (let n = 0; n < keys.length && slice.length < MAX_REGISTRATIONS_PER_RUN; n++) {
    const keyIdx = i;
    const key = keys[keyIdx];
    i = (i + 1) % keys.length;
    const reg = JSON.parse((await env.PUSH_REGISTRATIONS.get(key)) || "null");
    if (!reg) continue;
    const addrs = [...new Set((reg.rules || []).map((r) => r.address))];
    if (tokens.size > 0 && tokens.size + addrs.filter((a) => !tokens.has(a)).length > MAX_TOKENS_PER_RUN) {
      // Token cap hit: resume at this registration next run, do not skip it.
      i = keyIdx;
      break;
    }
    slice.push(reg);
    for (const a of addrs) tokens.add(a);
  }
  const nextOffset = slice.length ? i : offset;
  await env.PUSH_REGISTRATIONS.put("cron:cursor", JSON.stringify({ offset: nextOffset }));
  const cache = new Map();
  let sent = 0;
  let tokenRemoved = 0;
  for (const reg of slice) {
    const { results, tokenRemoved: removed } = await evaluateRegistration(env, reg, { dryRun: false, cache });
    if (removed) tokenRemoved++;
    sent += results.filter((r) => r.wouldSend).length;
  }
  return { ok: true, registrations: slice.length, tokensChecked: cache.size, sent, tokenRemoved };
}

async function wallet(address) {
  const enc = encodeURIComponent(address);
  // 2 CoinGecko calls, in parallel (both Analyst+). Either may fail on its
  // own — holdings without PnL is still useful, so each is caught separately.
  const [bal, pnl] = await Promise.all([
    cg(`/onchain/wallets/${enc}/balances?networks=solana`).catch(() => null),
    cg(`/onchain/wallets/${enc}/pnl`).catch(() => null),
  ]);
  const a = bal?.data?.attributes || {};
  const holdings = ((a.balances || []).map((b) => {
    const dec = num(b.decimals);
    const balance =
      b.balance != null
        ? num(b.balance)
        : b.balance_raw != null && dec != null
          ? num(b.balance_raw) / 10 ** dec
          : null;
    return {
      address: b.address || null,
      symbol: (b.symbol || "").toUpperCase(),
      name: b.name || "",
      tokenType: b.token_type || null,
      decimals: dec,
      balance,
      priceUsd: num(b.price_usd),
      valueUsd: num(b.value_usd),
      change24h: num(b.h24_price_change_percentage),
      reserveUsd: num(b.total_reserve_in_usd),
    };
  }).filter((h) => h.valueUsd != null || h.balance != null));
  holdings.sort((x, y) => (y.valueUsd || 0) - (x.valueUsd || 0));
  const pa = pnl?.data?.attributes || pnl?.data || {};
  const realized = num(pa.total_realized_pnl_usd);
  const unrealized = num(pa.total_unrealized_pnl_usd);
  return {
    address,
    totalUsd: num(a.total_value_usd),
    totalHoldings: a.total_holdings ?? holdings.length,
    holdings: holdings.slice(0, 20),
    pnl:
      realized == null && unrealized == null
        ? null
        : {
            realizedUsd: realized,
            unrealizedUsd: unrealized,
            totalUsd: realized != null && unrealized != null ? realized + unrealized : null,
          },
    fetchedAt: new Date().toISOString(),
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/sniff") {
        const coinId = url.searchParams.get("id") || "";
        if (coinId) {
          // Death Watch rows carry CoinGecko coin ids, not mints: resolve
          // the id to its Solana mint via the Pro coin detail endpoint,
          // then sniff that mint exactly like the ?address= path.
          let detail;
          try {
            detail = await cg(`/coins/${encodeURIComponent(coinId)}`);
          } catch (e) {
            const m = /CoinGecko (\d+)/.exec(String(e.message || e));
            if (m && m[1] === "404") {
              return Response.json({ error: `Unknown CoinGecko coin id: ${coinId}` }, { status: 404 });
            }
            throw e;
          }
          const mint = detail?.platforms?.solana || "";
          if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
            return Response.json({ error: `Coin ${coinId} has no Solana token` }, { status: 400 });
          }
          return Response.json(await sniff(mint));
        }
        const address = url.searchParams.get("address") || "";
        if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
          return Response.json({ error: "Not a Solana address" }, { status: 400 });
        }
        return Response.json(await sniff(address));
      }
      if (url.pathname === "/api/search") {
        return Response.json(await search(url.searchParams.get("q") || ""));
      }
      if (url.pathname === "/api/trending") return Response.json(await trending());
      if (url.pathname === "/api/wallet") {
        const address = url.searchParams.get("address") || "";
        if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
          return Response.json({ error: "Not a Solana address" }, { status: 400 });
        }
        return Response.json(await wallet(address));
      }
      if (url.pathname === "/api/health") {
        return Response.json({ ok: true, keyInstalled: API_KEY.length > 10 && !API_KEY.includes("__") });
      }
      if (url.pathname === "/api/push/register" && request.method === "POST") {
        if (!env.PUSH_REGISTRATIONS) return pushKvMissing();
        const body = await request.json().catch(() => null);
        if (!body || typeof body.expoPushToken !== "string" || !TOKEN_RE.test(body.expoPushToken)) {
          return Response.json({ error: "Invalid Expo push token" }, { status: 400 });
        }
        if (!Array.isArray(body.rules) || body.rules.length === 0 || body.rules.length > MAX_RULES_PER_TOKEN) {
          return Response.json({ error: `rules must be an array of 1-${MAX_RULES_PER_TOKEN} rules` }, { status: 400 });
        }
        // Preserve lastFiredAt/lastValue when the app re-syncs the same rule,
        // so a re-register does not reset the 24h anti-spam suppression.
        const prev = await getRegistration(env, body.expoPushToken);
        const prevByKey = new Map(
          (prev?.rules || []).map((r) => [`${r.address}|${r.kind}|${r.threshold}`, r]),
        );
        const rules = [];
        for (const raw of body.rules) {
          const err = validatePushRule(raw);
          if (err) return Response.json({ error: `Invalid rule: ${err}` }, { status: 400 });
          const old = prevByKey.get(`${raw.address}|${raw.kind}|${Number(raw.threshold)}`);
          rules.push({
            id: typeof raw.id === "string" && raw.id ? raw.id : `${raw.address}-${raw.kind}-${Date.now()}-${rules.length}`,
            address: raw.address,
            symbol: String(raw.symbol).toUpperCase(),
            kind: raw.kind,
            threshold: Number(raw.threshold),
            baselineLiquidityUsd: raw.kind === "liquidityDropPct" ? Number(raw.baselineLiquidityUsd) : undefined,
            createdAt: typeof raw.createdAt === "string" && raw.createdAt ? raw.createdAt : new Date().toISOString(),
            lastFiredAt: old?.lastFiredAt ?? null,
            lastValue: old?.lastValue ?? null,
          });
        }
        const reg = { expoPushToken: body.expoPushToken, rules, updatedAt: new Date().toISOString() };
        await putRegistration(env, reg);
        return Response.json({ ok: true, registered: rules.length });
      }
      if (url.pathname === "/api/push/unregister" && request.method === "POST") {
        if (!env.PUSH_REGISTRATIONS) return pushKvMissing();
        const body = await request.json().catch(() => null);
        if (!body || typeof body.expoPushToken !== "string" || !TOKEN_RE.test(body.expoPushToken)) {
          return Response.json({ error: "Invalid Expo push token" }, { status: 400 });
        }
        const existed = (await getRegistration(env, body.expoPushToken)) != null;
        await deleteRegistration(env, body.expoPushToken);
        return Response.json({ ok: true, removed: existed });
      }
      if (url.pathname === "/api/push/status" && request.method === "GET") {
        if (!env.PUSH_REGISTRATIONS) return pushKvMissing();
        const token = url.searchParams.get("token") || "";
        if (!TOKEN_RE.test(token)) {
          return Response.json({ error: "Invalid Expo push token" }, { status: 400 });
        }
        const reg = await getRegistration(env, token);
        if (!reg) return Response.json({ ok: true, registered: false, ruleCount: 0, rules: [] });
        return Response.json({
          ok: true,
          registered: true,
          ruleCount: reg.rules.length,
          rules: reg.rules.map((r) => ({
            id: r.id, address: r.address, symbol: r.symbol, kind: r.kind,
            threshold: r.threshold, createdAt: r.createdAt,
            lastFiredAt: r.lastFiredAt ?? null, lastValue: r.lastValue ?? null,
          })),
        });
      }
      if (url.pathname === "/api/push/check" && request.method === "GET") {
        if (!env.PUSH_REGISTRATIONS) return pushKvMissing();
        const token = url.searchParams.get("token") || "";
        if (!TOKEN_RE.test(token)) {
          return Response.json({ error: "Invalid Expo push token" }, { status: 400 });
        }
        const reg = await getRegistration(env, token);
        if (!reg) return Response.json({ ok: true, registered: false, results: [] });
        // Dry run: evaluates live data, sends nothing, writes nothing.
        const { results } = await evaluateRegistration(env, reg, { dryRun: true, cache: new Map() });
        return Response.json({ ok: true, registered: true, results });
      }
    } catch (e) {
      return Response.json({ error: String(e.message || e) }, { status: 502 });
    }
    return Response.json({ ok: true, service: "sniff-proxy" });
  },

  async scheduled(event, env, ctx) {
    console.log("push cron start", event?.cron || "");
    try {
      const summary = await runPushCron(env);
      console.log("push cron", JSON.stringify(summary));
    } catch (e) {
      console.log("push cron failed", String(e.message || e));
    }
  },
};
