// ============================================================================
// Proposal model — turns the staff form into one plain object that the
// preview, the PDF and (later) the send function all read. Pure functions.
// ============================================================================

import { FACILITY_AREAS, FACILITY_TYPES, FREQUENCIES } from '../config/pricing.js'
import { ONE_TIME_RULES, ONE_TIME_SCOPE, RECURRING_RULES, buildTerms, APPLIANCE_ADDONS } from '../config/proposal.js'
import { computeBid, formatLongDate, postConstructionPrice } from './calculate.js'

const FREQ_TAG = { EV: 'EV', M: 'M', Q: 'Q' }

/** Adds the 12 ft limit to recurring dusting lines that reach up high. */
function withDustLimit(text) {
  return /(light fixtures|cobwebs|fan vents|blinds)/i.test(text) && !/12 ft/.test(text)
    ? `${text} (up to 12 ft)`
    : text
}

const round2 = (n) => Math.round(Number(n || 0) * 100) / 100

/** Calculated monthly price for a recurring job (whole dollars, rounded up). */
export function calculatedMonthly(facility) {
  const bid = computeBid({ contact: {}, agreement: {}, facility, areas: {} })
  return Math.ceil(bid.calculation.monthly_bid)
}

/** One-time labor: crew x hours x hourly rate. */
export function oneTimeLabor({ crew, hours }) {
  return round2((Number(crew) || 0) * (Number(hours) || 0) * ONE_TIME_RULES.hourlyRate)
}

/**
 * state = {
 *   kind: 'recurring' | 'one_time',
 *   contact: { business_name, contact_name, contact_email, contact_phone, site_address },
 *   schedule: { start_date: 'YYYY-MM-DD' | '', service_days: string },
 *   facility, areas, customNotes,                       // recurring (existing form)
 *   recurring: { priceOverride, suppliesOffered, suppliesPrice },
 *   oneTime: { title, siteDescription, crew, hours, extras: [{label, price}], scope: {id: bool} },
 *   proposalDate?: 'YYYY-MM-DD'
 * }
 */
export function buildProposal(state) {
  const { kind, contact = {}, schedule = {}, customNotes = '' } = state
  const startLabel = schedule.start_date ? formatLongDate(schedule.start_date) : ''
  const base = {
    kind,
    date: state.proposalDate ? formatLongDate(state.proposalDate) : formatLongDate(todayLocal()),
    client: {
      business: String(contact.business_name || '').trim(),
      contact: String(contact.contact_name || '').trim(),
      email: String(contact.contact_email || '').trim(),
      phone: String(contact.contact_phone || '').trim(),
      address: String(contact.site_address || '').trim(),
    },
    notes: String(customNotes || '').split('\n').map(s => s.trim()).filter(Boolean),
  }

  if (kind === 'one_time') {
    const o = state.oneTime || {}
    const labor = oneTimeLabor(o)
    const crew = Number(o.crew) || 0
    const items = []
    if (labor > 0) items.push({ label: `${o.title || 'Cleaning service'}, ${crew}-person crew`, amount: labor })
    if (o.pc?.on) {
      const n = Number(o.pc.sqft) || 0
      for (const l of postConstructionPrice(n, o.pc.phases).lines) {
        if (l.amount > 0) items.push({ label: `Post-construction ${l.label.toLowerCase()}, ${n.toLocaleString('en-US')} sq ft`, amount: l.amount })
      }
    }
    for (const x of o.extras || []) {
      if (x.label?.trim() && Number(x.price) > 0) items.push({ label: x.label.trim(), amount: round2(x.price) })
    }
    // Appliance add-ons: folded into the job price (the client doesn't see a separate price), listed in the scope.
    const appl = APPLIANCE_ADDONS.filter(a => o.appliances?.[a.id])
    const applCost = appl.reduce((s, a) => s + a.price, 0)
    if (applCost > 0) {
      if (items.length) items[0] = { ...items[0], amount: round2(items[0].amount + applCost) }
      else items.push({ label: o.title || 'Cleaning service', amount: applCost })
    }
    const total = round2(items.reduce((s, i) => s + i.amount, 0))
    const scope = ONE_TIME_SCOPE.filter(b => o.scope?.[b.id]).map(b => ({ label: b.label, tasks: b.tasks }))
    if (appl.length) scope.push({ label: 'Appliances', tasks: appl.map(a => a.task) })
    return {
      ...base,
      title: 'One-Time Cleaning Proposal',
      service: [
        o.siteDescription || '',
        o.title || 'One-time cleaning',
        `Date of service: ${startLabel || 'To be scheduled'}`,
      ].filter(Boolean),
      scopeLegend: null,
      scope,
      items,
      totalLabel: 'Total, one-time',
      total,
      totalSuffix: '',
      optional: null,
      minTotal: ONE_TIME_RULES.minTotal,
      belowFloor: total > 0 && total < ONE_TIME_RULES.minTotal,
      terms: buildTerms({ kind, clientName: base.client.business, total, startLabel }),
    }
  }

  // ---- Recurring ------------------------------------------------------------
  const f = state.facility || {}
  const r = state.recurring || {}
  const freq = FREQUENCIES.find(x => x.id === f.frequency)
  const facilityLabel = FACILITY_TYPES.find(x => x.id === f.facility_type)?.label || 'Facility'
  const sqft = (Number(f.sqft_carpet) || 0) + (Number(f.sqft_hard_floor) || 0)
  const rawCalc = f.facility_type && f.frequency ? calculatedMonthly(f) : 0
  const calc = rawCalc > 0 ? Math.max(rawCalc, RECURRING_RULES.minMonthly) : 0
  const servicePrice = Number(r.priceOverride) > 0 ? round2(r.priceOverride) : calc
  // Appliance add-ons: $ per occurrence x times per month, folded into the monthly price (no separate price for the client).
  const appl = applianceLines(r.appliances)
  const applMonthly = round2(appl.reduce((s, a) => s + a.monthly, 0))
  const total = round2(servicePrice + applMonthly)
  const suppliesPrice = r.suppliesOffered ? round2(r.suppliesPrice) : 0
  const days = schedule.service_days?.trim()
  const restrooms = Number(f.restrooms) || 0

  const scope = FACILITY_AREAS.filter(a => state.areas?.[a.id]?.selected).map(a => {
    const qty = a.needsQuantity ? Number(state.areas[a.id].quantity) || (a.id === 'restrooms' ? restrooms : 0) : 0
    return {
      label: qty ? `${a.label} (${qty})` : a.label,
      tasks: a.tasks.map(t => `(${FREQ_TAG[t.freq] || t.freq}) ${withDustLimit(t.text)}`),
    }
  })
  if (appl.length) scope.push({ label: 'Appliances', tasks: appl.map(a => `${a.task} (${a.times}x per month)`) })

  return {
    ...base,
    title: 'Recurring Janitorial Service Proposal',
    service: [
      `${facilityLabel}, approx. ${sqft.toLocaleString('en-US')} sq ft${restrooms ? `, ${restrooms} restroom${restrooms === 1 ? '' : 's'}` : ''}`,
      `${freq?.label || ''}${days ? `: ${days}` : ''}`,
      `Start date: ${startLabel || 'To be scheduled'}`,
    ],
    scopeLegend: '(EV) = each visit  ·  (M) = monthly  ·  (Q) = quarterly',
    scope,
    items: [
      { label: `Recurring janitorial service, ${freq?.label?.toLowerCase() || ''}${days ? ` (${days})` : ''}`, amount: total, suffix: ' / month' },
    ],
    totalLabel: 'Total monthly investment',
    total,
    totalSuffix: ' / month',
    calculated: calc,
    servicePrice,
    serviceDays: days || '', // saved to the GHL contact's Service Days field on Send
    applianceMonthly: applMonthly,
    minMonthly: RECURRING_RULES.minMonthly,
    belowFloor: servicePrice > 0 && servicePrice < RECURRING_RULES.minMonthly,
    optional: suppliesPrice > 0 ? { label: 'Optional: ' + 'Premier supplies restroom consumables (toilet paper, trash liners, seat covers). Check the box to add.', amount: suppliesPrice, withTotal: round2(total + suppliesPrice) } : null,
    terms: buildTerms({
      kind, clientName: base.client.business, total, startLabel,
      serviceDays: days ? `on ${days}` : '', suppliesOffered: suppliesPrice > 0, suppliesPrice,
    }),
  }
}

/** Recurring appliance add-ons: price per occurrence x times per month. */
export function applianceLines(appliances = {}) {
  return APPLIANCE_ADDONS.filter(a => appliances?.[a.id]?.on).map(a => {
    const times = Math.max(1, Math.round(Number(appliances[a.id].perMonth) || 1))
    return { ...a, times, monthly: round2(a.price * times) }
  })
}

function todayLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
