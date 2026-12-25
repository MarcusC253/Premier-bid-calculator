// ============================================================================
// POST /.netlify/functions/staff-send-proposal
// The staff app's "Send to client" button. Body: { passcode, state }.
//  1. checks the staff passcode (env STAFF_PASSCODE)
//  2. rebuilds the proposal + PDF on the server from the form state
//  3. saves it (so the sign link can find it)
//  4. emails the client the PDF + "Review & sign" link, from joinus@
//  5. GoHighLevel: contact (DND off) + deal in "Proposal Sent"
// Email failing = nothing saved as sent. GHL failing = email still sent,
// and the reply says so, so Marcus can move the deal by hand.
// ============================================================================

import crypto from 'node:crypto'
import { buildProposal } from '../../src/lib/proposal.js'
import { buildStaffProposalPdf } from '../../src/lib/proposalPdf.js'
import { PROPOSAL_COMPANY as CO } from '../../src/config/proposal.js'
import { env, esc, json, notifyList, sendEmail, signLead, siteUrl } from '../lib/shared.mjs'
import { markProposalSent } from '../lib/ghl.mjs'
import { newProposalId, store } from '../lib/proposal-store.mjs'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST only' })
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return json(400, { error: 'Bad JSON' }) }

  if (!env('STAFF_PASSCODE')) return json(500, { error: 'STAFF_PASSCODE is not set for this deploy in Netlify' })
  if (!passcodeOk(body.passcode)) return json(401, { error: 'Wrong staff passcode. If it was just changed in Netlify, the site needs a fresh deploy first.' })

  const state = body.state || {}
  const proposal = buildProposal(state)
  if (!EMAIL_RE.test(proposal.client.email)) return json(400, { error: 'Client email is missing or invalid' })
  if (!(proposal.total > 0)) return json(400, { error: 'Proposal total is $0' })
  if (proposal.belowFloor) return json(400, { error: `Price is below the $${proposal.minMonthly || proposal.minTotal} floor` })

  const id = newProposalId()
  const link = `${siteUrl(event)}/sign/${id}?t=${signLead(id)}`
  // Save first: if the record can't be saved, the sign link would be dead, so don't email.
  const db = store(event)
  const record = { id, state, proposal, status: 'sent', sentAt: new Date().toISOString(), ghl: null }
  try { await db.setJSON(id, record) } catch (err) {
    console.error('save failed', err)
    return json(500, { error: 'Could not save the proposal, nothing was sent', detail: String(err?.message || err).slice(0, 300) })
  }
  try {
    const pdf = await buildStaffProposalPdf(proposal)
    const sent = await sendEmail({
      from: env('STAFF_PROPOSAL_FROM', `${CO.displayName} <${CO.email}>`),
      replyTo: env('STAFF_PROPOSAL_REPLY_TO', 'joinus@mg.premierjanservices.com'), // GHL inbound address: replies land in Conversations and stop follow-ups
      to: proposal.client.email,
      bcc: notifyList(),
      subject: `Cleaning proposal for ${proposal.client.business} from ${CO.displayName}`,
      html: emailHtml({ proposal, link }),
      text: `Hi ${proposal.client.contact || 'there'}, your proposal for ${proposal.client.business} is attached. Review and sign: ${link} Questions? Reply to this email or call ${CO.phone}.`,
      attachments: [{ filename: `Premier-Proposal-${id}.pdf`, content: Buffer.from(pdf).toString('base64') }],
    })
    if (!sent.sent) return json(502, { error: 'Email not sent', detail: sent.reason })
  } catch (err) {
    console.error('staff send failed', err)
    return json(502, { error: 'Email not sent', detail: String(err?.message || err).slice(0, 300) })
  }

  const dealName = `${proposal.client.business} - ${proposal.kind === 'one_time' ? 'one-time' : 'recurring'}`
  const ghl = await markProposalSent({ client: proposal.client, dealName, value: proposal.total, serviceDays: proposal.serviceDays })

  record.ghl = ghl
  try { await db.setJSON(id, record) } catch (err) { console.error('save (ghl status) failed', err) }

  return json(200, { ok: true, id, emailedTo: proposal.client.email, ghl })
}

function passcodeOk(given) {
  const want = String(env('STAFF_PASSCODE') || '').trim()
  if (!want || !given) return false
  const a = crypto.createHash('sha256').update(String(given).trim()).digest()
  const b = crypto.createHash('sha256').update(want).digest()
  return crypto.timingSafeEqual(a, b)
}

function emailHtml({ proposal, link }) {
  const p = proposal
  const amount = Number(p.total).toLocaleString('en-US', { style: 'currency', currency: 'USD' }) + (p.kind === 'recurring' ? ' / month' : '')
  return `<!doctype html><html><body style="margin:0;background:#F4F1EC;font-family:Helvetica,Arial,sans-serif;color:#0A1628">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EC;padding:24px 0"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0A1628;padding:22px 28px"><div style="font-size:20px;color:#fff;font-weight:bold">${esc(CO.displayName)}</div>
<div style="font-size:11px;letter-spacing:2px;color:#C8A671;margin-top:4px">${esc(CO.tagline.toUpperCase())}</div></td></tr>
<tr><td style="padding:28px">
<p style="font-size:15px;margin:0 0 16px">Hi ${esc(p.client.contact || 'there')},</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">Thank you for the walkthrough. Your proposal for ${esc(p.client.business)} is attached.</p>
<div style="background:#F4F1EC;border-left:4px solid #C8A671;padding:16px 20px;margin:0 0 20px">
<div style="font-size:11px;letter-spacing:1.5px;color:#506C90;font-weight:bold">${esc(p.totalLabel.toUpperCase())}</div>
<div style="font-size:26px;font-weight:bold;margin:6px 0">${esc(amount)}</div></div>
<p style="text-align:center;margin:28px 0"><a href="${esc(link)}" style="background:#0A1628;color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:bold;font-size:15px;display:inline-block">Review &amp; sign</a></p>
<p style="font-size:14px;line-height:1.5;color:#324A6E;margin:0">Questions? Just reply to this email or call ${esc(CO.phone)}.<br><br>${esc(CO.signer)}<br>${esc(CO.legalName)}</p>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #DDE5EE;font-size:12px;color:#506C90">${esc(CO.legalName)} · ${esc(CO.phone)} · ${esc(CO.website)}</td></tr>
</table></td></tr></table></body></html>`
}
