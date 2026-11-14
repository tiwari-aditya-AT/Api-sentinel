import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import StatusPill from "./StatusPill";
import { buildChartSeries, buildTimeAxis, computeStats, formatNumber } from "../utils/stats";
import { formatDateTime } from "../utils/format";

function ChartTooltip({ active, payload, threshold }) {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload;
  const isUp = point.status === "UP";

  return (
    <div className="chart-tooltip">
      <span className="tooltip-time">{formatDateTime(point.checkedAt)}</span>
      <strong>{formatNumber(point.responseTimeMs)} ms</strong>
      <span className="tooltip-row">
        <StatusPill tone={isUp ? (point.alerted ? "warning" : "up") : "down"}>
          {point.status}
        </StatusPill>
        {point.httpStatusCode ? (
          <span className="mono">HTTP {point.httpStatusCode}</span>
        ) : (
          <span className="mono">no response</span>
        )}
        {point.alerted && <span className="tooltip-alert">ALERT</span>}
      </span>
      {threshold ? (
        <span className="tooltip-hint">Budget {threshold} ms</span>
      ) : null}
    </div>
  );
}

export default function MonitorChart({ history, threshold, height = 320 }) {
  if (!history || history.length === 0) {
    return (
      <div className="chart-empty">
        <p>No checks recorded yet.</p>
        <span>
          Results appear here after the scheduler runs the first check.
        </span>
      </div>
    );
  }

  const series = buildChartSeries(history);
  const stats = computeStats(history);
  const durations = history
    .map((check) => check.responseTimeMs)
    .filter((value) => Number.isFinite(value));
  const peakValue = Math.max(...durations, 0);

  // One timeout (often a flat 5000 ms failure) would otherwise squash every
  // healthy sample into the bottom pixels of the chart. Cap the axis near the
  // P95 and let the legend call out the real peak when it runs off the top.
  const guard = Math.max(stats.p95 * 1.9, (threshold ?? 0) * 1.25, 10);
  const peak =
    peakValue <= guard * 1.25
      ? Math.max(peakValue, threshold ?? 0, 10)
      : guard;

  const { max: maxMs, ticks: yTicks } = buildTimeAxis(peak);
  const peakClipped = peakValue > maxMs;
  const showDots = series.length <= 30;

  return (
    <div className="chart-block">
      <div className="chart-shell">
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart
            data={series}
            margin={{ top: 18, right: 18, bottom: 0, left: -8 }}
          >
            <CartesianGrid
              stroke="var(--line)"
              strokeDasharray="3 4"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "var(--line)" }}
              minTickGap={54}
            />
            <YAxis
              yAxisId="ms"
              domain={[0, maxMs]}
              ticks={yTicks}
              width={54}
              allowDecimals={false}
              allowDataOverflow
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => value.toLocaleString()}
            />
            <YAxis yAxisId="status" hide domain={[0, 16]} />

            <Tooltip
              content={<ChartTooltip threshold={threshold} />}
              cursor={{ stroke: "var(--line-strong)" }}
            />

            <Area
              yAxisId="ms"
              type="monotone"
              dataKey="durationOk"
              stroke="none"
              fill="var(--ink)"
              fillOpacity={0.045}
              connectNulls={false}
              isAnimationActive={false}
            />

            <Area
              yAxisId="status"
              type="stepAfter"
              dataKey="statusLevel"
              stroke="none"
              fill="var(--green)"
              fillOpacity={0.22}
              isAnimationActive={false}
            />

            {stats.average > 0 && (
              <ReferenceLine
                yAxisId="ms"
                y={stats.average}
                stroke="var(--blue)"
                strokeDasharray="5 5"
                strokeOpacity={0.8}
                label={{
                  value: `Avg ${stats.average}ms`,
                  position: "insideTopLeft",
                  fill: "var(--blue)",
                  fontSize: 10,
                }}
              />
            )}

            {stats.p95 > 0 && (
              <ReferenceLine
                yAxisId="ms"
                y={stats.p95}
                stroke="var(--red)"
                strokeDasharray="4 5"
                strokeOpacity={0.75}
                label={{
                  value: `P95 ${stats.p95}ms`,
                  position: "insideTopRight",
                  fill: "var(--red)",
                  fontSize: 10,
                }}
              />
            )}

            {threshold ? (
              <ReferenceLine
                yAxisId="ms"
                y={threshold}
                stroke="var(--amber)"
                strokeDasharray="2 6"
                strokeOpacity={0.7}
                label={{
                  value: `Budget ${threshold}ms`,
                  position: "insideBottomRight",
                  fill: "var(--amber)",
                  fontSize: 10,
                }}
              />
            ) : null}

            <Line
              yAxisId="ms"
              type="monotone"
              dataKey="durationOk"
              name="Duration — OK"
              stroke="var(--green)"
              strokeWidth={2}
              dot={showDots ? { r: 2.5, strokeWidth: 0 } : false}
              connectNulls={false}
              isAnimationActive={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--bg)" }}
            />
            <Line
              yAxisId="ms"
              type="monotone"
              dataKey="durationFail"
              name="Duration — FAIL"
              stroke="var(--red)"
              strokeWidth={2}
              dot={showDots ? { r: 2.5, strokeWidth: 0 } : false}
              connectNulls={false}
              isAnimationActive={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--bg)" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="chart-legend">
        <span>
          <i className="legend-dot legend-ok" /> Duration — OK
        </span>
        <span>
          <i className="legend-dot legend-fail" /> Duration — FAIL
        </span>
        <span>
          <i className="legend-swatch" /> Uptime band
        </span>
        <span className="legend-meta">
          P95 {formatNumber(stats.p95)} ms ·{" "}
          {peakClipped
            ? `peak ${formatNumber(peakValue)} ms`
            : `P99 ${formatNumber(stats.p99)} ms`}
        </span>
      </div>
    </div>
  );
}
