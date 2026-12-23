import Link from 'next/link';

/**
 * Shared footer rendered across public tour pages.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p className="footer-note">
          Eedhal Trust (Eethal Trust) &bull; Restoring ancient dilapidated
          temples (Sidhalamadaindha Kovilgal Meetka) and serving Daily
          Annadhanam to 100+ people. Mon&ndash;Sun, 7:00 AM &ndash; 8:00 PM IST.
        </p>
        <nav aria-label="Footer Navigation" className="footer-links">
          <Link href="/#visit-map">Visit Map</Link>
          <Link href="/give">Give</Link>
          <Link href="/work">Our Work</Link>
          <Link href="/accounts">Accounts</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/admin">Admin Portal</Link>
          <Link href="/api/health" prefetch={false}>
            Service Health
          </Link>
        </nav>
      </div>
    </footer>
  );
}
