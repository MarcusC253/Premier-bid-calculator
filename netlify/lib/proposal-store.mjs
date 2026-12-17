// Saved staff proposals (Netlify Blobs, store "staff-proposals").
// Key = proposal id. Value = { id, state, proposal, status, sentAt, ghl, signed }.
import { connectLambda, getStore } from '@netlify/blobs'
import crypto from 'node:crypto'

export function store(event) {
  connectLambda(event)
  return getStore({ name: 'staff-proposals', consistency: 'strong' })
}

export function newProposalId() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `PJS-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}
