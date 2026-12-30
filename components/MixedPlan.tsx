import { HOURS_PER_MONTH, RESERVED_DISCOUNT } from "@/lib/config";
import type { EstimateResult } from "@/lib/estimate";
import { money } from "@/lib/format";

export function MixedPlan({ result }: { result: EstimateResult }) {
  const mixed = result.mixed;
  const cheapest = result.options[result.cheapest];
  const difference = Math.round((cheapest.total - mixed.total) * 100) / 100;

  const comparison = !mixed.eligible
    ? mixed.reason
    : difference > 0
      ? `Costs ${money(difference)} less per month than the cheapest eligible option (${cheapest.label}, ${money(cheapest.total)}).`
      : difference === 0
        ? `Matches the cheapest eligible total (${cheapest.label}, ${money(cheapest.total)}).`
        : `Costs ${money(Math.abs(difference))} more per month than the cheapest eligible option (${cheapest.label}, ${money(cheapest.total)}).`;

  return (
    <section
      className={`mixed-panel${mixed.eligible ? "" : " mixed-panel--out"}`}
      aria-labelledby="mixed-title"
    >
      <div className="mixed-head">
        <div>
          <p className="label">Mixed plan · bonus</p>
          <h3 id="mixed-title" className="panel-title panel-title--small">
            Reserve the base, rent the burst
          </h3>
        </div>
        <span className={`chip ${mixed.eligible ? "chip--eligible" : "chip--out"}`}>
          {mixed.eligible ? "Eligible" : "Not eligible"}
        </span>
      </div>

      <div className="mixed-grid">
        <div className="mixed-stat">
          <span className="label">Reserved · all {HOURS_PER_MONTH} hours</span>
          <strong>
            {mixed.reserved} × {mixed.vm} VM
          </strong>
          <span>
            {Math.round(RESERVED_DISCOUNT * 100)}% off, billed whether used or not
          </span>
        </div>
        <div className="mixed-stat">
          <span className="label">On-demand burst</span>
          <strong>
            {mixed.onDemandPeak} × {mixed.vm} VM at peak
          </strong>
          <span>only in hours above the reserve</span>
        </div>
        <div className="mixed-stat">
          <span className="label">Mixed total / month</span>
          <strong>{money(mixed.total)}</strong>
          <span>
            {money(mixed.compute)} compute + {money(mixed.storage + mixed.transfer)} storage
            &amp; out
          </span>
        </div>
      </div>

      <p className="mixed-note">{comparison}</p>
    </section>
  );
}
