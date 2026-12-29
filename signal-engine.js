/* Price-action confluence engine. It scores structure, candle pattern and momentum;
   the score is not a win probability. Input candles must be real, timestamped feed data. */
(() => {
  const body = (c) => Math.max(c.high - c.low, Number.EPSILON);
  const bullish = (c) => c.close > c.open;
  const bearish = (c) => c.close < c.open;
  const analyze = (candles) => {
    if (!Array.isArray(candles) || candles.length < 20) return { side: 'WAIT', score: 0, reasons: ['At least 20 candles are required.'], layers: {} };
    const cs = candles.slice(-30);
    const last = cs.at(-1), prev = cs.at(-2);
    const prior = cs.slice(-11, -1);
    const swingHigh = Math.max(...prior.map(c => c.high));
    const swingLow = Math.min(...prior.map(c => c.low));
    const range = body(last);
    const upperWick = last.high - Math.max(last.open, last.close);
    const lowerWick = Math.min(last.open, last.close) - last.low;
    const avgRange = cs.slice(-11, -1).reduce((s, c) => s + body(c), 0) / 10;

    let buy = 0, sell = 0;
    const reasons = [];
    let structure = 'NEUTRAL', pattern = 'NONE', momentum = 'WEAK';
    if (last.close > swingHigh && bullish(last)) { buy += 30; structure = 'BULLISH BREAK'; reasons.push('Bullish close above the recent 10-candle high.'); }
    else if (last.close < swingLow && bearish(last)) { sell += 30; structure = 'BEARISH BREAK'; reasons.push('Bearish close below the recent 10-candle low.'); }
    else if (last.close > prev.high && bullish(last)) { buy += 12; structure = 'BULLISH PUSH'; reasons.push('Price closed above the previous candle high.'); }
    else if (last.close < prev.low && bearish(last)) { sell += 12; structure = 'BEARISH PUSH'; reasons.push('Price closed below the previous candle low.'); }

    if (bullish(last) && bearish(prev) && last.close > prev.open && last.open < prev.close) { buy += 28; pattern = 'BULLISH ENGULFING'; reasons.push('Bullish engulfing candle confirmed.'); }
    else if (bearish(last) && bullish(prev) && last.close < prev.open && last.open > prev.close) { sell += 28; pattern = 'BEARISH ENGULFING'; reasons.push('Bearish engulfing candle confirmed.'); }
    else if (lowerWick / range > 0.58 && last.close > last.open) { buy += 18; pattern = 'LOWER-WICK REJECTION'; reasons.push('Bullish lower-wick rejection.'); }
    else if (upperWick / range > 0.58 && last.close < last.open) { sell += 18; pattern = 'UPPER-WICK REJECTION'; reasons.push('Bearish upper-wick rejection.'); }

    if (range > avgRange * 1.35 && bullish(last)) { buy += 22; momentum = 'BULLISH IMPULSE'; reasons.push('Bullish candle range exceeds recent average.'); }
    else if (range > avgRange * 1.35 && bearish(last)) { sell += 22; momentum = 'BEARISH IMPULSE'; reasons.push('Bearish candle range exceeds recent average.'); }

    const side = buy >= 60 && buy > sell + 12 ? 'CALL' : sell >= 60 && sell > buy + 12 ? 'PUT' : 'WAIT';
    const score = side === 'CALL' ? buy : side === 'PUT' ? sell : Math.max(buy, sell);
    if (side === 'WAIT') reasons.push('Confluence is below the entry threshold or signals conflict.');
    return { side, score: Math.min(100, score), reasons, layers: { structure, pattern, momentum } };
  };
  window.PriceActionEngine = { analyze };
})();
