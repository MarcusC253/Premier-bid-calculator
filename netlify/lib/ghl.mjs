// ============================================================================
// GoHighLevel (LeadConnector API v2) — the two moves the bid app makes:
//   1. on Send: upsert the contact (Email DND off) and put the deal in
//      "Proposal Sent" (starts the Post Proposal Follow Up workflow)
//   2. on Sign: move the same deal to "Closed Won" (status won)
// Env: GHL_API_KEY (private integration, contacts + opportunities only),
//      GHL_LOCATION_ID (defaults to the Premier sub-account).
// Never throws: returns { ok, note } so email still goes out if GHL fails.
// ============================================================================

import { env } from './shared.mjs'

const BASE = 'https://services.leadconnectorhq.com'
const location = () => env('GHL_LOCATION_ID', 'ak5xLh1u5RrP4YRcXcCr')

async function ghl(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${env('GHL_API_KEY')}`,
      Version: '2021-07-28',
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) {
    const err = new Error(`GHL ${method} ${path.split('?')[0]} ${res.status}: ${text.slice(0, 200)}`)
    try { err.body = JSON.parse(text) } catch { /* not JSON */ }
    throw err
  }
  return text ? JSON.parse(text) : {}
}

async function findStage(stageName, preferPipelineId) {
  const { pipelines = [] } = await ghl(`/opportunities/pipelines?locationId=${location()}`)
  const want = stageName.toLowerCase()
  // Look in the deal's own pipeline first, then the sales pipeline, then the others.
  const salesName = env('GHL_PIPELINE_NAME', 'Commercial Cleaning Sales').toLowerCase()
  const rank = (p) => (p.id === preferPipelineId ? 2 : 0) + (p.name?.trim().toLowerCase() === salesName ? 1 : 0)
  pipelines.sort((a, b) => rank(b) - rank(a))
  for (const p of pipelines) {
    const st = (p.stages || []).find(s => s.name?.trim().toLowerCase() === want)
    if (st) return { pipelineId: p.id, stageId: st.id }
  }
  throw new Error(`No pipeline stage named "${stageName}"`)
}

/** Send: contact + deal in Proposal Sent. Returns { ok, contactId, opportunityId, note } */
export async function markProposalSent({ client, dealName, value, serviceDays }) {
  if (!env('GHL_API_KEY')) return { ok: false, note: 'GHL_API_KEY not set' }
  try {
    const parts = (client.contact || '').trim().split(/\s+/)
    const { contact } = await ghl('/contacts/upsert', {
      method: 'POST',
      body: {
        locationId: location(),
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' '),
        email: client.email,
        phone: client.phone || undefined,
        companyName: client.business || undefined,
        address1: client.address || undefined,
        dnd: false,
        source: 'Bid app',
      },
    })
    const contactId = contact?.id
    const daysNote = await saveServiceDays(contactId, serviceDays)
    const { pipelineId, stageId } = await findStage('Proposal Sent')
    const { opportunities = [] } = await ghl(`/opportunities/search?location_id=${location()}&contact_id=${contactId}&pipeline_id=${pipelineId}&status=open`)
    // Safety: only reuse a deal that really belongs to this contact.
    let opportunityId = opportunities.find(o => (o.contactId || o.contact?.id) === contactId)?.id
    const update = { pipelineId, pipelineStageId: stageId, status: 'open', monetaryValue: value, name: dealName }
    if (!opportunityId) {
      try {
        const { opportunity } = await ghl('/opportunities/', {
          method: 'POST',
          body: { locationId: location(), contactId, ...update },
        })
        opportunityId = opportunity?.id
      } catch (err) {
        // GHL allows one deal per contact: reuse the one it points to.
        const existing = err.body?.meta?.existingId
        if (err.body?.code !== 'OPPORTUNITY_NO_DUPLICATE' || !existing) throw err
        opportunityId = existing
        await ghl(`/opportunities/${opportunityId}`, { method: 'PUT', body: update })
      }
    } else {
      await ghl(`/opportunities/${opportunityId}`, { method: 'PUT', body: update })
    }
    return { ok: true, contactId, opportunityId, pipelineId, dealName, ...(daysNote ? { serviceDaysNote: daysNote } : {}) }
  } catch (err) {
    console.error('GHL send step failed', err)
    return { ok: false, note: String(err.message || err).slice(0, 300) }
  }
}

/**
 * Fill the contact's "Service Days" field (key service_days) so the
 * onboarding "You're all set" email can name the cleaning days.
 * Never fails the send: returns a note if GHL refuses.
 */
async function saveServiceDays(contactId, serviceDays) {
  const days = (serviceDays || '').trim()
  if (!contactId || !days) return ''
  try {
    await ghl(`/contacts/${contactId}`, {
      method: 'PUT',
      body: { customFields: [{ key: 'service_days', field_value: days }] },
    })
    return ''
  } catch (err) {
    console.error('GHL service days failed', err)
    return String(err.message || err).slice(0, 200)
  }
}

/** Sign: deal to Closed Won. */
export async function markProposalWon({ opportunityId }) {
  if (!env('GHL_API_KEY')) return { ok: false, note: 'GHL_API_KEY not set' }
  if (!opportunityId) return { ok: false, note: 'No GHL deal saved with this proposal' }
  try {
    const { opportunity } = await ghl(`/opportunities/${opportunityId}`)
    const { pipelineId, stageId: wonStage } = await findStage('Closed Won', opportunity?.pipelineId)
    await ghl(`/opportunities/${opportunityId}`, { method: 'PUT', body: { pipelineId, pipelineStageId: wonStage, status: 'won' } })
    return { ok: true }
  } catch (err) {
    console.error('GHL sign step failed', err)
    return { ok: false, note: String(err.message || err).slice(0, 300) }
  }
}

// ============================================================================
// Customer instant quote (/quote)
//   lead step:      upsert contact + tag "instant quote" (+ "quote needs review"),
//                   new deal in stage "Quote Requested" if that stage exists.
//   proposal step:  tag "quote emailed"  (starts the day 3 / day 7 follow-ups)
//   accept button:  tag "quote accepted" (stops them; book the walkthrough)
// Never moves a deal the contact already has (it may be a live proposal).
// ============================================================================

export const QUOTE_TAGS = {
  lead: 'instant quote',
  review: 'quote needs review',
  emailed: 'quote emailed',
  accepted: 'quote accepted',
}

export async function addQuoteLead({ contact, needsReview, value }) {
  if (!env('GHL_API_KEY')) return { ok: false, note: 'GHL_API_KEY not set' }
  try {
    const parts = (contact.contact_name || '').trim().split(/\s+/)
    const { contact: c } = await ghl('/contacts/upsert', {
      method: 'POST',
      body: {
        locationId: location(),
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' '),
        email: contact.contact_email,
        phone: contact.contact_phone || undefined,
        companyName: contact.business_name || undefined,
        address1: contact.site_address || undefined,
        dnd: false,
        source: 'Instant quote',
      },
    })
    const contactId = c?.id
    await addTags(contactId, needsReview ? [QUOTE_TAGS.lead, QUOTE_TAGS.review] : [QUOTE_TAGS.lead])

    let opportunityId = null
    let note = ''
    try {
      const { pipelineId, stageId } = await findStage('Quote Requested')
      const { opportunity } = await ghl('/opportunities/', {
        method: 'POST',
        body: {
          locationId: location(), contactId, pipelineId, pipelineStageId: stageId, status: 'open',
          name: `${contact.business_name} - instant quote`, monetaryValue: value || 0,
        },
      })
      opportunityId = opportunity?.id
    } catch (err) {
      // No "Quote Requested" stage yet, or the contact already has a deal: leave deals alone.
      note = err.body?.code === 'OPPORTUNITY_NO_DUPLICATE'
        ? 'Contact already has a deal; left it as it is'
        : String(err.message || err).slice(0, 200)
    }
    return { ok: true, contactId, opportunityId, note }
  } catch (err) {
    console.error('GHL quote lead failed', err)
    return { ok: false, note: String(err.message || err).slice(0, 300) }
  }
}

export async function tagQuoteContact(contactId, tag) {
  if (!env('GHL_API_KEY')) return { ok: false, note: 'GHL_API_KEY not set' }
  if (!contactId) return { ok: false, note: 'No GHL contact saved with this lead' }
  try {
    await addTags(contactId, [tag])
    return { ok: true }
  } catch (err) {
    console.error('GHL tag failed', err)
    return { ok: false, note: String(err.message || err).slice(0, 300) }
  }
}

async function addTags(contactId, tags) {
  if (!contactId) throw new Error('GHL upsert returned no contact id')
  await ghl(`/contacts/${contactId}/tags`, { method: 'POST', body: { tags } })
}
