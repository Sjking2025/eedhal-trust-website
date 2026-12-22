import Link from 'next/link';

export interface SiteHeaderProps {
  /** Base route context (`/` uses in-page anchors; standalone pages use `/#...`). */
  visitMapHref?: string;
}

/**
 * Persistent site header rendered across the guided tour homepage and standalone `/visit/{stop}` pages.
 */
export function SiteHeader({ visitMapHref = '#visit-map' }: SiteHeaderProps) {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" className="brand-group">
            <span className="brand-mark" aria-hidden="true">
              ET
            </span>
            <span>
              <strong className="brand-title">Eedhal Trust</strong>
              <span className="brand-subtitle">
                Sidhalamadaindha Kovilgal Meetka &bull; Daily Annadhanam
              </span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Primary Navigation">
            <a href={visitMapHref} className="tour-nav-link">
              Visit Map
            </a>
            <a href="tel:+919800000000" className="tour-nav-link">
              Call Trust
            </a>
            <Link href="/give" className="btn btn-primary">
              Give
            </Link>
            <Link href="/admin" className="tour-nav-link">
              Admin Portal
            </Link>
            <Link href="/api/health" prefetch={false} className="tour-nav-link">
              Service Health
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
