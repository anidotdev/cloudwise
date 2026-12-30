import { DAYS_PER_MONTH, HOURS_PER_MONTH, OPTION_IDS } from "@/lib/config";
import type { EstimateResult } from "@/lib/estimate";
import { money, titleCase } from "@/lib/format";
import { BreakEvenChart } from "./BreakEvenChart";
import { ElasticityChart } from "./ElasticityChart";
import { MixedPlan } from "./MixedPlan";
import { PrintButton } from "./PrintButton";
import { SaveScenarioForm } from "./SaveScenarioForm";

export function EstimateResults({
  result,
  stale,
  showSave = true,
}: {
  result: EstimateResult;
  stale: boolean;
  showSave?: boolean;
}) {
  const cheapest = result.options[result.cheapest];

  return (
    <section className="panel results-panel" aria-labelledby="results-title">
      <p className="sr-only" role="status">
        {`Recommended ${result.recommendation.service} on ${result.recommendation.deployment}. Cheapest eligible: ${cheapest.label} at ${money(cheapest.total)} per month.`}
      </p>

      <div className="results-top">
        <div>
          <div className="results-kicker">
            <p className="label">Recommendation</p>
            <PrintButton />
          </div>
          <h2 id="results-title" className="result-title">
            {result.recommendation.service} <span className="result-join">on</span>{" "}
            <span className="result-deployment">
              {titleCase(result.recommendation.deployment)}
            </span>
          </h2>
        </div>
        <div className="readout">
          <span className="readout-label">
            <span className="lamp-dot" aria-hidden="true" />
            Cheapest eligible
          </span>
          <strong className="readout-value">{money(cheapest.total)}</strong>
          <span className="readout-sub">{cheapest.label} · per month</span>
        </div>
      </div>

      <p className="result-context">
        Peak {result.peakRps} req/s · average {result.averageRps} req/s · {result.input.users}{" "}
        users · {result.input.storage} GB storage · {result.input.out} GB data out
      </p>

      {stale && (
        <p className="stale-note">Showing the previous result. Press Update estimate to refresh.</p>
      )}

      <div className="reason-grid">
        <div className="reason">
          <h3 className="label">Service model</h3>
          <p>{result.recommendation.serviceReason}</p>
        </div>
        <div className="reason">
          <h3 className="label">Deployment model</h3>
          <p>{result.recommendation.deploymentReason}</p>
        </div>
      </div>

      <ElasticityChart result={result} />

      <div className="table-head">
        <h3 className="panel-title panel-title--small">Monthly cost by option</h3>
        <p className="table-note">
          {DAYS_PER_MONTH} identical days · {HOURS_PER_MONTH} hours · amounts in ₹
        </p>
      </div>

      <table className="cost-table">
        <caption className="sr-only">
          Monthly cost by pricing option, with eligibility and reason
        </caption>
        <thead>
          <tr>
            <th scope="col">Option</th>
            <th scope="col" className="num">Compute</th>
            <th scope="col" className="num">Storage</th>
            <th scope="col" className="num">Data out</th>
            <th scope="col" className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {OPTION_IDS.map((id) => {
            const option = result.options[id];
            const isCheapest = id === result.cheapest;
            const chipClass = isCheapest
              ? "chip--cheapest"
              : option.eligible
                ? "chip--eligible"
                : "chip--out";

            return (
              <tr
                key={id}
                className={isCheapest ? "is-cheapest" : option.eligible ? undefined : "is-ineligible"}
              >
                <th scope="row">
                  <span className="option-head">
                    <span className="option-name">{option.label}</span>
                    <span className={`chip ${chipClass}`}>
                      {isCheapest && <span className="lamp-dot" aria-hidden="true" />}
                      {isCheapest ? "Cheapest eligible" : option.eligible ? "Eligible" : "Not eligible"}
                    </span>
                  </span>
                  <span className="option-reason">{option.reason}</span>
                </th>
                <td className="num" data-label="Compute">{money(option.compute)}</td>
                <td className="num" data-label="Storage">{money(option.storage)}</td>
                <td className="num" data-label="Data out">{money(option.transfer)}</td>
                <td className="num total" data-label="Total">{money(option.total)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <MixedPlan result={result} />
      <BreakEvenChart result={result} />

      {showSave && <SaveScenarioForm input={result.input} disabled={stale} />}
    </section>
  );
}
