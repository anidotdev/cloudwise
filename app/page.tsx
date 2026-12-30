import type { Metadata } from "next";
import { TEMPLATES } from "@/lib/config";
import { estimate } from "@/lib/estimate";
import { HomeConsole } from "./HomeConsole";
import "./home.css";

export const metadata: Metadata = {
  title: "CloudWise — Know your cloud bill before you pay it.",
  description:
    "Load a traffic curve, compare five cloud pricing options and see the cheapest eligible plan and 24-hour scaling before you commit.",
};

export default function Home() {
  const demos = TEMPLATES.map((template) => ({
    template,
    result: estimate(template.input),
  }));

  return <HomeConsole demos={demos} />;
}
