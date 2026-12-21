// Saved staff proposals (Netlify Blobs, store "staff-proposals").
// Key = proposal id. Value = { id, state, proposal, status, sentAt, ghl, signed }.
import { connectLambda, getStore } from '@netlify/blobs'
import crypto from 'node:crypto'

export function store(event) {
  connectLambda(event)
  // Default (eventual) consistency: strong reads need an uncachedEdgeURL that
  // Lambda-style functions don't get. A new proposal can take up to ~60s to be readable.
  return getStore({ name: 'staff-proposals' })
}

export function newProposalId() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `PJS-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

// Instant-quote leads (store "quote-leads"). Key = lead id.
// Value = { leadId, contactId, opportunityId } so later steps can tag the GHL contact.
export function quoteStore(event) {
  connectLambda(event)
  return getStore({ name: 'quote-leads' })
}
