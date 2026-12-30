import { computeBreakEven } from "@/lib/breakeven";
import { ON_PREMISE } from "@/lib/config";
import type { EstimateResult } from "@/lib/estimate";
import { money } from "@/lib/format";

const W = 600;
const H = 220;
const PAD = 10;

function compactINR(value: number) {
  if (value <= 0) return "₹0";
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1).replace(/\.0$/, "")}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `₹${Math.round(value)}`;
}

export function BreakEvenChart({ result }: { result: EstimateResult }) {
  const data = computeBreakEven(result);
  const {
    comparable,
    servers,
    upfront,
    horizonMonths,
    cloudOption,
    monthlyCloud,
    cloudAtHorizon,
    breakEvenMonth,
  } = data;

  if (!comparable) {
    return (
      <section className="breakeven" aria-labelledby="breakeven-title">
        <div className="elastic-head">
          <div>
            <p className="label">On-premise · {horizonMonths}-month view</p>
            <h3 id="breakeven-title" className="panel-title panel-title--small">Break-even</h3>
          </div>
        </div>
        <p className="breakeven-verdict breakeven-verdict--none">No cloud plan to compare</p>
        <p className="breakeven-copy">
          On-premise is the only eligible option for this scenario, so there is no eligible
          cloud spend to plot against its {money(upfront)} upfront cash ({servers} ×{" "}
          {money(ON_PREMISE.serverCost)}).
        </p>
      </section>
    );
  }

  const serverWord = servers === 1 ? "server" : "servers";
  const breaksEven = breakEvenMonth !== null;
  const yMax = Math.max(upfront, cloudAtHorizon, 1);
  const y = (value: number) => PAD + (1 - value / yMax) * (H - 2 * PAD);
  const x = (month: number) => (month / horizonMonths) * W;
  const ticks = [yMax, yMax / 2, 0];
  const monthTicks = Array.from({ length: 7 }, (_, index) => (index * horizonMonths) / 6);
  const crossMonth = breaksEven && monthlyCloud > 0 ? upfront / monthlyCloud : 0;
  const crossX = Math.min(W, x(crossMonth));

  const verdict = breaksEven
    ? `Break-even in month ${breakEvenMonth}`
    : `Never within ${horizonMonths} months`;
  const summary = breaksEven
    ? `Break-even chart: cumulative ${cloudOption} spend crosses the ${money(upfront)} on-premise upfront cash in month ${breakEvenMonth}.`
    : `Break-even chart: cumulative ${cloudOption} spend reaches ${money(cloudAtHorizon)} by month ${horizonMonths}, below the ${money(upfront)} on-premise upfront cash, so it never breaks even within ${horizonMonths} months.`;

  return (
    <section className="breakeven" aria-labelledby="breakeven-title">
      <div className="elastic-head">
        <div>
          <p className="label">On-premise · {horizonMonths}-month view</p>
          <h3 id="breakeven-title" className="panel-title panel-title--small">Break-even</h3>
          <p className="elastic-sub">
            Upfront server cash vs cumulative {cloudOption} spend.
          </p>
        </div>
      </div>

      <p className={`breakeven-verdict${breaksEven ? " is-break" : ""}`}>{verdict}</p>
      <p className="breakeven-copy">
        {breaksEven
          ? `Cumulative ${cloudOption} spend passes the ${money(upfront)} upfront cash (${servers} × ${money(ON_PREMISE.serverCost)}) for ${servers} on-premise ${serverWord} in month ${breakEvenMonth}. By month ${horizonMonths}, cloud totals ${money(cloudAtHorizon)}.`
          : `Cumulative ${cloudOption} spend reaches ${money(cloudAtHorizon)} by month ${horizonMonths}, still below the ${money(upfront)} upfront cash for ${servers} on-premise ${serverWord} (${servers} × ${money(ON_PREMISE.serverCost)}).`}
      </p>

      <figure className="chart-figure">
        <figcaption className="sr-only">{summary}</figcaption>

        <ul className="chart-legend" aria-hidden="true">
          <li>
            <span className="legend-line legend-cloud" />
            Cumulative {cloudOption} ({money(monthlyCloud)}/mo)
          </li>
          <li>
            <span className="legend-line legend-upfront" />
            Upfront on-premise cash
          </li>
          {breaksEven && (
            <li>
              <span className="legend-break" />
              Break-even month
            </li>
          )}
        </ul>

        <div className="chart-box">
          <div className="chart-row">
            <div className="chart-y chart-y--wide" aria-hidden="true">
              {ticks.map((value) => (
                <span key={value}>{compactINR(value)}</span>
              ))}
            </div>
            <div className="chart-plot-wrap">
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
                  y1={y(upfront)}
                  y2={y(upfront)}
                  className="chart-line-upfront"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={`M ${x(0)} ${y(0)} L ${x(horizonMonths)} ${y(cloudAtHorizon)}`}
                  className="chart-line-cloud"
                  vectorEffect="non-scaling-stroke"
                />
                {breaksEven && (
                  <g>
                    <line
                      x1={crossX}
                      x2={crossX}
                      y1={PAD}
                      y2={y(0)}
                      className="chart-break-line"
                      vectorEffect="non-scaling-stroke"
                    />
                    <rect
                      x={crossX - 5}
                      y={y(upfront) - 5}
                      width="10"
                      height="10"
                      className="chart-break-marker"
                    />
                  </g>
                )}
              </svg>
            </div>
          </div>
          <div className="chart-x-row" aria-hidden="true">
            <span className="chart-y-spacer chart-y-spacer--wide" />
            <div className="chart-x">
              {monthTicks.map((month) => (
                <span key={month} style={{ left: `${(month / horizonMonths) * 100}%` }}>
                  {Number.isInteger(month) ? month : month.toFixed(1)}m
                </span>
              ))}
            </div>
          </div>
        </div>

        <table className="sr-only">
          <caption>
            Cumulative {cloudOption} spend against {money(upfront)} on-premise upfront cash
          </caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Cumulative cloud</th>
              <th scope="col">Upfront cash</th>
            </tr>
          </thead>
          <tbody>
            {monthTicks.map((month) => (
              <tr key={month}>
                <th scope="row">{month}m</th>
                <td>{money(Math.round(monthlyCloud * month * 100) / 100)}</td>
                <td>{money(upfront)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>

      <p className="breakeven-note">
        Upfront cash = {servers} × {money(ON_PREMISE.serverCost)}. On-premise running cost of{" "}
        {money(ON_PREMISE.monthlyRunPerServer)} per server per month is left out of this simple
        break-even view.
      </p>
    </section>
  );
}
