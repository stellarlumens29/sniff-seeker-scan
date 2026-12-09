// SNIFF — Cloudflare Worker proxy for CoinGecko on-chain data.
// The Pro API key lives ONLY here (injected at deploy from the local .env,
// never committed, never shipped in the app). The app talks to this worker;
// the worker talks to pro-api.coingecko.com with the x-cg-pro-api-key header.
// Same pattern as the ABYSS worker. Budget: under 10 subrequests per call
// on this account.
//
// Endpoints:
//   GET /api/sniff?address=<solana mint>  — token + pool + holders + trades
//   GET /api/search?q=<text>             — pool search (name / symbol / address)
//   GET /api/trending                     — trending Solana pools
//   GET /api/health                      — key installed check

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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/sniff") {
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
      if (url.pathname === "/api/health") {
        return Response.json({ ok: true, keyInstalled: API_KEY.length > 10 && !API_KEY.includes("__") });
      }
    } catch (e) {
      return Response.json({ error: String(e.message || e) }, { status: 502 });
    }
    return Response.json({ ok: true, service: "sniff-proxy" });
  },
};
