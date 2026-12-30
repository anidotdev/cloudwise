import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EstimateResults } from "@/components/EstimateResults";
import { Notice } from "@/components/Notice";
import { SiteHeader } from "@/components/SiteHeader";
import { getScenario, isDatabaseConfigured, type ScenarioRow } from "@/lib/db";
import { estimate } from "@/lib/estimate";
import { dateTimeLabel } from "@/lib/format";
import { validateInput } from "@/lib/validate";

export const metadata: Metadata = {
  title: "Saved scenario — CloudWise",
  description: "A saved CloudWise scenario, recomputed from its stored inputs.",
};

export default function ScenarioPage({ params }: PageProps<"/scenario/[id]">) {
  return (
    <>
      <SiteHeader current="compare" />
      <main className="page-shell page-shell--narrow">
        <Suspense fallback={<p className="loading-note">Loading scenario…</p>}>
          <ScenarioView params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function ScenarioView({ params }: Pick<PageProps<"/scenario/[id]">, "params">) {
  const { id } = await params;

  if (!isDatabaseConfigured()) {
    return (
      <Notice title="Scenario storage is not ready">
        <p>
          Set <code>DATABASE_URL</code> in the environment to load saved scenarios.
        </p>
        <p>
          <Link className="text-link" href="/estimate">Back to the estimator</Link>
        </p>
      </Notice>
    );
  }

  let scenario: ScenarioRow | null;
  try {
    scenario = await getScenario(id);
  } catch (error) {
    console.error("Failed to load scenario:", error);
    return (
      <Notice title="Could not load this scenario">
        <p>The database did not answer. Check DATABASE_URL and try again.</p>
        <p>
          <Link className="text-link" href="/compare">Back to compare</Link>
        </p>
      </Notice>
    );
  }

  if (!scenario) {
    notFound();
  }

  const parsed = validateInput(scenario.input);
  if (!parsed.ok) {
    notFound();
  }

  const result = estimate(parsed.input);

  return (
    <>
      <header className="page-intro scenario-intro">
        <p className="label">Saved scenario</p>
        <h1>{scenario.name}</h1>
        <p className="page-lead">
          Saved {dateTimeLabel(scenario.created_at)}. {result.peakRps} req/s peak,{" "}
          {parsed.input.users} users, {parsed.input.storage} GB storage and {parsed.input.out} GB
          data out. Inputs are stored; results are recomputed now.
        </p>
        <div className="scenario-links">
          <Link className="text-link" href={`/compare?a=${scenario.id}`}>Compare this scenario</Link>
          <Link className="text-link" href="/estimate">Build another estimate</Link>
        </div>
      </header>
      <EstimateResults result={result} stale={false} showSave={false} />
    </>
  );
}
