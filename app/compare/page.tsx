import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Notice } from "@/components/Notice";
import { SiteHeader } from "@/components/SiteHeader";
import { getScenario, isDatabaseConfigured, listScenarios, type ScenarioRow } from "@/lib/db";
import { estimate } from "@/lib/estimate";
import { validateInput } from "@/lib/validate";
import { CompareBoard } from "./CompareBoard";

export const metadata: Metadata = {
  title: "Compare — CloudWise",
  description: "Compare two saved CloudWise scenarios side by side.",
};

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <>
      <SiteHeader current="compare" />
      <main className="page-shell">
        <header className="page-intro">
          <p className="label">Compare / 03</p>
          <h1>Compare scenarios</h1>
          <p className="page-lead">
            Put two saved scenarios side by side. Only inputs are stored; every cost,
            recommendation and scaling number is recomputed now.
          </p>
        </header>
        <Suspense fallback={<p className="loading-note">Loading saved scenarios…</p>}>
          <CompareView searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function CompareView({
  searchParams,
}: Pick<PageProps<"/compare">, "searchParams">) {
  const query = await searchParams;

  if (!isDatabaseConfigured()) {
    return (
      <Notice title="Scenario storage is not ready">
        <p>
          Set <code>DATABASE_URL</code> in the environment to save and compare scenarios.
        </p>
        <p>
          <Link className="text-link" href="/estimate">Back to the estimator</Link>
        </p>
      </Notice>
    );
  }

  let rows: ScenarioRow[];
  try {
    rows = await listScenarios();
  } catch (error) {
    console.error("Failed to list scenarios:", error);
    return (
      <Notice title="Could not load saved scenarios">
        <p>The database did not answer. Check DATABASE_URL and try again.</p>
      </Notice>
    );
  }

  if (rows.length === 0) {
    return (
      <Notice title="No saved scenarios yet">
        <p>Build an estimate, save it with a name, then come back to compare two scenarios.</p>
        <p>
          <Link className="text-link" href="/estimate">Build an estimate</Link>
        </p>
      </Notice>
    );
  }

  const aParam = first(query.a) || undefined;
  const bParam = first(query.b) || undefined;

  let a: ScenarioRow | null;
  let b: ScenarioRow | null;
  try {
    [a, b] = await Promise.all([
      aParam ? getScenario(aParam) : Promise.resolve(rows[0]),
      bParam ? getScenario(bParam) : Promise.resolve(rows[1] ?? null),
    ]);
  } catch (error) {
    console.error("Failed to load scenarios for comparison:", error);
    return (
      <Notice title="Could not load these scenarios">
        <p>The database did not answer. Check DATABASE_URL and try again.</p>
      </Notice>
    );
  }

  const aId = a?.id ?? rows[0].id;
  const bId = b?.id ?? rows.find((row) => row.id !== aId)?.id ?? aId;

  let content: ReactNode;
  if (!a || !b) {
    const onlyOne = rows.length < 2;
    content = (
      <Notice title={onlyOne ? "One more scenario needed" : "Pick two saved scenarios"}>
        <p>
          {onlyOne
            ? "Only one scenario is saved. Save a second one to compare."
            : !a
              ? "Scenario A was not found. Choose a saved scenario above."
              : "Scenario B was not found. Choose a saved scenario above."}
        </p>
        {onlyOne && (
          <p>
            <Link className="text-link" href="/estimate">Build and save another estimate</Link>
          </p>
        )}
      </Notice>
    );
  } else {
    const parsedA = validateInput(a.input);
    const parsedB = validateInput(b.input);
    content =
      parsedA.ok && parsedB.ok ? (
        <CompareBoard
          a={a}
          b={b}
          resultA={estimate(parsedA.input)}
          resultB={estimate(parsedB.input)}
        />
      ) : (
        <Notice title="Saved inputs are invalid">
          <p>
            One of these scenarios has inputs that cannot be estimated. Save a fresh scenario
            and try again.
          </p>
        </Notice>
      );
  }

  return (
    <>
      {rows.length >= 2 && (
        <form className="panel compare-picker" method="get" action="/compare">
          <div className="compare-picker-fields">
            <div className="field">
              <label htmlFor="compare-a">Scenario A</label>
              <select key={`a-${aId}`} id="compare-a" name="a" defaultValue={aId}>
                {rows.map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="compare-b">Scenario B</label>
              <select key={`b-${bId}`} id="compare-b" name="b" defaultValue={bId}>
                {rows.map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" className="key-button key-button--primary">Compare</button>
        </form>
      )}
      {content}
    </>
  );
}
