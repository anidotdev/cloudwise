"use client";

import { useState } from "react";
import type { EstimateResult } from "@/lib/estimate";
import { money } from "@/lib/format";

const W = 600;
const H = 220;
const PAD = 10;
const HOURS = 24;
const COL = W / HOURS;
const X_TICKS = [0, 6, 12, 18, 23];

type Model = "iaas" | "paas";

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function stepPath(values: number[], y: (value: number) => number) {
  let d = "";
  values.forEach((value, hour) => {
    const x0 = hour * COL;
    const x1 = (hour + 1) * COL;
    d +=
      hour === 0
        ? `M ${x0} ${y(value)} L ${x1} ${y(value)} `
        : `L ${x0} ${y(value)} L ${x1} ${y(value)} `;
  });
  return d.trim();
}

function chartTicks(peak: number) {
  if (peak <= 8) {
    return Array.from({ length: peak + 1 }, (_, index) => peak - index);
  }
  return [peak, peak / 2, 0];
}

export function ElasticityChart({ result }: { result: EstimateResult }) {
  const [model, setModel] = useState<Model>("iaas");
  const trace = result.curves[model];
  const peak = trace.peakInstances;
  const y = (value: number) => PAD + (1 - value / peak) * (H - 2 * PAD);
  const ticks = chartTicks(peak);
  const modelLabel = model === "iaas" ? `IaaS on-demand (${trace.vm} VM)` : "PaaS";
  const modelNote =
    model === "iaas"
      ? `On-demand ${trace.vm} VM · instant scale-up, ready one hour later`
      : "One instance added per hour · ready one hour later";
  const breachHours =
    trace.breachHours.length === 0
      ? "None"
      : trace.breachHours.map((hour) => hourLabel(hour)).join(", ");
  const summary = `${modelLabel} over ${HOURS} hours. Peak needed ${peak} instances; ${
    trace.breachHours.length === 0
      ? "no breach hours"
      : `breach hours ${breachHours}`
  }. Waste ${trace.wastePct.toFixed(2)} percent; saved by scaling ${money(
    trace.savedByScaling,
  )} against ${money(trace.fixedPeakCompute)} at a fixed peak.`;

  return (
    <section className="elasticity" aria-labelledby="elasticity-title">
      <div className="elastic-head">
        <div>
          <p className="label">Scaling · 24-hour view</p>
          <h3 id="elasticity-title" className="panel-title panel-title--small">Elasticity</h3>
          <p className="elastic-sub">{modelNote}</p>
        </div>
        <div className="segmented" role="group" aria-label="Instance model">
          <button
            type="button"
            className="segment"
            aria-pressed={model === "iaas"}
            onClick={() => setModel("iaas")}
          >
            IaaS
          </button>
          <button
            type="button"
            className="segment"
            aria-pressed={model === "paas"}
            onClick={() => setModel("paas")}
          >
            PaaS
          </button>
        </div>
      </div>

      <div className="metric-strip">
        <div className="metric">
          <span className="label">Waste vs peak</span>
          <strong className="metric-value">{trace.wastePct.toFixed(2)}%</strong>
          <span className="metric-sub">peak capacity left unused</span>
        </div>
        <div className="metric">
          <span className="label">Saved by scaling</span>
          <strong className="metric-value">{money(trace.savedByScaling)}</strong>
          <span className="metric-sub">vs {money(trace.fixedPeakCompute)} at fixed peak</span>
        </div>
        <div className="metric">
          <span className="label">Breach hours</span>
          <strong className="metric-value">{trace.breachHours.length || "None"}</strong>
          <span className="metric-sub">
            {trace.breachHours.length === 0 ? "no shortfall in a day" : breachHours}
          </span>
        </div>
        <div className="metric">
          <span className="label">Peak needed</span>
          <strong className="metric-value">{peak}</strong>
          <span className="metric-sub">instances · scaled compute {money(trace.scaledCompute)}</span>
        </div>
      </div>

      <figure className="chart-figure">
        <figcaption className="sr-only">{summary}</figcaption>

        <ul className="chart-legend" aria-hidden="true">
          <li><span className="legend-line legend-needed" />Needed</li>
          <li><span className="legend-line legend-serving" />Serving (ready)</li>
          <li><span className="legend-line legend-peak" />Fixed peak</li>
          <li><span className="legend-band" />Breach hour</li>
        </ul>

        <div className="chart-box">
          <div className="chart-row">
            <div className="chart-y" aria-hidden="true">
              {ticks.map((value) => (
                <span key={value}>{Number.isInteger(value) ? value : value.toFixed(1)}</span>
              ))}
            </div>
            <div className="chart-plot-wrap">
              {/* The figure caption and hidden table carry the same data for screen readers. */}
              <svg
                className="chart-plot"
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {ticks.map((value) => (
                  <line
                    key={`grid-${value}`}
                    x1="0"
                    x2={W}
                    y1={y(value)}
                    y2={y(value)}
                    className={value === 0 ? "chart-baseline" : "chart-grid"}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}

                <line
                  x1="0"
                  x2={W}
                  y1={y(peak)}
                  y2={y(peak)}
                  className="chart-line-peak"
                  vectorEffect="non-scaling-stroke"
                />

                {trace.breachHours.map((hour) => {
                  const x = hour * COL;
                  const mid = (hour + 0.5) * COL;
                  return (
                    <g key={`breach-${hour}`}>
                      <rect
                        x={x}
                        y={PAD}
                        width={COL}
                        height={H - 2 * PAD}
                        className="chart-breach-band"
                      />
                      <rect x={x} y={PAD} width={COL} height="4" className="chart-breach-cap" />
                      <line
                        x1={mid}
                        x2={mid}
                        y1={y(trace.serving[hour])}
                        y2={y(trace.needed[hour])}
                        className="chart-breach-gap"
                        vectorEffect="non-scaling-stroke"
                      />
                    </g>
                  );
                })}

                <path
                  d={stepPath(trace.needed, y)}
                  className="chart-line-needed"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={stepPath(trace.serving, y)}
                  className="chart-line-serving"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
          </div>

          <div className="chart-x-row" aria-hidden="true">
            <span className="chart-y-spacer" />
            <div className="chart-x">
              {X_TICKS.map((hour) => (
                <span key={hour} style={{ left: `${(hour / HOURS) * 100}%` }}>
                  {hourLabel(hour)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <table className="sr-only">
          <caption>{`${modelLabel}: hourly instances against a fixed peak of ${peak}`}</caption>
          <thead>
            <tr>
              <th scope="col">Hour</th>
              <th scope="col">Needed</th>
              <th scope="col">Serving</th>
            </tr>
          </thead>
          <tbody>
            {trace.needed.map((needed, hour) => (
              <tr key={hour}>
                <th scope="row">{hourLabel(hour)}</th>
                <td>{needed}</td>
                <td>{trace.serving[hour]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
    </section>
  );
}
