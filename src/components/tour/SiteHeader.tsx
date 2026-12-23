import Link from 'next/link';

export interface SiteHeaderProps {
  /** Base route context (`/` uses in-page anchors; standalone pages use `/#...`). */
  visitMapHref?: string;
  /** Quick anchor for the one-screen "I am in a hurry" summary. */
  hurryHref?: string;
}

/**
 * Minimal translucent floating header built with EMC capsule links and Split-Arrow Give CTA
 * so the opening film frame stays open and unobstructed.
 */
export function SiteHeader({
  visitMapHref = '#visit-map',
  hurryHref = '#hurry-summary',
}: SiteHeaderProps) {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header
        className="site-header"
        data-site-header
        data-scrolled="false"
      >
        <div className="container header-inner">
          <Link href="/" className="brand-group">
            <span className="brand-mark" aria-hidden="true">
              EA
            </span>
            <span>
              <strong className="brand-title">Eedhal Trust</strong>
              <span className="brand-subtitle">
                Eedhal Arakkattalai &bull; Sidhalamadaindha Kovilgal Meetka
              </span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Primary Navigation">
            <a href={hurryHref} className="tour-nav-link tour-hurry-link">
              I am in a hurry
            </a>
            <a href={visitMapHref} className="tour-nav-link">
              Visit Map
            </a>
            <a href="tel:+919800000000" className="tour-nav-link">
              Call Trust
            </a>
            <Link href="/admin" className="tour-nav-link">
              Admin Portal
            </Link>
            <Link href="/api/health" prefetch={false} className="tour-nav-link">
              Service Health
            </Link>
            <Link href="/give" className="btn btn-primary btn-split">
              <span>Give</span>
              <span className="btn-arrow-chip" aria-hidden="true">
                &rarr;
              </span>
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
