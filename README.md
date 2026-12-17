# Centrix The Station, KLCC

[![Astro 5](https://img.shields.io/badge/Astro-5-5729A8)](https://astro.build/) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6) ![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020) ![D1 SQLite](https://img.shields.io/badge/D1-SQLite-10373B) ![Resend](https://img.shields.io/badge/Resend-111111)

A property landing page where visitors can explore floor plans, view facilities and enquire about a unit. The Astro endpoint saves each valid enquiry to Cloudflare D1 before sending the site owner an email through Resend.

**[Open the live demo](https://centrixklcc.nurarinaqistinah.workers.dev/)** · [Browse the page source](src/pages/index.astro) · [Review the API](src/pages/api/inquiries.ts)

> The demo form writes to a live database and sends an email. Please use fictional contact details for testing.

![Centrix property visual used in the homepage hero](public/images/centrix-hero.webp)

## My contributions

- Used AI-assisted development tools to customise an existing Webflow template and adapt it into an Astro-based website.
- Configured Cloudflare services, database bindings and environment secrets.
- Managed GitHub pull requests and monitored automated deployments.
- Conducted manual responsive and functional testing across different screen sizes.
- Verified enquiry submissions through database queries and email notification delivery.

## Development Approach

This project was completed using AI-assisted development tools, including Codex and ChatGPT, for code generation, implementation and troubleshooting. My involvement focused on customization, configuration, deployment, testing and verification.

## How an enquiry works

```mermaid
flowchart TD
  A[Visitor submits the form] --> B[POST /api/inquiries]
  B --> C{Valid fields and consent?}
  C -->|No| D[400 • Show an error]
  C -->|Yes| E[Save enquiry to D1]
  E -->|Save failed| F[500 or 503 • Show an error]
  E -->|Saved| G[Attempt owner notification if configured]
  G --> H[201 • Confirm receipt to visitor]
```

A successful response means the enquiry was saved. If Resend rejects the request or times out, the Worker logs the outcome. The visitor still sees a confirmation, so they have no reason to submit the same enquiry twice.

| Layer | Implementation |
| --- | --- |
| Interface | Astro 5, HTML, CSS and client-side JavaScript. The mobile menu collapses at 991 px and form fields stack at 479 px. |
| API | [TypeScript handler](src/pages/api/inquiries.ts) checks required fields, email format and consent, trims inputs and normalises email addresses. |
| Storage | [D1 migration](migrations/0001_create_inquiries.sql) defines the SQLite table and indexes. Each enquiry starts with a UUID, a consent timestamp and a status of `new`. Campaign parameters are recorded when available in the referring URL. |
| Deployment | [Astro Cloudflare adapter](astro.config.mjs) and [Wrangler bindings](wrangler.toml) connect Workers to static assets and D1. |

## Email preview

The owner receives an HTML email with a plain-text fallback. The example below uses fictional details. The timestamp uses Malaysia time.

> **CENTRIX KLCC**  
> **New property enquiry**  
> 17 Dec 2026, 10:30 am MYT
>
> **Interested in** · 3-Bedroom Unit  
> **Contact** · Ms Alex Tan  
> **Email** · alex@example.com  
> **Phone** · +60 00 000 0000  
> **Residence** · Malaysia
>
> Could I arrange a viewing this Saturday and see the floor plan?

The visitor's email is a contact field. Only the configured recipient receives the notification.

## Run locally

Use Node.js 22.12+ and npm. From the repository root, install dependencies and apply the migration to local D1 storage.

```sh
npm ci
npx wrangler d1 migrations apply centrixklcc-db --local
npm run dev
```

Open the local URL printed by Astro. To check the production build separately, run `npm run build`.

For an optional email test, configure these variables in your local Workers environment. Keep secrets out of Git. If you use a local `.dev.vars` file, exclude it in `.git/info/exclude` before adding keys. For deployment, configure your own D1 binding and Worker secrets.

| Setting | Purpose |
| --- | --- |
| `DB` | Required D1 binding for submissions |
| `RESEND_API_KEY` | Server-side Resend key for notifications |
| `INQUIRY_RECIPIENT_EMAIL` | Owner inbox. Use your Resend account email with the test sender. |
| `FORM_FROM_EMAIL` | Optional sender override. Defaults to `onboarding@resend.dev`. |

## Verification

| Check | Evidence |
| --- | --- |
| Navigation and responsive layout | Manually checked on mobile, tablet and desktop by the project owner |
| Invalid email, missing fields and unchecked consent | Local handler tests returned HTTP 400 |
| Valid submission | A test record appeared in the deployed D1 database and the owner received the notification |
| Email layout | HTML template inspected in desktop Gmail |
| Notification failures | Simulated rejection, timeout and missing configuration preserved the saved enquiry |

## Scope and attribution

This portfolio adaptation uses the **Orrivo** Webflow template by RedDevs. See the [template asset credits](license.html) and [Webflow licensing terms](https://templates.webflow.com/template-licenses). The original template and third-party assets remain subject to their respective licences.

The homepage content lives in Astro. Payload CMS configuration is experimental. The deployed enquiry flow runs independently of the CMS.
