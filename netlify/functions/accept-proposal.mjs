// ============================================================================
// GET /.netlify/functions/accept-proposal?id=PQ-...&t=<signature>
// The "Book my walkthrough" button. Verifies the signed link, marks the
// lead Accepted in the sheet, alerts PROPOSAL_NOTIFY, and redirects the client
// to the thank-you page. Phase 3 will send them to the onboarding checklist.
// ============================================================================

import { COMPANY } from '../../src/config/pricing.js'
import { esc, logLead, notifyList, sendEmail, siteUrl, verifyLead } from '../lib/shared.mjs'
import { QUOTE_TAGS, tagQuoteContact } from '../lib/ghl.mjs'
import { quoteStore } from '../lib/proposal-store.mjs'

export const handler = async (event) => {
  // Customer instant quote is off until Marcus reviews it (Netlify env CLIENT_QUOTE_ENABLED=true turns it on).
  if (process.env.CLIENT_QUOTE_ENABLED !== 'true') return { statusCode: 404, body: 'Not found' }
  const { id, t } = event.queryStringParameters || {}
  if (!verifyLead(id, t)) {
    return redirect(`${siteUrl(event)}/quote/accepted?status=invalid`)
  }

  await logLead({ action: 'accept', id })

  // GHL tag "quote accepted": stops the quote follow-ups.
  let saved = null
  try { saved = await quoteStore(event).get(id, { type: 'json' }) } catch (err) { console.error('read lead failed', err) }
  const tagged = await tagQuoteContact(saved?.contactId, QUOTE_TAGS.accepted)
  if (!tagged.ok) console.error('GHL quote accepted tag:', tagged.note)

  try {
    await sendEmail({
      to: notifyList(),
      subject: `ACCEPTED: proposal ${id}`,
      html: `<p style="font-family:Helvetica,Arial,sans-serif;font-size:15px">Proposal <b>${esc(id)}</b> was just accepted.
             Find the client's details on that row in the lead log, then call them within one business day to book their in-person walkthrough.</p>
             <p style="font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#506C90">${esc(COMPANY.name)}</p>`,
      text: `Proposal ${id} was just accepted. See the lead log for details.`,
    })
  } catch (err) {
    console.error('Accept notify failed', err)
  }

  return redirect(`${siteUrl(event)}/quote/accepted?id=${encodeURIComponent(id)}`)
}

function redirect(location) {
  return { statusCode: 302, headers: { Location: location, 'Cache-Control': 'no-store' }, body: '' }
}
