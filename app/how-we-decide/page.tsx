import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import {
  ASSUMPTION_NOTES,
  DAYS_PER_MONTH,
  HOURS_PER_MONTH,
  IAAS_VMS,
  MIN_INSTANCES,
  ON_PREMISE,
  PAAS,
  RESERVED_DISCOUNT,
  SAAS,
  SCALE_UP_DELAY_HOURS,
  STORAGE_RATE,
  TRANSFER_RATE,
  UTILISATION,
} from "@/lib/config";
import { DEPLOYMENT_RULES, SERVICE_RULES, type DecisionRule } from "@/lib/rules";
import { money, titleCase } from "@/lib/format";

export const metadata: Metadata = {
  title: "How we decide — CloudWise",
  description: "The ordered rules, assumptions and rate card behind every CloudWise estimate.",
};

function RuleList<T extends string>({ rules }: { rules: DecisionRule<T>[] }) {
  return (
    <ol className="rule-list">
      {rules.map((rule, index) => (
        <li key={rule.id} className="rule-item">
          <span className="rule-index" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="rule-body">
            <p className="rule-condition">{rule.condition}</p>
            <p className="rule-outcome">
              <span className="sr-only">Then </span>
              <span aria-hidden="true">→ </span>
              {titleCase(rule.then)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function HowWeDecidePage() {
  return (
    <>
      <SiteHeader current="rules" />
      <main className="page-shell page-shell--narrow">
        <header className="page-intro">
          <p className="label">Method / 02</p>
          <h1>How we decide</h1>
          <p className="page-lead">
            Two ordered rule lists pick the models. One cost engine prices the options.
            Every list reads top to bottom and stops at the first match.
          </p>
        </header>

        <div className="rules-grid">
          <section className="panel rules-panel" aria-labelledby="service-rules-title">
            <p className="label">Rule set 01 · first match wins</p>
            <h2 id="service-rules-title" className="panel-title">Service model</h2>
            <RuleList rules={SERVICE_RULES} />
          </section>

          <section className="panel rules-panel" aria-labelledby="deployment-rules-title">
            <p className="label">Rule set 02 · first match wins</p>
            <h2 id="deployment-rules-title" className="panel-title">Deployment model</h2>
            <RuleList rules={DEPLOYMENT_RULES} />
          </section>
        </div>

        <div className="rules-grid rules-grid--lower">
          <section className="panel rules-panel" aria-labelledby="eligibility-title">
            <p className="label">Eligibility</p>
            <h2 id="eligibility-title" className="panel-title">What counts as eligible</h2>
            <ul className="plain-list">
              <li>
                <strong>OS control</strong> rules out PaaS and SaaS. IaaS and on-premise stay eligible.
              </li>
              <li>
                <strong>Data on campus</strong> rules out public-only options: on-demand, reserved,
                PaaS, SaaS and mixed. Only on-premise stays eligible.
              </li>
              <li>
                <strong>Cheapest</strong> means the lowest total among eligible options. Ineligible
                options are still priced so the comparison stays visible.
              </li>
            </ul>
          </section>

          <section className="panel rules-panel" aria-labelledby="assumptions-title">
            <p className="label">Assumptions</p>
            <h2 id="assumptions-title" className="panel-title">What the bill includes</h2>
            <ul className="plain-list">
              {ASSUMPTION_NOTES.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className="panel rules-panel rate-panel" aria-labelledby="rates-title">
          <p className="label">Rate card</p>
          <h2 id="rates-title" className="panel-title">Parameters and prices</h2>
          <dl className="rate-list">
            <div className="rate-row">
              <dt>Utilisation &amp; scale</dt>
              <dd>
                {Math.round(UTILISATION * 100)}% utilisation · minimum {MIN_INSTANCES} instance
                every hour · {SCALE_UP_DELAY_HOURS}-hour scale-up delay
              </dd>
            </div>
            <div className="rate-row">
              <dt>Month</dt>
              <dd>{DAYS_PER_MONTH} identical days · {HOURS_PER_MONTH} hours</dd>
            </div>
            {IAAS_VMS.map((vm) => (
              <div className="rate-row" key={vm.name}>
                <dt>IaaS · VM {vm.name}</dt>
                <dd>{money(vm.hourlyRate)}/hour · {vm.capacityRps} req/s</dd>
              </div>
            ))}
            <div className="rate-row">
              <dt>Reserved IaaS</dt>
              <dd>
                {Math.round(RESERVED_DISCOUNT * 100)}% off · charged all {HOURS_PER_MONTH} hours ·
                same capacity as the matching VM
              </dd>
            </div>
            <div className="rate-row">
              <dt>PaaS</dt>
              <dd>
                {money(PAAS.hourlyRate)}/hour · {PAAS.capacityRps} req/s · adds {PAAS.scaleStep}{" "}
                instance per hour
              </dd>
            </div>
            <div className="rate-row">
              <dt>SaaS</dt>
              <dd>{money(SAAS.perUserMonth)}/user/month · unlimited capacity</dd>
            </div>
            <div className="rate-row">
              <dt>On-premise</dt>
              <dd>
                {ON_PREMISE.capacityRps} req/s per server · {money(ON_PREMISE.serverCost)} over{" "}
                {ON_PREMISE.amortiseMonths} months + {money(ON_PREMISE.monthlyRunPerServer)}/month
                per server
              </dd>
            </div>
            <div className="rate-row">
              <dt>Storage</dt>
              <dd>{money(STORAGE_RATE)}/GB-month</dd>
            </div>
            <div className="rate-row">
              <dt>Data out</dt>
              <dd>{money(TRANSFER_RATE)}/GB</dd>
            </div>
          </dl>
        </section>
      </main>
    </>
  );
}
