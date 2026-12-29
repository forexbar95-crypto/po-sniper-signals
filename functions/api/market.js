// Cloudflare Pages Function. Configure MARKET_FEED_URL and MARKET_FEED_TOKEN
// in Pages > Settings > Variables and Secrets. Feed response contract:
// { symbol: "EUR/USD", timestamp: 1730000000000, candles: [{time,open,high,low,close}, ...] }
export async function onRequestGet({ request, env }) {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
  if (!env.MARKET_FEED_URL) {
    return new Response(JSON.stringify({ error: 'LIVE_FEED_NOT_CONFIGURED', message: 'Add a compatible live-feed endpoint in Cloudflare Pages environment variables.' }), { status: 503, headers });
  }
  try {
    const feedUrl = new URL(env.MARKET_FEED_URL);
    const requestedSymbol = new URL(request.url).searchParams.get('symbol');
    if (requestedSymbol) feedUrl.searchParams.set('symbol', requestedSymbol);
    const upstream = await fetch(feedUrl.toString(), {
      headers: env.MARKET_FEED_TOKEN ? { authorization: `Bearer ${env.MARKET_FEED_TOKEN}` } : {},
      signal: AbortSignal.timeout(8000)
    });
    if (!upstream.ok) throw new Error(`Feed returned HTTP ${upstream.status}`);
    const data = await upstream.json();
    if (!data || !Array.isArray(data.candles) || !Number.isFinite(Number(data.timestamp))) {
      throw new Error('Feed response does not match the documented candles/timestamp format.');
    }
    const now = Date.now();
    const candles = data.candles.filter(c => ['time','open','high','low','close'].every(k => Number.isFinite(Number(c[k])))).slice(-100);
    if (candles.length < 20) throw new Error('Feed must provide at least 20 valid candles.');
    return new Response(JSON.stringify({ symbol: String(data.symbol || ''), timestamp: Number(data.timestamp), candles, serverTime: now }), { headers });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'FEED_ERROR', message: err.message }), { status: 502, headers });
  }
}
