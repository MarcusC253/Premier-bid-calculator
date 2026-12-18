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
export async function markProposalSent({ client, dealName, value }) {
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
    return { ok: true, contactId, opportunityId, pipelineId, dealName }
  } catch (err) {
    console.error('GHL send step failed', err)
    return { ok: false, note: String(err.message || err).slice(0, 300) }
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
