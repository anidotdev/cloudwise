import Link from "next/link";
import { OPTION_IDS } from "@/lib/config";
import type { ScenarioRow } from "@/lib/db";
import type { EstimateResult } from "@/lib/estimate";
import { dateTimeLabel, money, titleCase } from "@/lib/format";

function breachLabel(hours: number[]) {
  return hours.length === 0
    ? "None"
    : hours.map((hour) => `${String(hour).padStart(2, "0")}:00`).join(", ");
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function CompareBoard({
  a,
  b,
  resultA,
  resultB,
}: {
  a: ScenarioRow;
  b: ScenarioRow;
  resultA: EstimateResult;
  resultB: EstimateResult;
}) {
  const cheapestA = resultA.options[resultA.cheapest];
  const cheapestB = resultB.options[resultB.cheapest];

  const cards = [
    { tag: "Scenario A", row: a, result: resultA, cheapest: cheapestA },
    { tag: "Scenario B", row: b, result: resultB, cheapest: cheapestB },
  ];

  const metrics = [
    {
      label: "Recommendation",
      a: `${resultA.recommendation.service} on ${titleCase(resultA.recommendation.deployment)}`,
      b: `${resultB.recommendation.service} on ${titleCase(resultB.recommendation.deployment)}`,
    },
    {
      label: "Cheapest eligible",
      a: `${cheapestA.label} · ${money(cheapestA.total)}`,
      b: `${cheapestB.label} · ${money(cheapestB.total)}`,
    },
    { label: "Peak RPS", a: String(resultA.peakRps), b: String(resultB.peakRps) },
    { label: "Average RPS", a: String(resultA.averageRps), b: String(resultB.averageRps) },
    { label: "Users", a: String(resultA.input.users), b: String(resultB.input.users) },
    { label: "Storage", a: `${resultA.input.storage} GB`, b: `${resultB.input.storage} GB` },
    { label: "Data out", a: `${resultA.input.out} GB`, b: `${resultB.input.out} GB` },
    {
      label: "Peak instances (IaaS)",
      a: String(resultA.curves.iaas.peakInstances),
      b: String(resultB.curves.iaas.peakInstances),
    },
    { label: "Waste (IaaS)", a: `${resultA.wastePct.toFixed(2)}%`, b: `${resultB.wastePct.toFixed(2)}%` },
    {
      label: "Saved by scaling (IaaS)",
      a: money(resultA.savedByScaling),
      b: money(resultB.savedByScaling),
    },
    {
      label: "Best mixed total",
      a: resultA.mixed.eligible ? money(resultA.mixed.total) : "Not eligible",
      b: resultB.mixed.eligible ? money(resultB.mixed.total) : "Not eligible",
    },
    {
      label: "Breach hours (IaaS)",
      a: breachLabel(resultA.curves.iaas.breachHours),
      b: breachLabel(resultB.curves.iaas.breachHours),
    },
    {
      label: "Breach hours (PaaS)",
      a: breachLabel(resultA.curves.paas.breachHours),
      b: breachLabel(resultB.curves.paas.breachHours),
    },
  ];

  return (
    <div className="compare-board">
      <div className="compare-heads">
        {cards.map(({ tag, row, result, cheapest }) => (
          <section key={tag} className="panel compare-card" aria-label={`${tag}: ${row.name}`}>
            <p className="label">{tag}</p>
            <h2 className="compare-name">{row.name}</h2>
            <p className="compare-date">Saved {dateTimeLabel(row.created_at)}</p>

            <div className="compare-verdict">
              <div>
                <p className="label">Recommendation</p>
                <p className="compare-rec">
                  {result.recommendation.service} on {titleCase(result.recommendation.deployment)}
                </p>
              </div>
              <div className="readout readout--compact">
                <span className="readout-label">
                  <span className="lamp-dot" aria-hidden="true" />
                  Cheapest eligible
                </span>
                <strong className="readout-value">{money(cheapest.total)}</strong>
                <span className="readout-sub">{cheapest.label} · per month</span>
              </div>
            </div>

            <p className="compare-inputs">
              {result.peakRps} req/s peak · {result.input.users} users · {result.input.storage} GB
              storage · {result.input.out} GB out
            </p>
            <p className="compare-reason">{result.recommendation.serviceReason}</p>
            <Link className="text-link" href={`/scenario/${row.id}`}>Open scenario</Link>
          </section>
        ))}
      </div>

      <section className="panel compare-panel" aria-labelledby="compare-options-title">
        <div className="table-head compare-panel-head">
          <h2 id="compare-options-title" className="panel-title panel-title--small">
            Monthly cost by option
          </h2>
          <p className="table-note">eligible totals compared · amounts in ₹</p>
        </div>
        <table className="cost-table">
          <caption className="sr-only">
            Monthly cost by option for {a.name} (A) and {b.name} (B)
          </caption>
          <thead>
            <tr>
              <th scope="col">Option</th>
              <th scope="col" className="num">A · {a.name}</th>
              <th scope="col" className="num">B · {b.name}</th>
              <th scope="col" className="num">Lower total</th>
            </tr>
          </thead>
          <tbody>
            {OPTION_IDS.map((id) => {
              const optionA = resultA.options[id];
              const optionB = resultB.options[id];
              const bothEligible = optionA.eligible && optionB.eligible;
              const delta = round2(optionA.total - optionB.total);
              const lower = !bothEligible
                ? "Not comparable"
                : delta === 0
                  ? "Tie"
                  : delta < 0
                    ? `A lower by ${money(Math.abs(delta))}`
                    : `B lower by ${money(Math.abs(delta))}`;

              return (
                <tr key={id}>
                  <th scope="row">
                    <span className="option-head">
                      <span className="option-name">{optionA.label}</span>
                    </span>
                    <span className="compare-statuses">
                      <span className={`chip ${optionA.eligible ? "chip--eligible" : "chip--out"}`}>
                        A {optionA.eligible ? "eligible" : "not eligible"}
                      </span>
                      <span className={`chip ${optionB.eligible ? "chip--eligible" : "chip--out"}`}>
                        B {optionB.eligible ? "eligible" : "not eligible"}
                      </span>
                    </span>
                  </th>
                  <td className="num" data-label="A total">
                    <span className="compare-cell">
                      <span>{money(optionA.total)}</span>
                      {!optionA.eligible && <small>Not eligible</small>}
                    </span>
                  </td>
                  <td className="num" data-label="B total">
                    <span className="compare-cell">
                      <span>{money(optionB.total)}</span>
                      {!optionB.eligible && <small>Not eligible</small>}
                    </span>
                  </td>
                  <td className="num" data-label="Lower total">
                    <span className="compare-lower">{lower}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="panel compare-panel" aria-labelledby="compare-metrics-title">
        <div className="table-head compare-panel-head">
          <h2 id="compare-metrics-title" className="panel-title panel-title--small">
            At a glance
          </h2>
          <p className="table-note">inputs and scaling for each saved scenario</p>
        </div>
        <table className="cost-table">
          <caption className="sr-only">
            Inputs and scaling metrics for {a.name} (A) and {b.name} (B)
          </caption>
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="num">A · {a.name}</th>
              <th scope="col" className="num">B · {b.name}</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((metric) => (
              <tr key={metric.label}>
                <th scope="row">
                  <span className="option-name option-name--metric">{metric.label}</span>
                </th>
                <td className="num" data-label="A">{metric.a}</td>
                <td className="num" data-label="B">{metric.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
