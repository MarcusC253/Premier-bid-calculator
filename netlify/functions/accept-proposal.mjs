// ============================================================================
// GET /.netlify/functions/accept-proposal?id=PQ-...&t=<signature>
// The "Accept & start onboarding" button. Verifies the signed link, marks the
// lead Accepted in the sheet, alerts PROPOSAL_NOTIFY, and redirects the client
// to the thank-you page. Phase 3 will send them to the onboarding checklist.
// ============================================================================

import { COMPANY } from '../../src/config/pricing.js'
import { esc, logLead, notifyList, sendEmail, siteUrl, verifyLead } from '../lib/shared.mjs'

export const handler = async (event) => {
  // Customer instant quote is off until Marcus reviews it (Netlify env CLIENT_QUOTE_ENABLED=true turns it on).
  if (process.env.CLIENT_QUOTE_ENABLED !== 'true') return { statusCode: 404, body: 'Not found' }
  const { id, t } = event.queryStringParameters || {}
  if (!verifyLead(id, t)) {
    return redirect(`${siteUrl()}/quote/accepted?status=invalid`)
  }

  await logLead({ action: 'accept', id })

  try {
    await sendEmail({
      to: notifyList(),
      subject: `ACCEPTED: proposal ${id}`,
      html: `<p style="font-family:Helvetica,Arial,sans-serif;font-size:15px">Proposal <b>${esc(id)}</b> was just accepted.
             Find the client's details on that row in the lead log, then reach out to schedule their video walkthrough and access call.</p>
             <p style="font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#506C90">${esc(COMPANY.name)}</p>`,
      text: `Proposal ${id} was just accepted. See the lead log for details.`,
    })
  } catch (err) {
    console.error('Accept notify failed', err)
  }

  return redirect(`${siteUrl()}/quote/accepted?id=${encodeURIComponent(id)}`)
}

function redirect(location) {
  return { statusCode: 302, headers: { Location: location, 'Cache-Control': 'no-store' }, body: '' }
}
