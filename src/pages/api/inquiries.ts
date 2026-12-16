import type { APIRoute } from 'astro'

type WorkerEnv = {
  DB?: D1DatabaseLike
  RESEND_API_KEY?: string
  INQUIRY_RECIPIENT_EMAIL?: string
  FORM_FROM_EMAIL?: string
}

type D1DatabaseLike = {
  prepare: (query: string) => {
    bind: (...values: unknown[]) => { run: () => Promise<unknown> }
  }
}

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })

const clean = (value: FormDataEntryValue | null, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : ''

const escapeHtml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

function inquiryEmail(name: string, email: string, phone: string, country: string, unit: string, message: string, now: string) {
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(now)) + ' MYT'
  const details = [['Email', email], ['Phone', phone], ['Residence', country]]
  const note = message || 'No message provided.'
  const text = ['Centrix KLCC — New enquiry', date, '', name, unit, ...details.map(row => row.join(': ')), '', 'Message', note].join('\n')
  const label = 'font:bold 11px/18px Arial,sans-serif;letter-spacing:1.5px;color:#306c68'
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#eef2f1">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:18px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;table-layout:fixed;background:#fff;color:#15373a;font:15px/23px Arial,sans-serif;text-align:left;word-break:break-word;overflow-wrap:anywhere">
<tr><td style="background:#10373b;padding:24px;border-top:4px solid #cda96a">
<div style="color:#f0d59f;font:bold 12px/18px Arial,sans-serif;letter-spacing:3px">CENTRIX KLCC</div>
<h1 style="font:normal 29px/36px Georgia,serif;color:#fff;margin:12px 0 4px">New property enquiry</h1>
<div style="color:#c3dcda;font-size:13px">${date}</div></td></tr>
<tr><td style="padding:24px">
<div style="${label}">INTERESTED IN</div>
<div style="font:bold 20px/28px Arial,sans-serif;margin:3px 0 20px">${escapeHtml(unit)}</div>
<div style="${label}">CONTACT</div>
<div style="font:bold 17px/25px Arial,sans-serif;margin:4px 0 10px">${escapeHtml(name)}</div>
${details.map(([key, value]) => `<div style="padding:8px 0;border-top:1px solid #dfe8e6"><span style="display:inline-block;width:90px;color:#526b6b;font-size:13px">${key}</span> <span style="word-break:break-all">${escapeHtml(value)}</span></div>`).join('')}
<div style="margin-top:16px;background:#f1f6f4;padding:16px;border-left:3px solid #cda96a"><div style="${label};margin-bottom:5px">MESSAGE</div>${escapeHtml(note).replace(/\r?\n/g, '<br>')}</div>
</td></tr></table></td></tr></table></body></html>`
  return { text, html }
}

export const POST: APIRoute = async ({ request, locals }) => {
  let form: FormData

  try {
    form = await request.formData()
  } catch {
    return json({ ok: false, error: 'Invalid form submission' }, 400)
  }

  const title = clean(form.get('Title'), 40)
  const name = clean(form.get('name'), 150)
  const contactNumber = clean(form.get('ContactNumber'), 50)
  const email = clean(form.get('Email'), 254).toLowerCase()
  const countryOfResidence = clean(form.get('CountryOfResidence'), 100)
  const interestedType = clean(form.get('InterestedType'), 80)
  const message = clean(form.get('Message'), 4000)
  const termsAccepted = form.get('TermsAccepted') === 'Accepted'

  if (!title || !name || !contactNumber || !email || !countryOfResidence || !interestedType || !termsAccepted) {
    return json({ ok: false, error: 'Missing required fields' }, 400)
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'Invalid email address' }, 400)
  }

  const env = (locals as { runtime?: { env?: WorkerEnv } }).runtime?.env
  const db = env?.DB
  if (!db) {
    console.error('The DB binding is unavailable')
    return json({ ok: false, error: 'Unable to save inquiry' }, 503)
  }

  const now = new Date().toISOString()
  const sourcePage = request.headers.get('Referer')?.slice(0, 1000) || ''
  let sourceUrl: URL | undefined

  try {
    sourceUrl = sourcePage ? new URL(sourcePage) : undefined
  } catch {
    sourceUrl = undefined
  }

  try {
    await db
      .prepare(`
        INSERT INTO inquiries (
          id, title, name, contact_number, email, country_of_residence,
          interested_type, message, terms_accepted, consented_at, status,
          source_page, utm_source, utm_medium, utm_campaign, gclid, fbclid,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
        crypto.randomUUID(), title, name, contactNumber, email, countryOfResidence,
        interestedType, message || null, 1, now, 'new', sourcePage || null,
        sourceUrl?.searchParams.get('utm_source')?.slice(0, 200) || null,
        sourceUrl?.searchParams.get('utm_medium')?.slice(0, 200) || null,
        sourceUrl?.searchParams.get('utm_campaign')?.slice(0, 200) || null,
        sourceUrl?.searchParams.get('gclid')?.slice(0, 300) || null,
        sourceUrl?.searchParams.get('fbclid')?.slice(0, 300) || null,
        now, now,
      )
      .run()
  } catch (error) {
    console.error('Inquiry database insert failed', error)
    return json({ ok: false, error: 'Unable to save inquiry' }, 500)
  }

  // The inquiry is already saved. A notification failure must not trigger duplicate submissions.
  const recipient = env.INQUIRY_RECIPIENT_EMAIL?.trim()
  const apiKey = env.RESEND_API_KEY?.trim()
  if (apiKey && recipient) {
    try {
      const notification = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.FORM_FROM_EMAIL?.trim() || 'Centrix <onboarding@resend.dev>',
          to: [recipient],
          subject: 'New Centrix landing page inquiry',
          ...inquiryEmail([title, name].join(' '), email, contactNumber, countryOfResidence, interestedType, message, now),
        }),
      })
      if (!notification.ok) {
        console.error('Resend rejected inquiry notification', notification.status)
      } else {
        console.info('Resend accepted inquiry notification')
      }
    } catch {
      console.error('Inquiry notification timed out or failed')
    }
  } else {
    console.warn('Inquiry notification skipped: missing Resend configuration')
  }

  return json({ ok: true }, 201)
}
