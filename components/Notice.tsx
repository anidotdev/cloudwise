import type { ReactNode } from "react";

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel notice-panel">
      <p className="label">Notice</p>
      <h2 className="panel-title">{title}</h2>
      <div className="notice-body">{children}</div>
    </section>
  );
}
