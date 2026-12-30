"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  DAYS_PER_MONTH,
  HOURS_PER_MONTH,
  OPTION_IDS,
  SCALE_UP_DELAY_HOURS,
  type OptionId,
  type Template,
} from "@/lib/config";
import type { EstimateResult } from "@/lib/estimate";
import { money, titleCase } from "@/lib/format";

interface Demo {
  template: Template;
  result: EstimateResult;
}

const AXIS_HOURS = [0, 6, 12, 18, 23];

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function optionDetail(id: OptionId, result: EstimateResult) {
  const option = result.options[id];
  switch (id) {
    case "onDemand":
      return `${option.vm} VM · ${option.instances} at peak`;
    case "reserved":
      return `${option.vm} VM · ${option.instances} reserved`;
    case "paas":
      return `${option.instances} at peak`;
    case "saas":
      return `${result.input.users} users`;
    case "onPremise":
      return `${option.instances} ${option.instances === 1 ? "server" : "servers"}`;
  }
}

export function HomeConsole({ demos }: { demos: Demo[] }) {
  const [activeId, setActiveId] = useState(demos[0].template.id);
  const active = demos.find((demo) => demo.template.id === activeId) ?? demos[0];
  const { template, result } = active;

  const trace = result.curves.iaas;
  const cheapest = result.options[result.cheapest];
  const breachHours = trace.breachHours;
  const breachSet = new Set(breachHours);
  const breachText = breachHours.length === 0 ? "None" : breachHours.map(hourLabel).join(", ");

  return (
    <div className="hw-console">
      <a className="hw-skip" href="#main">Skip to content</a>

      <header className="hw-header">
        <Link href="/" className="hw-brand" aria-label="CloudWise home">
          <span className="hw-brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>CloudWise</span>
        </Link>
        <nav className="hw-nav" aria-label="Primary">
          <Link href="/estimate">Estimate</Link>
          <Link href="/compare">Compare</Link>
          <Link href="/how-we-decide">How we decide</Link>
        </nav>
      </header>

      <main id="main" className="hw-main">
        <section className="hw-panel hw-hero" aria-labelledby="hw-title">
          <span className="hw-screw hw-screw--tl" aria-hidden="true" />
          <span className="hw-screw hw-screw--tr" aria-hidden="true" />
          <span className="hw-vent hw-hero-vent" aria-hidden="true" />

          <div className="hw-hero-copy">
            <p className="hw-label">ABES Cloud cost console</p>
            <h1 id="hw-title">Know your cloud bill before you pay it.</h1>
            <p className="hw-support">
              Load a traffic curve, price five ways to pay, and see the cheapest eligible
              plan before you commit.
            </p>
          </div>
          <div className="hw-hero-action">
            <Link href="/estimate" className="hw-cta">
              <span className="hw-lamp hw-lamp--on" aria-hidden="true" />
              Build your estimate
            </Link>
          </div>
        </section>

        <section
          key={`bank-${template.id}`}
          className="hw-panel hw-bank"
          aria-labelledby="hw-bank-title"
        >
          <div className="hw-section-head">
            <div>
              <p className="hw-label">Traffic bank</p>
              <h2 id="hw-bank-title">24-hour instance load</h2>
            </div>
            <p className="hw-note">1 lit segment = 1 instance</p>
          </div>

          <div className="hw-bank-slot">
            <div
              className="hw-meters"
              role="group"
              aria-label={`Needed instances per hour for ${template.name}`}
            >
              {trace.needed.map((count, hour) => {
                const isBreach = breachSet.has(hour);
                return (
                  <div
                    key={hour}
                    className="hw-meter"
                    style={{ "--col": hour } as CSSProperties}
                    role="img"
                    aria-label={`${hourLabel(hour)}: ${count} ${count === 1 ? "instance" : "instances"} needed${isBreach ? ", breach" : ""}`}
                  >
                    <div className="hw-meter-stack" aria-hidden="true">
                      {Array.from({ length: trace.peakInstances }, (_, segment) => {
                        const lit = segment < count;
                        const cap = isBreach && segment === count - 1;
                        return (
                          <span
                            key={segment}
                            className={`hw-seg${lit ? " is-lit" : ""}${cap ? " is-cap" : ""}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hw-meter-axis" aria-hidden="true">
              {Array.from({ length: 24 }, (_, hour) => (
                <span key={hour}>
                  {AXIS_HOURS.includes(hour) ? String(hour).padStart(2, "0") : ""}
                </span>
              ))}
            </div>
          </div>

          <div className="hw-bank-foot">
            <p className="hw-breach-note">
              <span
                className={`hw-cap-swatch${breachHours.length === 0 ? " is-off" : ""}`}
                aria-hidden="true"
              />
              {breachHours.length === 0
                ? "No breach hours in this curve"
                : `Breach hours: ${breachText} — ready instances trail demand`}
            </p>
            <p className="hw-bank-meta">
              IaaS · {trace.vm} VM · {SCALE_UP_DELAY_HOURS}-hour scale-up
            </p>
          </div>
        </section>

        <div className="hw-deck">
          <section className="hw-panel hw-keypanel" aria-labelledby="hw-keys-title">
            <p className="hw-label">Template keys</p>
            <h2 id="hw-keys-title">Try a workload</h2>
            <p className="hw-keypanel-note">
              Press a key to swap the curve and reprice all five bays.
            </p>
            <div className="hw-template-keys" role="group" aria-label="Traffic templates">
              {demos.map((demo) => {
                const activeKey = demo.template.id === template.id;
                return (
                  <button
                    key={demo.template.id}
                    type="button"
                    className="hw-template-key"
                    aria-pressed={activeKey}
                    onClick={() => setActiveId(demo.template.id)}
                  >
                    <span
                      className={`hw-lamp${activeKey ? " hw-lamp--on" : ""}`}
                      aria-hidden="true"
                    />
                    <span className="hw-key-copy">
                      <span className="hw-key-name">{demo.template.name}</span>
                      <span className="hw-key-meta">
                        {demo.result.peakRps} req/s peak · {demo.result.input.users} users
                      </span>
                    </span>
                    <span className="hw-key-state">{activeKey ? "Loaded" : "Load"}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="hw-screen-bezel" aria-label={`${template.name} live readout`}>
            <div className="hw-screen">
              <p className="sr-only" role="status">
                {`${template.name}: peak ${result.peakInstances} instances, cheapest eligible ${cheapest.label} at ${money(cheapest.total)} per month, breach hours ${breachText}.`}
              </p>
              <div className="hw-screen-top">
                <span className="hw-screen-label">
                  <span className="hw-lamp hw-lamp--on" aria-hidden="true" />
                  Live readout
                </span>
                <span className="hw-screen-tag">{template.name}</span>
              </div>

              <div className="hw-screen-cost">
                <p className="hw-screen-label">Cheapest eligible / month</p>
                <p className="hw-screen-big">{money(cheapest.total)}</p>
                <p className="hw-screen-sub">{cheapest.label} · lowest eligible total</p>
              </div>

              <div className="hw-screen-stats">
                <div className="hw-screen-stat">
                  <p className="hw-screen-label">Peak instances</p>
                  <p className="hw-screen-mid">{result.peakInstances}</p>
                  <p className="hw-screen-sub">{trace.vm} VM at peak</p>
                </div>
                <div className="hw-screen-stat">
                  <p className="hw-screen-label">Breach hours (IaaS)</p>
                  <p className="hw-screen-mid">
                    {breachHours.length === 0 ? "None" : breachHours.length}
                  </p>
                  <p className="hw-screen-sub">
                    {breachHours.length === 0 ? "no shortfall in a day" : breachText}
                  </p>
                </div>
              </div>

              <p className="hw-screen-foot">
                Recommended
                <span>
                  {result.recommendation.service} on {titleCase(result.recommendation.deployment)}
                </span>
              </p>
            </div>
          </section>
        </div>

        <section className="hw-bays-section" aria-labelledby="hw-bays-title">
          <div className="hw-section-head hw-bays-head">
            <div>
              <p className="hw-label">Pricing bays</p>
              <h2 id="hw-bays-title">Five ways to pay</h2>
            </div>
            <p className="hw-note">Cheapest eligible is raised. Totals per month.</p>
          </div>

          <div key={`bays-${template.id}`} className="hw-bays">
            {OPTION_IDS.map((id, index) => {
              const option = result.options[id];
              const isBest = id === result.cheapest;
              const status = isBest ? "CHEAPEST" : option.eligible ? "ELIGIBLE" : "NOT ELIGIBLE";
              const statusClass = isBest ? "is-best" : option.eligible ? "is-eligible" : "is-out";

              return (
                <div
                  key={id}
                  className={`hw-bay${isBest ? " hw-bay--best" : ""}${option.eligible ? "" : " hw-bay--out"}`}
                  style={{ "--i": index } as CSSProperties}
                >
                  <article className={`hw-cartridge${isBest ? " hw-cartridge--best" : ""}`}>
                    <div className="hw-cartridge-top">
                      <span className="hw-bay-id">
                        Bay {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className={`hw-status hw-status--${statusClass}`}>
                        <span
                          className={`hw-lamp${isBest ? " hw-lamp--on" : ""}`}
                          aria-hidden="true"
                        />
                        {status}
                      </span>
                    </div>
                    <h3 className="hw-cartridge-name">{option.label}</h3>
                    <p className="hw-cartridge-price">{money(option.total)}</p>
                    <p className="hw-cartridge-detail">{optionDetail(id, result)}</p>
                    <p className="hw-cartridge-foot">
                      {option.eligible ? `Compute ${money(option.compute)}` : option.reason}
                    </p>
                  </article>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="hw-footer">
        <p>CloudWise · Cloud Hackathon 2026</p>
        <p>
          Fictional ABES Cloud rate card · {DAYS_PER_MONTH} identical days · {HOURS_PER_MONTH} hours
        </p>
      </footer>
    </div>
  );
}
