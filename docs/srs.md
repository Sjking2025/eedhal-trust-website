# Software Requirements Specification: Eethal Trust (Eedhal Trust) Website

## 1. Introduction

### 1.1 Purpose
Define the complete functional, technical, compliance, and quality requirements for the **Eethal Trust** donation and transparency web platform so it can be broken into milestones and engineering issues.

### 1.2 Scope
- **In scope (v1 launch — 16 weeks, domestic donations first):**
  - 8-stop guided tour homepage (`/`) and standalone stop pages (`/visit/{stop}`), work/activity pages (`/work`), photo/video galleries (`/gallery`, `/videos`), transparency ledger & private donor journey pages (`/accounts`, `/j/{token}`), donation flows (`/give`, `/give/bank-upi`, `/give/abroad`, `/give/thank-you`), passwordless donor portal (`/my-giving`), sponsors (`/partners`), trust documents (`/about`, `/documents`), enquiries (`/contact`), legal/compliance policies (`/policies/{name}`), and phone-friendly staff admin (`/admin`).
  - Domestic payment gateway integration (UPI, cards, net banking), manual bank/UPI transfer matching, Section 133 / Form 114 (80G) instant Pre-ARN receipt PDFs + Form 113 CSV export + bulk Form 114 import, append-only double-entry FIFO fund ledger, server-side social feed sync (Instagram, Facebook Page, YouTube), consent-gated media galleries, accessible sponsor marquee, and automated multi-channel enquiries (Email + WhatsApp).
- **Out of scope for v1 (quoted/scheduled for Later):**
  - Foreign contributions & FCRA payment routing (disabled at launch until FCRA registration + SBI New Delhi Main Branch account are supplied).
  - Monthly recurring donations via UPI Autopay / card mandates (`DON-18`).
  - Gifts in memory or honour with message cards (`DON-19`).
  - Direct Tally accounting integration (v1 provides CSV/Excel export in Tally-importable format).
  - Missed-call / call-log telephony integration (`ENQ-11`).
  - X and LinkedIn social feeds, and additional regional languages beyond the agreed launch set.

### 1.3 Problem Statement
Generic charity landing pages rely on stock imagery, unverified counters, and immediate donation pop-ups, which fail to establish trust with Indian mobile donors, CSR teams, and returning contributors. Eethal Trust needs a verifiable digital equivalent of an in-person visit—showing its real work (*Sidhalamadaindha Kovilgal Meetka* temple restoration, daily *Annadhanam* for 100+ people, *Nithya Deepam*, and *Uzhavara Pani*), real consented stories, and auditable rupee-by-rupee ledger tracking—while automating statutory 2026 Indian tax receipts and compliance.

### 1.4 Definitions & Acronyms
- **Pre-ARN:** Pre-acknowledgement number generated in batches (up to 1,000) on the Indian Income Tax portal for same-minute Form 114 certificates.
- **Form 113 / Form 114:** Yearly donation statement (replacing Form 10BD) and donor tax deduction certificate (replacing Form 10BE) under Sections 133 and 354 of the Income-tax Act, 2025 (effective 1 April 2026).
- **FCRA:** Foreign Contribution (Regulation) Act; governs donations from any foreign citizen (including OCI holders, even in INR).
- **FIFO:** First-In, First-Out allocation rule within each fund (oldest unspent settled donation is allocated to expenses first).
- **Paise:** Integer monetary unit (`1 INR = 100 paise`) used to eliminate floating-point rounding errors.

### 1.5 Intended Audience
Trustees, Chartered Accountant, product/engineering team, security/accessibility auditors, and vendors.

---

## 2. Overall Description

### 2.1 Product Perspective
Replaces the current static/JSON prototype (`server.js`, `data/store.json`) with a single TypeScript full-stack web application (Next.js + Payload CMS v3 + PostgreSQL) supported by a PostgreSQL-backed background worker for PDF rendering, Email/WhatsApp delivery, and social feed sync.

### 2.2 User Roles
| Role | Access | Key Responsibilities |
| --- | --- | --- |
| **First-time Indian Donor** | Public (`/`, `/give`) | Takes guided tour, verifies accounts, donates via UPI/card/net banking, receives Form 114 receipt and journey link |
| **Returning Donor** | Public + OTP (`/my-giving`, `/j/{token}`) | Retrieves past receipts via one-time code, tracks personal donation allocation & evidence |
| **Donor Abroad (NRI / Foreign)** | Public (`/give/abroad`) | Completes citizenship check; routed to domestic methods (NRI personal savings) or clearly blocked/informed if foreign citizen before FCRA |
| **CSR / Institutional Team** | Public (`/documents`, `/partners`, `/contact`) | Downloads trust registrations & audited accounts, submits partnership enquiries |
| **Beneficiary / Local Family** | Public (`/contact`) | Finds verified phone number, hours, address, or submits "Need help" enquiry |
| **Staff — Administrator** | `/admin` (MFA) | Full access; manages users, settings, approves bank/ledger changes (dual control) |
| **Staff — Accounts** | `/admin` (MFA) | Creates ledger entries, matches bank transfers, exports Form 113, issues refunds |
| **Staff — Content** | `/admin` (MFA) | Manages tour stops, media albums, consent records, stories, sponsors, documents |
| **Staff — Enquiries** | `/admin` (MFA) | Manages shared email/WhatsApp enquiry inbox and status |
| **Staff — Auditor** | `/admin` (MFA, read-only) | Views pages, donations, ledger, bank settings, and masked exports |

### 2.3 Key Assumptions & Experience Principles
1. **Real or absent:** No stock photos/videos or AI-generated people; stops without published media are automatically omitted from the tour map and numbering.
2. **Place before claim / Dignity first:** Every stop opens with location, activity, and cost; beneficiaries appear with recorded consent.
3. **Resilient progressive enhancement:** Homepage tour renders complete HTML sections readable with JavaScript disabled; transitions ≤ 400ms (`opacity`/`transform` only) and disabled under `prefers-reduced-motion`.

---

## 3. Functional Requirements

### FR-1: Guided Tour & Public Information Architecture (Stops 1–8)
- **Priority:** High (Launch)
- **Description:** Implement the 8-stop scrolling homepage tour (`/`, deep-linkable `/#{stop}` and standalone `/visit/{stop}`) covering *1. The gate*, *2. The courtyard*, *3. The work rooms*, *4. The people*, *5. The corridor*, *6. Accounts room*, *7. Noticeboard*, and *8. The front desk*, plus a persistent header (trust name, Visit Map, phone number, Give), mobile bottom bar (Previous, Stop, Next, Give — hidden when keyboard open or on `/give`), "I am in a hurry" summary view, and Quick Menu (`/work`, `/gallery`, `/videos`, `/accounts`, `/documents`, `/contact`, `/policies/{name}`).
- **Acceptance Criteria:**
  1. Disabling JavaScript renders all published tour stops, navigation links, text, and fallback stills completely and readably in the browser.
  2. Unpublishing a stop in the CMS automatically removes it from the Visit Map, mobile bar, and stop numbering on the next page render without broken links.
  3. Returning within 30 days offers a "Continue from {stop}" prompt based on local device storage; clicking "I am in a hurry" jumps to a single-screen summary containing registrations, latest ledger entry, and `/give`.

### FR-2: Donation Flow & Citizenship Gating (`DON-01`–`DON-17`)
- **Priority:** High (Launch)
- **Description:** 3-step responsive donation form (`/give`) with configurable presets per fund, citizenship declaration before payment (`DON-04`), field validation (including PAN `AAAAA9999A`), optional public anonymity (`DON-06`), server-side order creation (`DON-08`), hosted gateway checkout (`DON-07`), idempotent webhook verification (`DON-09`, `DON-10`), pending recheck schedule (`DON-11`), manual bank/UPI transfer page with "I have paid" submission (`DON-13`–`DON-16`), and staff-initiated refunds with automatic receipt cancellation and ledger reversal (`DON-17`).
- **Acceptance Criteria:**
  1. In a simulated test suite of 100 payments across UPI, card, and net banking—including 20 duplicate webhooks and 10 delayed webhooks—exactly 1 donation record and 1 receipt are created per unique successful payment, and 0 orders accept client-supplied amounts/statuses.
  2. Answering "No" to Indian citizenship before FCRA is enabled blocks payment submission, creates 0 payment orders, and displays a clear legal explanation plus a contact link.
  3. Submitting `/give` on a 360px viewport completes with zero horizontal overflow, retains all form fields on payment failure (`DON-12`), and allows switching payment methods without re-entering donor details.

### FR-3: 80G / Section 133 Tax Receipts & Form 113/114 Pipeline (`TAX-01`–`TAX-15`)
- **Priority:** High (Launch)
- **Description:** On donation confirmation, evaluate eligibility (`TAX-01`), atomically allocate the next unused Pre-ARN inside the same database transaction (`TAX-02`), generate gap-free series receipt numbers (`EET/2026-27/D/000123`) (`TAX-04`), render an A4 selectable-text PDF < 300 KB with QR verification code (`TAX-05`, `TAX-06`), deliver via Email (always) and WhatsApp (opt-in only) with retry backoff (`TAX-07`–`TAX-09`), manage Pre-ARN pool alerts (`TAX-10`, `TAX-11`), export Form 113 CSVs split at 25,000 rows (`TAX-12`), bulk-import/send Form 114 PDFs (`TAX-13`), and handle cancellations/reissues (`TAX-14`, `TAX-15`).
- **Acceptance Criteria:**
  1. Under a load test of 200 simulated eligible donations in 10 minutes, 0 Pre-ARNs or receipt numbers are duplicated or skipped, 100% of generated PDFs are < 300 KB with selectable text and valid verification QR URLs, and ≥ 98% of receipt emails dispatch within 5 minutes.
  2. When the Pre-ARN pool reaches 0, eligible donations receive a plain receipt stating the tax certificate will follow, and queued certificates automatically generate and dispatch once staff import a new Pre-ARN batch.
  3. Opening the receipt QR verification URL displays only receipt number, date, amount, status, and masked donor name (`ABXXXXXX4F` / masked string), exposing 0 contact details or full tax IDs.

### FR-4: Append-Only Double-Entry Transparency Ledger & Donor Journeys (`LED-01`–`LED-13`)
- **Priority:** High (Launch)
- **Description:** Store all monetary values as integer paise + currency code (`LED-02`) in an append-only double-entry ledger (`LED-01`, `LED-03`) tracking five states (*Received → Settled → Allocated → Spent → Evidenced*) using per-fund FIFO allocation. Expose public fund pages with masked bills and CSV export (`LED-04`, `LED-09`, `LED-10`, `LED-13`), Stop 6 animated real-donation walkthrough (`LED-06`), unguessable unindexed donor journey links `/j/{token}` (`LED-05`), max-monthly completion updates (`LED-07`), nightly bank reconciliation alerts (`LED-08`), approximate multi-currency display (`LED-12`), and strict schema/ledger isolation for future FCRA funds (`LED-11`).
- **Acceptance Criteria:**
  1. For any expense record, a query returns the exact list of contributing donations summing to the exact paisa; for any settled donation, a query returns all expenses and remaining unspent balance summing to the exact settled paisa.
  2. Direct mutation or deletion of posted ledger rows is blocked at application and database levels; corrections create reversing entries visible publicly with a reason.
  3. Publicly uploaded expense bills automatically strip/mask phone numbers, bank accounts, signatures, and beneficiary names before publication (`LED-09`), and funds with no activity for 30 days automatically display a staleness notice (`LED-10`).

### FR-5: Server-Side Social Feed Sync (`SOC-01`–`SOC-09`)
- **Priority:** Medium (Launch)
- **Description:** Background worker polls Instagram Platform API, Facebook Pages API, and YouTube Data API every 10–15 minutes (`SOC-01`, `SOC-02`), normalizes posts, caches resized images locally (`SOC-03`), filters out `#noweb` (`SOC-05`), syncs edits/deletions within 24 hours (`SOC-06`), retains cached posts with 6-hour alerting on platform outage (`SOC-07`), auto-renews tokens ≥ 10 days before expiry (`SOC-08`), and renders 6 posts (mobile) / 9 posts (desktop) on Stop 7 (`SOC-09`).
- **Acceptance Criteria:**
  1. A newly published test post on Instagram, Facebook, or YouTube appears on Stop 7 within 15 minutes, a post tagged `#noweb` never appears, and a deleted source post disappears within 24 hours.
  2. Blocking all external social domains (`instagram.com`, `facebook.com`, `youtube.com`) in the browser results in 0 failed network requests from the visitor's browser and full rendering of cached Noticeboard posts.

### FR-6: Consent-Gated Media Galleries & Video Room (`MED-01`–`MED-10`)
- **Priority:** High (Launch)
- **Description:** Activity-linked photo/video albums supporting resumable bulk upload up to 100 photos × 25 MB (`MED-03`), EXIF/GPS stripping on public derivatives (`MED-04`), AVIF/WebP generation at 400/800/1200/2000 px with focal-point crop (`MED-05`, `MED-10`), accessible full-screen lightbox (`MED-06`), tap-to-load privacy-enhanced YouTube + ≤ 3 MB local clips (`MED-07`, `MED-08`), mandatory alt text and consent gating (`MED-01`, `MED-02`), and 1-hour global cache purge on consent withdrawal (`MED-09`).
- **Acceptance Criteria:**
  1. Attempting to publish any photo or video without non-empty alt text or with `consent_status != recorded` is rejected by both Admin UI and API.
  2. Uploading 100 images with one simulated network interruption resumes cleanly without data loss, strips GPS/device EXIF from all public AVIF/WebP variants, and withdrawing consent removes the item from all public pages and CDN caches within 60 minutes.

### FR-7: Accessible Sponsor Marquee (`SPO-01`–`SPO-08`)
- **Priority:** Medium (Launch)
- **Description:** Continuous ~40 px/s horizontal sponsor logo strip on Stop 7 and `/partners` (never on `/give`) with pause on hover/focus/tap and visible pause button (`SPO-01`, `SPO-02`), static wrapped grid under `prefers-reduced-motion` or `< 6` logos (`SPO-03`, `SPO-04`), automatic date-based expiry (`SPO-06`), and single-read screen-reader semantics with `rel="sponsored noopener"` (`SPO-07`).
- **Acceptance Criteria:**
  1. Tested with 3, 6, and 40 logos across desktop and mobile, fewer than 6 logos renders statically without duplication, ≥ 6 logos loops seamlessly without visual jumps, and screen readers announce each sponsor exactly once.
  2. Any sponsor whose `end_date` is before the current date is excluded from Stop 7 and `/partners` within 24 hours without manual intervention.

### FR-8: Automated Enquiries & Shared WhatsApp/Email Inbox (`ENQ-01`–`ENQ-11`)
- **Priority:** High (Launch)
- **Description:** Central phone setting (`ENQ-01`), categorized enquiry form (`ENQ-02`), automated < 2 min Email/opt-in WhatsApp acknowledgements localized by topic, language, and office hours (`ENQ-03`, `ENQ-04`), self-service OTP link for receipt enquiries without exposing donor PII (`ENQ-05`), immediate escalation of "Need help" enquiries to a named staff owner without automation-only closure (`ENQ-06`), shared inbox for web + inbound WhatsApp (`ENQ-07`, `ENQ-09`), SLA reminders at 24h/48h (`ENQ-08`), and non-puzzle spam protection (`ENQ-10`).
- **Acceptance Criteria:**
  1. Across 50 simulated enquiries spanning all 6 topics and office/closed hours, 99% receive the matching localized acknowledgement with reference ID within 2 minutes, with 0 duplicate sends.
  2. Submitting a "Need help" enquiry bypasses automated resolution, assigns directly to the configured named staff member, and triggers reminders if still open after 24 working hours (owner) and 48 working hours (administrator).

### FR-9: Passwordless Donor Portal (`/my-giving`)
- **Priority:** Medium (Launch)
- **Description:** Allow returning donors to enter their email or phone, verify a rate-limited one-time code, and view/download past receipts and fund journey links without maintaining passwords.
- **Acceptance Criteria:**
  1. Entering a verified donor email/phone issues a time-limited OTP; valid OTP verification displays only that donor's confirmed donations, signed 15-minute PDF links, and journey URLs.
  2. Exceeding OTP request or verification rate limits throttles further attempts and logs an audit/abuse event.

### FR-10: Staff Admin Panel, Dual-Control Approvals & Reconciliation
- **Priority:** High (Launch)
- **Description:** Phone-usable (360px+) Payload CMS / Admin workspace secured with mandatory MFA and 5-role RBAC (`Administrator`, `Accounts`, `Content`, `Enquiries`, `Auditor`), providing modules for Today dashboard, Tour editor, Media, Donations, Receipts, Ledger, Sponsors, Social, Enquiries, Documents, Settings, and Users/Audit. Includes dual-person approval for bank/UPI changes (with trustee email notification) and ledger approvals (`DON-15`), CSV/Excel bank statement auto-matching, draft/preview/version history, 30-day content bin (no financial deletes), expiry alerts (90/30/7 days), and Tally-compatible monthly exports.
- **Acceptance Criteria:**
  1. A user cannot approve their own ledger entry or bank/UPI detail change; changing bank/UPI details requires a second `Administrator` approval and dispatches an email alert to all configured trustees.
  2. Importing a bank statement CSV/Excel proposes exact UTR matches and amount+date matches for one-tap approval, creating donation, receipt, and ledger records atomically while placing unmatched credits without donor info into "Donor unknown" with no tax certificate.

---

## 4. Technical Stack

| Layer | Choice | Rationale |
| --- | --- | --- |
| **Language** | TypeScript (strict) | End-to-end type safety across UI, API, ledger math, and CMS schemas |
| **Web & Admin Framework** | **Next.js (App Router, pinned `15.4.11+` / `16.4.5+`) + Payload CMS v3** on **Node.js 22 LTS** | SSR/RSC meets ≤ 200 KB homepage JS & SEO targets; Payload v3 embeds natively in Next.js with draft/versioning and RBAC |
| **Database** | **Managed PostgreSQL** (`@payloadcms/db-postgres` / Drizzle ORM) | ACID transactions required for atomic Pre-ARN allocation and double-entry ledger; custom ledger tables isolated via `beforeSchemaInit` / dedicated `ledger` schema with `push: false` |
| **Background Worker** | Separate Node.js worker process reading a PostgreSQL job queue | Decouples slow/retryable work (Chromium PDFs, SES/WhatsApp sends, social sync) from donation webhooks |
| **PDF Generation** | Headless Chromium in worker | Full Tamil + Latin script rendering, selectable text, < 300 KB A4 output |
| **Object Storage** | S3-compatible storage in India (Mumbai/Hyderabad), separate public & private buckets | Data residency, versioned private receipts/IDs with 15-minute signed URLs |
| **Integrations** | Payment gateway behind adapter interface (Razorpay/Cashfree/PayU/CCAvenue), Meta WhatsApp Cloud API, Amazon SES (Mumbai), Instagram/Facebook/YouTube APIs | Trust owns all accounts; gateway adapter allows adding/switching providers without form changes |

---

## 5. Architecture Overview

1. **Public Edge:** CDN + WAF + DDoS protection in front of two stateless Next.js/Payload app instances (India region).
2. **Core Application:** Serves SSR tour/work/ledger/document pages, hosted-checkout donation APIs, signature-verified webhook handlers, and the MFA-protected `/admin` CMS.
3. **Database Layer:** Single Managed PostgreSQL instance (2 vCPU, 4 GB, 50 GB, 14-day PITR) containing Payload collections, isolated double-entry ledger tables (paise integers), Pre-ARN pool, audit logs (8-year retention), and job queue.
4. **Worker Tier:** Independent worker instance consuming the PostgreSQL queue for PDF rendering, Email/WhatsApp delivery + exponential retries, social media polling, and nightly bank-vs-ledger reconciliation.
5. **Storage Tier:** India-region S3 buckets—public media (AVIF/WebP derivatives, short clips) and private encrypted bucket (originals, PAN/ID documents, Form 114 PDFs, signed 15-minute access).

---

## 6. Non-Functional Requirements

- **Design Load:** Launch baseline 20,000 visits/mo, 1,000 donations/mo, 10 peak donations/min; must scale to 200,000 visits/mo, 10,000 donations/mo, 50 peak donations/min, 25,000 photos, 25 staff without redesign.
- **Performance:** LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1 (75th percentile, mid-range Android on 4G); homepage ≤ 1.2 MB total / ≤ 200 KB compressed JS; `/give` ≤ 400 KB before gateway script; donation API p95 ≤ 500ms (excluding gateway).
- **Mobile & Browser Compatibility:** 360px-first layout, ≥ 44×44 px tap targets, tested on Chrome Android, iOS Safari, Samsung Internet, desktop browsers, and WhatsApp/Instagram/Facebook in-app browsers (including UPI app switching).
- **Accessibility:** WCAG 2.2 Level AA across all public pages and daily admin workflows; full keyboard, TalkBack, VoiceOver, and NVDA navigation; independent audit with 0 open critical/serious issues before launch.
- **Security & Compliance:** OWASP ASVS Level 2; PCI SAQ-A (hosted checkout only); TLS 1.2+, HSTS, strict CSP (isolated policy on `/give`); MFA + 30-min idle timeout for staff; field-level encryption for PAN/passport IDs with logged unmasking; 8-year append-only audit log; 180-day India system log retention + CERT-In 6-hour incident response plan; DPDP Act consent versioning & DSAR support; Juvenile Justice Act §74 child safeguarding.
- **Reliability & Recovery:** 99.9% monthly availability; RPO 5 min (donations/ledger) / 24h (media); RTO 4h with rehearsed restores before launch and semi-annually; graceful degradation (gateway down → bank/UPI fallback; WhatsApp down → email continues; social API down → cached posts remain).
- **Privacy & SEO:** Server-rendered URLs, `NGO`/`DonateAction`/`VideoObject`/`ImageObject`/`BreadcrumbList`/`FAQPage` JSON-LD, XML sitemaps (excluding `/j/`, `/my-giving`, `/admin`, receipts), privacy-first analytics with zero cross-site/ad pixels on `/give`, `/j/`, `/my-giving`, or receipts.

---

## 7. Constraints

- **Data Residency:** Application, database, object storage, backups, and 180-day security logs must reside in India (Mumbai or Hyderabad).
- **Account Ownership:** Domain, cloud, gateway, Meta/WhatsApp, SES, and social developer apps must be owned by Eethal Trust from day one.
- **Statutory Separation:** Foreign contributions (FCRA) must never share bank accounts, receipt series, ledger funds, or totals with domestic donations.
- **Budget & Timeline:** Target 16-week delivery (with optional Week 12 / Week 16 phased release if timelines tighten) and 185–270 person-day planning envelope.

---

## 8. Open Questions (Client Prerequisites to Confirm During Discovery)

1. **Brand Name Consistency:** Standardize official spelling across domain, receipts, and copy (**"Eethal Trust"** vs **"Eedhal Trust"**).
2. **FCRA & 80G Validity:** Confirm FCRA status (assumed none at launch) and provide valid 12A/80G (Section 354/133) orders + Pre-ARN portal access by Week 2.
3. **Chartered Accountant Sign-Offs:** Confirm per-donation certificate issuance, FIFO ("oldest unspent donation used first") ledger rule, running-cost percentage display, and public bill masking threshold (recommended: masked bills > ₹5,000, summaries ≤ ₹5,000).
4. **Trust Content & Operational Inputs:** Supply 60+ original photos & 5+ videos (Week 6), official unchanging phone/WhatsApp number (Week 2), trust bank/UPI QR details (Week 4), launch language list (recommended: English + Tamil), and named staff for dual-control approvals.
5. **Payment Gateway & Fee Option:** Confirm selected domestic gateway charity pricing and whether donors get an unticked "cover gateway fee" checkbox.
