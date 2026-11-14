export function percentile(sortedValues, fraction) {
  if (sortedValues.length === 0) return 0;

  const index = (sortedValues.length - 1) * (fraction / 100);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);

  if (lower === upper) return sortedValues[lower];

  return Math.round(
    sortedValues[lower] +
      (sortedValues[upper] - sortedValues[lower]) * (index - lower),
  );
}

export function computeStats(history) {
  const total = history.length;

  if (total === 0) {
    return {
      total: 0,
      up: 0,
      failed: 0,
      alerted: 0,
      successRate: 0,
      alertRate: 0,
      average: 0,
      p95: 0,
      p99: 0,
      latest: null,
    };
  }

  const up = history.filter((check) => check.status === "UP").length;
  const alerted = history.filter(
    (check) => check.alerted || check.status !== "UP",
  ).length;

  const durations = history
    .map((check) => check.responseTimeMs)
    .filter((value) => Number.isFinite(value))
    .sort((left, right) => left - right);

  const sum = durations.reduce((totalMs, value) => totalMs + value, 0);

  return {
    total,
    up,
    failed: total - up,
    alerted,
    successRate: Math.round((up / total) * 100),
    alertRate: Math.round((alerted / total) * 100),
    average: durations.length ? Math.round(sum / durations.length) : 0,
    p95: percentile(durations, 95),
    p99: percentile(durations, 99),
    latest: history[0],
  };
}

/**
 * Recharts needs oldest-first data, plus split series so the OK and FAIL
 * segments can be drawn with different colors.
 */
export function buildChartSeries(history) {
  const ordered = history.slice().reverse();

  // A short window has several checks inside the same minute, so the axis
  // needs seconds to keep labels distinct. Long windows stay at minute
  // precision to avoid clutter.
  const oldest = new Date(ordered[0]?.checkedAt).getTime();
  const newest = new Date(ordered[ordered.length - 1]?.checkedAt).getTime();
  const spanMs = newest - oldest;
  const withSeconds = Number.isFinite(spanMs) && spanMs > 0 && spanMs <= 20 * 60 * 1000;

  return ordered.map((check) => {
    const isUp = check.status === "UP";

    return {
      ...check,
      label: formatClock(check.checkedAt, withSeconds),
      durationOk: isUp ? check.responseTimeMs : null,
      durationFail: isUp ? null : check.responseTimeMs,
      // 1 draws the thin uptime band, 0 punches a gap for failed checks.
      statusLevel: isUp ? 1 : 0,
    };
  });
}

export function filterByRange(history, range, now = new Date()) {
  if (range === "all") return history;

  const windowMs =
    range === "1h" ? 60 * 60 * 1000 : range === "7d" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

  const cutoff = now.getTime() - windowMs;

  return history.filter((check) => {
    const timestamp = new Date(check.checkedAt).getTime();
    return Number.isFinite(timestamp) && timestamp >= cutoff;
  });
}

export function formatClock(value, withSeconds = false) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  if (withSeconds) {
    // Compact 24-hour clock keeps short-window ticks narrow enough to stay
    // apart on the axis. Tooltips still show the full localized time.
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  }

  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

const TICK_STEPS = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];

/**
 * Picks a round axis maximum and matching tick values so latency labels stay
 * readable (20/40/60 rather than 13.75/27.5).
 */
export function buildTimeAxis(peak, tickCount = 5) {
  const target = Math.max(Number(peak) || 0, 10) * 1.15;
  const rough = target / tickCount;

  const step =
    TICK_STEPS.find((value) => value >= rough) ?? Math.ceil(rough / 10000) * 10000;

  const max = Math.ceil(target / step) * step;
  const ticks = [];

  for (let value = 0; value <= max; value += step) {
    ticks.push(value);
  }

  return { max, ticks };
}
