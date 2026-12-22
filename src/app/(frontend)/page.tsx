import Link from 'next/link';

interface SevaInitiative {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
}

const SEVA_INITIATIVES: readonly SevaInitiative[] = [
  {
    id: 'temple-restoration',
    title: 'Sidhalamadaindha Kovilgal Meetka',
    summary:
      'Preserving and renovating dilapidated heritage temples through structural restoration, Sanctum upkeep, and sacred community revival.',
  },
  {
    id: 'daily-annadhanam',
    title: 'Daily Annadhanam (100+ Lives)',
    summary:
      'Preparing and serving freshly cooked, nutritious sacred meals every single day to over one hundred devotees, elders, and people in need.',
  },
  {
    id: 'transparent-stewardship',
    title: 'Transparent Trust Stewardship',
    summary:
      'Maintaining verifiable records of restoration milestones, daily Annadhanam service, and donor contributions for public accountability.',
  },
];

export default function HomePage() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <div className="brand-group">
            <span className="brand-mark" aria-hidden="true">
              ET
            </span>
            <div>
              <strong className="brand-title">Eedhal Trust</strong>
              <span className="brand-subtitle">
                Sidhalamadaindha Kovilgal Meetka &bull; Daily Annadhanam
              </span>
            </div>
          </div>

          <nav className="nav-links" aria-label="Primary Navigation">
            <a href="#initiatives">Seva Initiatives</a>
            <Link href="/admin">Admin Portal</Link>
            <Link href="/api/health" prefetch={false}>
              Service Health
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="container stack-lg">
        <section className="hero stack-md" aria-labelledby="trust-heading">
          <span className="badge">
            Sidhalamadaindha Kovilgal Meetka &bull; Daily Annadhanam (100+ People)
          </span>
          <h1 id="trust-heading">
            Restoring Sacred Heritage Temples &amp; Serving Daily Annadhanam
          </h1>
          <p className="lead">
            Eedhal Trust is committed to rescuing dilapidated temples
            (Sidhalamadaindha Kovilgal Meetka) and providing dignified, daily
            Annadhanam meals to more than 100 people every day.
          </p>
          <div className="actions">
            <Link href="/admin" className="btn btn-primary">
              Open Admin Portal
            </Link>
            <Link href="/api/health" prefetch={false} className="btn btn-secondary">
              Check API Health
            </Link>
          </div>
        </section>

        <section id="initiatives" aria-labelledby="initiatives-heading">
          <h2 id="initiatives-heading" className="section-heading">
            Core Seva Initiatives
          </h2>
          <p className="section-intro">
            Foundational pillars guiding temple restoration and daily community
            nourishment across the trust.
          </p>

          <div className="card-grid">
            {SEVA_INITIATIVES.map((initiative) => (
              <article key={initiative.id} className="card">
                <h3>{initiative.title}</h3>
                <p>{initiative.summary}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            Eedhal Trust &mdash; Sidhalamadaindha Kovilgal Meetka &amp; Daily
            Annadhanam
          </span>
          <span>
            <Link href="/admin">CMS Admin</Link> &middot;{' '}
            <Link href="/api/health" prefetch={false}>
              /api/health
            </Link>
          </span>
        </div>
      </footer>
    </>
  );
}
