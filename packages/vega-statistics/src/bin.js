export default function(_) {
  // determine range
  const maxb = _.maxbins || 20,
        base = _.base || 10,
        logb = Math.log(base),
        div  = _.divide || [5, 2];

  const [min, max] = _.extent,
        nice = _.nice || _.nice === undefined;
  let step, level, minstep, v, i, n;

  const span = _.span || (max - min) || Math.abs(min) || 1;

  if (_.step) {
    // if step size is explicitly given, use that
    step = _.step;
  } else if (_.steps?.length) {
    let best, largest;
    for (const candidate of _.steps) {
      if (!(candidate > 0 && Number.isFinite(candidate))) continue;
      if (largest === undefined || candidate > largest) largest = candidate;
      if (candidate < span / maxb || (best && candidate >= best.step)) continue;

      const bins = binBounds(min, max, candidate, nice, base, logb);
      // Nice bounds can add a bin at the edges of an otherwise valid extent.
      const count = (bins.stop - bins.start) / candidate;
      if (_.span || (nice ? Math.round(count) : count) <= maxb) best = bins;
    }
    if (best) return best;
    // If all allowed steps exceed the bin limit, the largest is the fallback.
    if (largest !== undefined) return binBounds(min, max, largest, nice, base, logb);
  }

  if (step === undefined) {
    // else use span to determine step size
    level = Math.ceil(Math.log(maxb) / logb);
    minstep = _.minstep || 0;
    step = Math.max(
      minstep,
      Math.pow(base, Math.round(Math.log(span) / logb) - level)
    );

    // increase step size if too many bins
    while (Math.ceil(span/step) > maxb) { step *= base; }

    // decrease step size if allowed
    for (i=0, n=div.length; i<n; ++i) {
      v = step / div[i];
      if (v >= minstep && span / v <= maxb) step = v;
    }
  }

  return binBounds(min, max, step, nice, base, logb);
}

function binBounds(min, max, step, nice, base, logb) {
  if (nice) {
    const log = Math.log(step),
          precision = log >= 0 ? 0 : ~~(-log / logb) + 1,
          eps = Math.pow(base, -precision - 1),
          v = Math.floor(min / step + eps) * step;
    min = min < v ? v - step : v;
    max = Math.ceil(max / step) * step;
  }

  return {
    start: min,
    stop:  max === min ? min + step : max,
    step:  step
  };
}
