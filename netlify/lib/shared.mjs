// ============================================================================
// Shared helpers for the proposal + accept functions.
// ============================================================================
// Environment variables (set in Netlify → Site configuration → Environment):
//   RESEND_API_KEY      required to send email (without it, nothing is sent)
//   ACCEPT_SECRET       required — any long random string; signs accept links
//   LEADS_WEBHOOK_URL   optional — Google Apps Script web-app URL (lead log)
//   LEADS_WEBHOOK_SECRET optional — must match SECRET in the Apps Script
//   PUBLIC_SITE_URL     optional — base URL for accept links (set to https://bid.premierjanservices.com at launch)
//   PROPOSAL_FROM       optional — default "Premier Janitorial <proposals@premierjanservices.com>"
//   PROPOSAL_NOTIFY     optional — comma list that gets a copy of every quote
//                       default "email@premierjanservices.com,marcuscrockett2000@gmail.com"
//   STAFF_PASSCODE      required for the staff Send button (any phrase staff type once per device)
//   GHL_API_KEY         GoHighLevel private integration key (contacts + opportunities)
//   GHL_LOCATION_ID     optional, defaults to the Premier sub-account
//   STAFF_PROPOSAL_FROM / STAFF_PROPOSAL_REPLY_TO  optional overrides for staff proposals
// Netlify sets URL / DEPLOY_PRIME_URL automatically.
// ============================================================================

import crypto from 'node:crypto'

export const env = (k, fallback = '') => process.env[k] || fallback

export function siteUrl(event) {
  // PUBLIC_SITE_URL wins if set (e.g. https://bid.premierjanservices.com).
  // Otherwise use the host the request came in on, so a branch deploy links to
  // itself (CONTEXT / DEPLOY_PRIME_URL are not reliably set inside functions).
  const host = event?.headers?.['x-forwarded-host'] || event?.headers?.host
  if (!env('PUBLIC_SITE_URL') && host && !host.startsWith('localhost')) return `https://${host}`
  const url = env('PUBLIC_SITE_URL') ||
    (env('CONTEXT') === 'production' ? env('URL') : env('DEPLOY_PRIME_URL') || env('URL')) ||
    'http://localhost:8888'
  return url.replace(/\/+$/, '')
}

export function notifyList() {
  return env('PROPOSAL_NOTIFY', 'email@premierjanservices.com,marcuscrockett2000@gmail.com')
    .split(',').map(s => s.trim()).filter(Boolean)
}

export function fromAddress() {
  return env('PROPOSAL_FROM', 'Premier Janitorial <proposals@premierjanservices.com>')
}

export function newLeadId() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `PQ-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

export function signLead(id) {
  const secret = env('ACCEPT_SECRET')
  if (!secret) throw new Error('ACCEPT_SECRET is not set')
  return crypto.createHmac('sha256', secret).update(id).digest('hex').slice(0, 24)
}

export function verifyLead(id, token) {
  if (!id || !token) return false
  let expected
  try { expected = signLead(id) } catch { return false }
  const a = Buffer.from(expected), b = Buffer.from(String(token))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export function acceptUrl(id, event) {
  return `${siteUrl(event)}/.netlify/functions/accept-proposal?id=${encodeURIComponent(id)}&t=${signLead(id)}`
}

/** Send one email through Resend. Returns { sent:false } when no API key. */
export async function sendEmail({ to, cc, bcc, subject, html, text, attachments, replyTo, from }) {
  const key = env('RESEND_API_KEY')
  if (!key) return { sent: false, reason: 'RESEND_API_KEY not set' }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: from || fromAddress(),
      to: Array.isArray(to) ? to : [to],
      ...(cc?.length ? { cc } : {}),
      ...(bcc?.length ? { bcc } : {}),
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      html,
      text,
      ...(attachments?.length ? { attachments } : {}),
    }),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`)
  return { sent: true, id: (await res.json()).id }
}

/** Post a row/update to the Google Sheet lead log. Never throws. */
export async function logLead(payload) {
  const url = env('LEADS_WEBHOOK_URL')
  if (!url) return { logged: false, reason: 'LEADS_WEBHOOK_URL not set' }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // Apps Script friendly
      body: JSON.stringify({ secret: env('LEADS_WEBHOOK_SECRET'), ...payload }),
      redirect: 'follow',
    })
    return { logged: res.ok }
  } catch (err) {
    console.error('Lead log failed', err)
    return { logged: false, reason: String(err) }
  }
}

export function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export const dollars = (n) =>
  Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
