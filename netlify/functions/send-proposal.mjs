// ============================================================================
// POST /.netlify/functions/send-proposal
// Called twice by src/client/ClientQuoteApp.jsx. Always recalculates the
// quote server-side (never trusts browser prices).
//
// step 'lead'  { answers, contact }
//   Contact details are captured BEFORE the client sees a price. Logs the
//   lead, alerts PROPOSAL_NOTIFY, returns { leadId, token }. Review leads
//   (post-construction, >20k sq ft, "Something else") also get a short
//   "we'll reach out" email here — they never see a price.
//
// step 'proposal'  { answers, contact, leadId, token }
//   From the price screen. Builds the PDF for the frequency they picked,
//   emails it to the client, and updates the same lead row to "Quoted".
// ============================================================================

import { computeClientQuote, upcomingStartMonths } from '../../src/lib/calculate.js'
import { CLIENT_QUOTE, COMPANY, POST_CONSTRUCTION } from '../../src/config/pricing.js'
import { buildProposalPdf } from '../lib/proposal-pdf.mjs'
import { QUOTE_TAGS, addQuoteLead, tagQuoteContact } from '../lib/ghl.mjs'
import { quoteStore } from '../lib/proposal-store.mjs'
import {
  acceptUrl, dollars, esc, json, logLead, newLeadId, notifyList, sendEmail, signLead, verifyLead,
} from '../lib/shared.mjs'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const handler = async (event) => {
  // Customer instant quote is off until Marcus reviews it (Netlify env CLIENT_QUOTE_ENABLED=true turns it on).
  if (process.env.CLIENT_QUOTE_ENABLED !== 'true') return { statusCode: 404, body: 'Not found' }
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST only' })

  let body
  try { body = JSON.parse(event.body || '{}') } catch { return json(400, { error: 'Bad JSON' }) }

  const contact = pick(body.contact, ['contact_name', 'business_name', 'contact_email', 'contact_phone', 'site_address', 'start_month'])
  const answers = pick(body.answers, ['facility_type', 'sqft', 'size_range', 'floor_mix', 'restrooms', 'frequency'])
  answers.add_ons = Array.isArray(body.answers?.add_ons)
    ? body.answers.add_ons.filter(id => CLIENT_QUOTE.addOns.some(a => a.id === id))
    : []
  answers.pc_phases = Array.isArray(body.answers?.pc_phases)
    ? body.answers.pc_phases.filter(id => POST_CONSTRUCTION.phases.some(p => p.id === id))
    : []

  // ---- Validate -------------------------------------------------------------
  for (const k of ['contact_name', 'business_name', 'contact_email', 'contact_phone', 'site_address']) {
    if (!String(contact[k] || '').trim()) return json(400, { error: `Missing ${k}` })
  }
  if (!EMAIL_RE.test(contact.contact_email)) return json(400, { error: 'Bad email' })
  if (!CLIENT_QUOTE.facilityTypes.some(t => t.id === answers.facility_type)) return json(400, { error: 'Bad facility type' })

  // ---- Recalculate ------------------------------------------------------------
  const quote = computeClientQuote(answers)
  const startMonthLabel = upcomingStartMonths(12).find(m => m.value === contact.start_month)?.label || ''
  const addOnLabels = answers.add_ons.map(id => CLIENT_QUOTE.addOns.find(a => a.id === id)?.label).join(', ')
  const ctx = { contact, answers, quote, addOnLabels, startMonthLabel, event }

  try {
    if (body.step === 'proposal') return await stepProposal(body, ctx)
    return await stepLead(ctx)
  } catch (err) {
    console.error('send-proposal failed', err)
    // Say why (e.g. "Resend 403: domain is not verified") so a failed test
    // can be diagnosed from the browser's network tab, not only the logs.
    return json(502, { error: 'Send failed', detail: String(err?.message || err).slice(0, 300) })
  }
}

// ---- Step 1: capture the lead before the price is shown ----------------------
async function stepLead({ contact, answers, quote, addOnLabels, startMonthLabel, event }) {
  const leadId = newLeadId()

  // Capturing the lead must never fail because of email: log first, then
  // try the emails and only record problems in the function log.
  await logLead(row({
    action: 'quote', leadId, contact, answers, quote, addOnLabels,
    status: quote.needsReview ? 'Needs review' : 'Saw price',
  }))

  // GoHighLevel: contact + tags (+ deal in "Quote Requested"). Never blocks the quote.
  const ghl = await addQuoteLead({ contact, needsReview: quote.needsReview, value: quote.pick?.exact })
  if (!ghl.ok || ghl.note) console.error('GHL quote lead:', ghl.note)
  await safe('save lead', () => quoteStore(event).setJSON(leadId, {
    leadId, contactId: ghl.contactId || null, opportunityId: ghl.opportunityId || null, at: new Date().toISOString(),
  }))

  if (quote.needsReview) {
    await safe('review email', () => sendEmail({
      to: contact.contact_email,
      replyTo: COMPANY.email,
      subject: `We received your cleaning quote request — ${COMPANY.shortName}`,
      html: reviewClientHtml({ contact }),
      text: `Hi ${contact.contact_name}, thanks for your request. Spaces like yours are priced individually, so we'll reach out within one business day with your quote. Questions? Call ${COMPANY.phone}.`,
    }))
  }

  const alert = await safe('owner alert', () => sendEmail({
    to: notifyList(),
    subject: quote.needsReview
      ? `REVIEW: ${contact.business_name} — ${quote.reviewReason}`
      : `New lead: ${contact.business_name} — saw ${dollars(quote.pick.low)}–${dollars(quote.pick.high)}/mo`,
    html: notifyHtml({ leadId, contact, answers, quote, addOnLabels, startMonthLabel, ghl }),
    text: `${leadId} ${contact.business_name} ${contact.contact_email} ${contact.contact_phone}`,
  }))

  if (alert && !alert.sent) console.error('owner alert not sent:', alert.reason)

  return json(200, {
    ok: true, leadId, token: signLead(leadId), needsReview: quote.needsReview,
    alerted: Boolean(alert?.sent), // false = owner alert email failed; see function log
  })
}

// ---- Step 2: email the proposal for the option they picked -------------------
async function stepProposal(body, { contact, answers, quote, addOnLabels, startMonthLabel, event }) {
  const { leadId, token } = body
  if (!verifyLead(leadId, token)) return json(403, { error: 'Bad lead token' })

  if (quote.needsReview) {
    // Answers changed after the lead step into a review case.
    await sendEmail({
      to: contact.contact_email,
      replyTo: COMPANY.email,
      subject: `We received your cleaning quote request — ${COMPANY.shortName}`,
      html: reviewClientHtml({ contact }),
      text: `Hi ${contact.contact_name}, we'll reach out within one business day with your quote.`,
    })
    await logLead(row({ action: 'update', leadId, contact, answers, quote, addOnLabels, status: 'Needs review' }))
    return json(200, { ok: true, leadId, needsReview: true })
  }

  const link = acceptUrl(leadId, event)
  const pdfBytes = await buildProposalPdf({ leadId, contact, answers, quote, acceptLink: link, startMonthLabel })
  const sent = await sendEmail({
    to: contact.contact_email,
    replyTo: COMPANY.email,
    subject: `Your cleaning proposal from ${COMPANY.shortName}: ${dollars(quote.pick.low)}–${dollars(quote.pick.high)}/month`,
    html: proposalClientHtml({ contact, quote, link }),
    text: `Hi ${contact.contact_name}, your estimated monthly price is ${dollars(quote.pick.low)}–${dollars(quote.pick.high)} (${quote.pick.label}). Your proposal is attached. Book your walkthrough: ${link}`,
    attachments: [{ filename: `Premier-Janitorial-Proposal-${leadId}.pdf`, content: Buffer.from(pdfBytes).toString('base64') }],
  })

  if (!sent.sent) {
    // No email provider configured: tell the browser instead of pretending.
    console.error('proposal not sent:', sent.reason)
    return json(502, { error: 'Send failed', detail: sent.reason })
  }

  await logLead(row({ action: 'update', leadId, contact, answers, quote, addOnLabels, status: 'Quoted' }))
  // Tag "quote emailed": this is what starts the day 3 / day 7 follow-ups in GHL.
  const saved = await safe('read lead', () => quoteStore(event).get(leadId, { type: 'json' }))
  const tagged = await tagQuoteContact(saved?.contactId, QUOTE_TAGS.emailed)
  if (!tagged.ok) console.error('GHL quote emailed tag:', tagged.note)
  return json(200, { ok: true, leadId, needsReview: false, emailed: sent.sent })
}

// ---------------------------------------------------------------------------

async function safe(label, fn) {
  try { return await fn() } catch (err) { console.error(`${label} failed:`, err.message || err); return null }
}

function pick(obj, keys) {
  const out = {}
  for (const k of keys) out[k] = typeof obj?.[k] === 'string' ? obj[k].trim().slice(0, 300) : obj?.[k] ?? ''
  return out
}

function row({ action, leadId, contact, answers, quote, addOnLabels, status }) {
  return {
    action,
    id: leadId,
    status,
    business_name: contact.business_name,
    contact_name: contact.contact_name,
    contact_email: contact.contact_email,
    contact_phone: contact.contact_phone,
    site_address: contact.site_address,
    start_month: contact.start_month,
    facility_type: answers.facility_type,
    sqft: quote.sqftUsed ?? answers.sqft,
    sqft_is_estimate: quote.sqftIsEstimate ? 'yes' : 'no',
    floor_mix: answers.floor_mix,
    restrooms: answers.restrooms,
    frequency: quote.frequencyId ?? answers.frequency,
    add_ons: addOnLabels,
    price_low: quote.pick?.low ?? '',
    price_high: quote.pick?.high ?? '',
    price_exact: quote.pick?.exact ?? '',
    review_reason: quote.reviewReason ?? '',
  }
}

const shell = (inner) => `<!doctype html><html><body style="margin:0;background:#F4F1EC;font-family:Helvetica,Arial,sans-serif;color:#0A1628">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EC;padding:24px 0"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0A1628;padding:22px 28px"><div style="font-family:Georgia,serif;font-size:20px;color:#fff;font-weight:bold">Premier Janitorial</div>
<div style="font-size:11px;letter-spacing:2px;color:#C8A671;margin-top:4px">COMMERCIAL CLEANING · ${esc(COMPANY.city.toUpperCase())}</div></td></tr>
<tr><td style="padding:28px">${inner}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #DDE5EE;font-size:12px;color:#506C90">${esc(COMPANY.name)} · ${esc(COMPANY.phone)} · ${esc(COMPANY.website)}</td></tr>
</table></td></tr></table></body></html>`

function proposalClientHtml({ contact, quote, link }) {
  return shell(`
<p style="font-size:15px;margin:0 0 16px">Hi ${esc(contact.contact_name)},</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">Thanks for requesting a quote for ${esc(contact.business_name)}. Your proposal is attached.</p>
<div style="background:#F4F1EC;border-left:4px solid #C8A671;padding:18px 20px;margin:0 0 20px">
<div style="font-size:11px;letter-spacing:1.5px;color:#506C90;font-weight:bold">ESTIMATED MONTHLY PRICE</div>
<div style="font-family:Georgia,serif;font-size:28px;font-weight:bold;margin:6px 0">${dollars(quote.pick.low)} – ${dollars(quote.pick.high)}</div>
<div style="font-size:13px;color:#324A6E">${esc(quote.pick.label)} · price locked within ±${Math.round(CLIENT_QUOTE.lockPercent * 100)}% pending your walkthrough</div></div>
${quote.postConstruction ? `<div style="border:1px solid #DDE5EE;padding:14px 20px;margin:0 0 20px"><div style="font-size:11px;letter-spacing:1.5px;color:#506C90;font-weight:bold">POST-CONSTRUCTION CLEANUP · ONE-TIME</div><div style="font-family:Georgia,serif;font-size:22px;font-weight:bold;margin:6px 0">${dollars(quote.postConstruction.low)} – ${dollars(quote.postConstruction.high)}</div><div style="font-size:13px;color:#324A6E">${esc(quote.postConstruction.phases.map(p => p.label).join(' + '))}</div></div>` : ''}
<p style="text-align:center;margin:28px 0"><a href="${esc(link)}" style="background:#0A1628;color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:bold;font-size:15px;display:inline-block">Book my walkthrough</a></p>
<p style="font-size:14px;line-height:1.5;color:#324A6E;margin:0">Next, we set up a short in-person walkthrough of your space, then send your final price and agreement to sign.<br><br>Have a question? Just reply to this email or call ${esc(COMPANY.phone)}.</p>`)
}

function reviewClientHtml({ contact }) {
  return shell(`
<p style="font-size:15px;margin:0 0 16px">Hi ${esc(contact.contact_name)},</p>
<p style="font-size:15px;line-height:1.5;margin:0">Thanks for your request for ${esc(contact.business_name)}. Spaces like yours are priced individually, so we'll reach out within one business day with your quote.<br><br>Questions? Reply to this email or call ${esc(COMPANY.phone)}.</p>`)
}

function notifyHtml({ leadId, contact, answers, quote, addOnLabels, startMonthLabel, ghl }) {
  const r = (k, v) => `<tr><td style="padding:4px 12px 4px 0;color:#506C90;font-size:13px">${k}</td><td style="font-size:13px">${esc(v)}</td></tr>`
  return shell(`
<div style="font-size:18px;font-weight:bold;margin:0 0 12px">${quote.needsReview ? 'Needs review' : 'New lead — saw their price'} — ${esc(contact.business_name)}</div>
<p style="font-size:13px;color:#506C90;margin:0 0 12px">${quote.needsReview ? 'They did not see a price. Reach out within one business day.' : 'They have not asked for the proposal yet. The sheet row changes to Quoted if they do.'}</p>
<table cellpadding="0" cellspacing="0">
${r('Lead', leadId)}
${quote.needsReview ? r('Why review', quote.reviewReason) : r('Range', `${dollars(quote.pick.low)} – ${dollars(quote.pick.high)} / mo (exact ${dollars(quote.pick.exact)})`)}
${r('Contact', `${contact.contact_name} · ${contact.contact_email} · ${contact.contact_phone}`)}
${r('Address', contact.site_address)}
${r('Facility', answers.facility_type)}
${r('Sq ft', `${quote.sqftUsed ?? answers.sqft ?? answers.size_range}${quote.sqftIsEstimate ? ' (estimate)' : ''}`)}
${r('Floors', answers.floor_mix)}
${r('Restrooms', answers.restrooms)}
${r('Frequency', quote.frequencyId ?? answers.frequency)}
${r('Add-ons', addOnLabels || 'none')}
${quote.postConstruction ? r('Post-construction', `${quote.postConstruction.phases.map(p => `${p.label} $${p.perSqft}/sq ft`).join(' + ')} = ${dollars(quote.postConstruction.low)} – ${dollars(quote.postConstruction.high)} one-time (exact ${dollars(quote.postConstruction.exact)})`) : ''}
${r('Start month', startMonthLabel || 'no preference')}
${r('GoHighLevel', !ghl ? 'not tried' : !ghl.ok ? `NOT added: ${ghl.note}` : ghl.opportunityId ? 'contact + deal in Quote Requested' : `contact added, no deal (${ghl.note})`)}
</table>`)
}
