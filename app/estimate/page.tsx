import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { EstimateForm } from "./EstimateForm";

export const metadata: Metadata = {
  title: "Estimate — CloudWise",
  description: "Compare monthly cloud costs and get a service and deployment recommendation.",
};

export default function EstimatePage() {
  return (
    <>
      <SiteHeader current="estimate" />
      <main className="page-shell">
        <header className="page-intro">
          <p className="label">Estimator / 01</p>
          <h1>Build your estimate</h1>
          <p className="page-lead">
            Load a template or enter your own traffic. CloudWise prices five options,
            recommends a service and deployment model, and marks the cheapest eligible plan.
          </p>
        </header>
        <EstimateForm />
      </main>
    </>
  );
}
