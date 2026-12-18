// ============================================================================
// /.netlify/functions/sign-proposal — the client's "Review & sign" page.
//   GET  ?id&t            → { proposal summary, status }
//   GET  ?id&t&format=pdf → the proposal PDF (signed copy once signed)
//   POST { id, t, name, agree } → records the typed-name signature, emails
//        the signed PDF to the client + Premier, moves the GHL deal to
//        Closed Won (which is what client onboarding will listen for).
// The link is signed with ACCEPT_SECRET, so ids can't be guessed.
// ============================================================================

import { buildStaffProposalPdf } from '../../src/lib/proposalPdf.js'
import { PROPOSAL_COMPANY as CO } from '../../src/config/proposal.js'
import { env, esc, json, notifyList, sendEmail, verifyLead } from '../lib/shared.mjs'
import { markProposalWon } from '../lib/ghl.mjs'
import { store } from '../lib/proposal-store.mjs'

export const handler = async (event) => {
  const isPost = event.httpMethod === 'POST'
  let body = {}
  if (isPost) { try { body = JSON.parse(event.body || '{}') } catch { return json(400, { error: 'Bad JSON' }) } }
  const q = event.queryStringParameters || {}
  const id = isPost ? body.id : q.id
  const t = isPost ? body.t : q.t
  if (!verifyLead(id, t)) return json(403, { error: 'This link is not valid' })

  const db = store(event)
  const rec = await db.get(id, { type: 'json' })
  if (!rec) return json(404, { error: 'Proposal not found' })

  if (!isPost) {
    if (q.format === 'pdf') {
      const pdf = await buildStaffProposalPdf(rec.proposal, rec.signed ? { signature: sigFor(rec) } : {})
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Premier-Proposal-${id}.pdf"`, 'Cache-Control': 'no-store' },
        body: Buffer.from(pdf).toString('base64'),
        isBase64Encoded: true,
      }
    }
    const p = rec.proposal
    return json(200, {
      id, status: rec.status, signed: rec.signed || null,
      title: p.title, business: p.client.business, contact: p.client.contact,
      total: p.total, totalLabel: p.totalLabel, kind: p.kind,
    })
  }

  // ---- POST: sign ------------------------------------------------------------
  if (rec.signed) return json(200, { ok: true, already: true, signed: rec.signed })
  const name = String(body.name || '').trim().slice(0, 120)
  if (name.length < 2) return json(400, { error: 'Type your full name' })
  if (body.agree !== true) return json(400, { error: 'Check the box to agree' })

  const now = new Date()
  rec.signed = {
    name,
    at: now.toISOString(),
    ip: event.headers?.['x-nf-client-connection-ip'] || event.headers?.['client-ip'] || '',
    userAgent: String(event.headers?.['user-agent'] || '').slice(0, 200),
  }
  rec.status = 'signed'
  await db.setJSON(id, rec)

  const pdf = await buildStaffProposalPdf(rec.proposal, { signature: sigFor(rec) })
  const p = rec.proposal
  let emailed = false
  try {
    const r = await sendEmail({
      from: env('STAFF_PROPOSAL_FROM', `${CO.displayName} <${CO.email}>`),
      replyTo: env('STAFF_PROPOSAL_REPLY_TO', 'joinus@mg.premierjanservices.com'), // GHL inbound address: replies land in Conversations and stop follow-ups
      to: p.client.email,
      bcc: notifyList(),
      subject: `Signed: your agreement with ${CO.displayName}`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#0A1628">
<p>Hi ${esc(p.client.contact || 'there')},</p>
<p>Thank you for choosing ${esc(CO.displayName)}. Your signed agreement for ${esc(p.client.business)} is attached for your records. We will be in touch shortly to schedule your start date and building access.</p>
<p>Questions? Reply to this email or call ${esc(CO.phone)}.</p>
<p>${esc(CO.signer)}<br>${esc(CO.legalName)}</p></div>`,
      text: `Thank you. Your signed agreement for ${p.client.business} is attached. Questions? Call ${CO.phone}.`,
      attachments: [{ filename: `Premier-Agreement-Signed-${id}.pdf`, content: Buffer.from(pdf).toString('base64') }],
    })
    emailed = r.sent
  } catch (err) { console.error('signed email failed', err) }

  const ghl = await markProposalWon({ opportunityId: rec.ghl?.opportunityId })
  rec.signedFollowUp = { emailed, ghl }
  await db.setJSON(id, rec)

  if (!ghl.ok) {
    // Let Marcus know the deal needs moving by hand.
    await sendEmail({
      to: notifyList(),
      subject: `ACTION: move ${p.client.business} to Closed Won in GHL`,
      html: `<p>${esc(p.client.business)} signed proposal ${esc(id)}, but the GHL update failed: ${esc(ghl.note)}. Move the deal to Closed Won by hand.</p>`,
      text: `${p.client.business} signed ${id}; GHL update failed: ${ghl.note}`,
    }).catch(() => {})
  }
  // Send the signed PDF back so the page shows the signature right away
  // (a fresh read of the store can lag behind for a few seconds).
  return json(200, { ok: true, signed: rec.signed, pdf: Buffer.from(pdf).toString('base64') })
}

function sigFor(rec) {
  const at = new Date(rec.signed.at)
  const date = at.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Los_Angeles' })
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' })
  return {
    name: rec.signed.name,
    date,
    detail: `Signed electronically by ${rec.signed.name} (${rec.proposal.client.email}) on ${date} at ${time} PT by typing their name and checking "I agree". Proposal ID ${rec.id}.`,
  }
}
