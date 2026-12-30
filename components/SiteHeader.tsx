import Link from "next/link";

type Section = "estimate" | "compare" | "rules";

export function SiteHeader({ current }: { current: Section }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand" aria-label="CloudWise home">
          <span className="brand-lamp" aria-hidden="true" />
          CloudWise
        </Link>
        <nav className="site-nav" aria-label="Primary">
          <Link
            href="/estimate"
            className={current === "estimate" ? "is-current" : undefined}
            aria-current={current === "estimate" ? "page" : undefined}
          >
            Estimate
          </Link>
          <Link
            href="/compare"
            className={current === "compare" ? "is-current" : undefined}
            aria-current={current === "compare" ? "page" : undefined}
          >
            Compare
          </Link>
          <Link
            href="/how-we-decide"
            className={current === "rules" ? "is-current" : undefined}
            aria-current={current === "rules" ? "page" : undefined}
          >
            How we decide
          </Link>
        </nav>
      </div>
    </header>
  );
}
