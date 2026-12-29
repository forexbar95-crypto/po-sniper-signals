# PO Sniper Signals — Price Action v2

A free static dashboard plus a Cloudflare Pages Function adapter. It performs rule-based price-action analysis and polls the configured feed every five seconds. Dashboard notifications only; it does not place trades.

## What's added
- Automatic five-second scan loop with start/stop control.
- Manual scan button and dashboard status messages.
- Price-action engine: recent swing breaks, engulfing candles, wick rejection and impulse candles.
- BUY/CALL, SELL/PUT or WAIT decision. Minimum 60/100 confluence and directional separation are required.
- Signal history and transparent reasons for each signal.
- Cloudflare Pages Function at `/api/market` to retrieve feed data server-side.
- OTC is deliberately disabled until a broker-authorized OTC feed is configured.

## Deploy on GitHub + Cloudflare Pages
1. Create a GitHub repository and upload the complete contents of this folder, including the `functions` folder.
2. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository. Framework preset: **None**. Build command: leave blank. Build output directory: `/` (or `.` if required).
4. Deploy. Cloudflare Pages automatically deploys the `functions/` directory as Pages Functions.
5. In the Pages project, open **Settings → Variables and Secrets** and add:
   - `MARKET_FEED_URL`: your provider's server-side endpoint URL.
   - `MARKET_FEED_TOKEN`: optional secret bearer token for that provider.
   Redeploy after adding variables.

## Required market-feed response contract
The configured endpoint receives `?symbol=EUR%2FUSD` (or the selected asset) and must return JSON in this exact shape (example values only):

```json
{
  "symbol": "EUR/USD",
  "timestamp": 1798545600000,
  "candles": [
    { "time": 1798545540000, "open": 1.1, "high": 1.101, "low": 1.099, "close": 1.1005 }
  ]
}
```

Provide at least 20 valid OHLC candles, with newest candle last. `timestamp` must be the timestamp in milliseconds of the newest market data. The endpoint must return the selected instrument's data; the provider endpoint must map the `symbol` query parameter to its supported instrument code.

**Important:** The site polls every five seconds; this does not turn a one-minute or delayed feed into five-second data. A suitable provider must explicitly support the required instrument, market, freshness and usage rights. Do not put API keys in `app.js` or any browser code. Keep them in Cloudflare secrets. Free data plans often have rate limits or delayed data, so check provider terms before relying on them.

## Strategy notes
The engine is transparent, deterministic price-action logic, not a trained AI model. Its score is a confluence score, not a probability of winning. It uses the last 30 supplied candles and evaluates:
- close beyond a recent 10-candle swing range,
- previous-candle break,
- bullish/bearish engulfing,
- long-wick rejection,
- candle range relative to recent average.

A CALL or PUT requires at least 60/100 confluence and a directional margin. Otherwise the engine returns WAIT. It does not claim a guaranteed expiry outcome. Paper-test against the exact Pocket Option feed before considering live use.

## Current limitations
- No market-data provider is bundled or secretly simulated.
- The feed adapter is a generic contract; provider-specific symbol mapping may be required.
- OTC remains disabled unless you have a legitimate, compatible OTC source.
- No automated Pocket Option execution is implemented.
