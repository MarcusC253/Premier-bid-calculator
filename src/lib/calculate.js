// ============================================================================
// Bid calculation engine — pure functions, no React
// ============================================================================

import {
  PRICING,
  PRODUCTION_RATES,
  HARD_FLOOR_RATES,
  CONDITIONS,
  FREQUENCIES,
  FACILITY_TYPES,
  FACILITY_AREAS,
  CLIENT_QUOTE,
  POST_CONSTRUCTION,
} from '../config/pricing.js'

/**
 * Compute the full bid from form inputs.
 * Returns the JSON object that will (in v2) be POSTed to GHL.
 *
 * Shape (v2):
 *   {
 *     contact:      { business_name, contact_name, contact_email, contact_phone, site_address }
 *     agreement:    { agreement_date, service_start_date, service_days_hours }
 *     facility:     { facility_type, sqft_carpet, sqft_hard_floor, restrooms, trash_bins, recycle_bins, exam_rooms,
 *                     condition, frequency }
 *     areas:        { lobby: { selected, quantity }, ... }
 *     custom_notes: string
 *     calculation:  { ...pricing breakdown }
 *     scope_blocks: [{ id, label, quantity, tasks: [{ freq, text }] }]
 *     meta:         { generated_at, version }
 *   }
 */
export function computeBid({ contact, agreement, facility, areas, custom_notes }) {
  const productionRate = PRODUCTION_RATES[facility.facility_type] ?? PRODUCTION_RATES.mixed_office
  const hardFloorRate = HARD_FLOOR_RATES[facility.facility_type] ?? HARD_FLOOR_RATES.mixed_office
  const conditionDef = CONDITIONS.find(c => c.id === facility.condition) ?? CONDITIONS[1]
  const frequencyDef = FREQUENCIES.find(f => f.id === facility.frequency) ?? FREQUENCIES[2]

  const billableRate = frequencyDef.billableRate ?? PRICING.billableRate

  // Step 1 — Base time (in hours)
  const carpetHours = (facility.sqft_carpet || 0) / productionRate
  const hardFloorHours = (facility.sqft_hard_floor || 0) / hardFloorRate
  const restroomHours = ((facility.restrooms || 0) * PRICING.minutesPerRestroom) / 60
  const binHours =
    (((facility.trash_bins || 0) + (facility.recycle_bins || 0)) * PRICING.minutesPerBin) / 60

  // Exam rooms count only for medical/dental, even if a value was typed before the type changed.
  const examRoomHours = facility.facility_type === 'medical_dental'
    ? ((facility.exam_rooms || 0) * PRICING.minutesPerExamRoom) / 60
    : 0

  const subtotalHours = carpetHours + hardFloorHours + restroomHours + binHours + examRoomHours

  // Step 2 — Apply condition
  const totalHoursPerClean = subtotalHours * conditionDef.multiplier

  // Step 3 — Price
  const pricePerClean = totalHoursPerClean * billableRate
  const cleaningsPerMonth = frequencyDef.perMonth
  const monthlyBid = pricePerClean * cleaningsPerMonth

  return {
    contact: { ...contact },
    agreement: { ...agreement },
    facility: { ...facility },
    areas: { ...areas },
    custom_notes: (custom_notes || '').trim(),
    calculation: {
      production_rate_used: productionRate,
      hard_floor_rate_used: hardFloorRate,
      condition_multiplier: conditionDef.multiplier,
      cleanings_per_week: frequencyDef.perWeek,
      cleanings_per_month: cleaningsPerMonth,
      hours_breakdown: {
        carpet: round(carpetHours, 3),
        hard_floor: round(hardFloorHours, 3),
        restrooms: round(restroomHours, 3),
        bins: round(binHours, 3),
        exam_rooms: round(examRoomHours, 3),
        subtotal: round(subtotalHours, 3),
      },
      total_hours_per_clean: round(totalHoursPerClean, 3),
      price_per_clean: round(pricePerClean, 2),
      monthly_bid: round(monthlyBid, 2),
      billable_rate: billableRate,
    },
    scope_blocks: buildScopeBlocks(areas),
    meta: {
      generated_at: new Date().toISOString(),
      version: '2.0.0',
    },
  }
}

/**
 * Build the conditional Scope of Work blocks. Only includes areas the user
 * has checked. Quantity-bearing areas (restrooms, conference rooms) attach
 * the count so the agreement can show "RESTROOMS (4)".
 */
function buildScopeBlocks(areas) {
  if (!areas) return []
  return FACILITY_AREAS
    .filter(area => areas[area.id]?.selected)
    .map(area => ({
      id: area.id,
      label: area.label,
      quantity: area.needsQuantity ? Number(areas[area.id]?.quantity) || null : null,
      tasks: area.tasks,
    }))
}

function round(n, places = 2) {
  const f = Math.pow(10, places)
  return Math.round(n * f) / f
}

// Useful helpers for the UI
export function getFacilityLabel(id) {
  return FACILITY_TYPES.find(t => t.id === id)?.label ?? id
}
export function getConditionLabel(id) {
  return CONDITIONS.find(c => c.id === id)?.label ?? id
}
export function getFrequencyLabel(id) {
  return FREQUENCIES.find(f => f.id === id)?.label ?? id
}

export function formatCurrency(n) {
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatNumber(n, decimals = 2) {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

/**
 * Format an ISO date (YYYY-MM-DD) as "January 5, 2026". Returns a
 * placeholder string if input is empty/invalid.
 */
export function formatLongDate(iso) {
  if (!iso) return '__________________'
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** YYYY-MM-DD for today (local time). */
export function todayISO() {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/** Build the recommended filename: PJS_ServiceAgreement_LastName_YYYYMMDD */
export function buildFilename({ contact, agreement }) {
  const lastName = (contact?.contact_name || 'Client').trim().split(/\s+/).pop() || 'Client'
  const cleanLast = lastName.replace(/[^A-Za-z0-9-]/g, '')
  const dateStr = (agreement?.agreement_date || todayISO()).replace(/-/g, '')
  return `PJS_ServiceAgreement_${cleanLast}_${dateStr}`
}

// ============================================================================
// v3 — Client self-serve quote
// ============================================================================
// Translates the client's six simple answers into the same facility inputs the
// Consultant view uses, then runs them through computeBid(). No separate
// pricing math lives here — only the translation and the range display.
// ============================================================================


/**
 * answers: {
 *   facility_type: id from CLIENT_QUOTE.facilityTypes,
 *   sqft:          number (exact) or '' / null,
 *   size_range:    id from CLIENT_QUOTE.sizeRanges (used when sqft is empty),
 *   floor_mix:     id from CLIENT_QUOTE.floorMix,
 *   restrooms:     number,
 *   frequency:     id from FREQUENCIES, or 'not_sure',
 * }
 *
 * Returns {
 *   needsReview: bool, reviewReason: string|null,
 *   frequencyId, frequencyAssumed: bool, sqftUsed, sqftIsEstimate,
 *   facility: {...engine inputs at the client's frequency},
 *   cards: [{ frequencyId, label, perWeek, exact, low, high, isPick }],
 *   pick:  the card where isPick === true,
 * }
 */
export function computeClientQuote(answers) {
  const cfg = CLIENT_QUOTE

  // ---- Cases that skip instant pricing --------------------------------------
  if (answers.facility_type === 'other') {
    return review('Facility type "Something Else" — needs a quick call to price.')
  }
  const reviewAddOn = (answers.add_ons || []).find(id => cfg.reviewAddOns.includes(id))
  if (reviewAddOn) {
    const label = cfg.addOns.find(a => a.id === reviewAddOn)?.label ?? reviewAddOn
    return review(`${label} requested — needs eyes on the space before pricing.`)
  }
  const exactSqft = Number(answers.sqft) || 0
  const range = cfg.sizeRanges.find(r => r.id === answers.size_range)
  if (!exactSqft && range && range.sqft == null) {
    return review('Over 20,000 sq ft — priced individually.')
  }
  if (!exactSqft && !range) {
    return review('No square footage given.')
  }

  // ---- Translate answers → engine inputs ------------------------------------
  const sqftUsed = exactSqft || range.sqft
  const sqftIsEstimate = !exactSqft
  const frequencyAssumed = !answers.frequency || answers.frequency === 'not_sure'
  const frequencyId = frequencyAssumed ? cfg.defaultFrequency : answers.frequency

  const toFacility = (sqft, freqId) => {
    const mix = cfg.floorMix.find(m => m.id === answers.floor_mix) ?? cfg.floorMix[1]
    const carpet = Math.round(sqft * mix.carpetShare)
    const bins = Math.max(1, Math.round(sqft / cfg.sqftPerBin))
    return {
      facility_type: answers.facility_type,
      sqft_carpet: carpet,
      sqft_hard_floor: sqft - carpet,
      restrooms: Number(answers.restrooms) || 0,
      trash_bins: bins,
      recycle_bins: bins,
      condition: cfg.defaultCondition,
      frequency: freqId,
    }
  }
  const monthly = (sqft, freqId) =>
    computeBid({ contact: {}, agreement: {}, facility: toFacility(sqft, freqId), areas: {} })
      .calculation.monthly_bid

  // ---- Build the price for one frequency ------------------------------------
  const priceFor = (freqId) => {
    const exact = applyMinimum(monthly(sqftUsed, freqId))
    let low, high
    if (sqftIsEstimate) {
      // Unknown exact size: range spans the size bracket itself.
      low = applyMinimum(monthly(range.low, freqId))
      high = applyMinimum(monthly(range.high, freqId))
    } else {
      low = exact * (1 - cfg.lockPercent)
      high = exact * (1 + cfg.lockPercent)
    }
    return {
      exact: round(exact, 2),
      low: Math.max(roundDown(low, cfg.roundTo), cfg.minimumMonthly || 0),
      high: Math.max(roundUp(high, cfg.roundTo), cfg.minimumMonthly || 0),
    }
  }

  // ---- Side-by-side frequency cards -----------------------------------------
  const ladder = cfg.cardFrequencies.includes(frequencyId)
    ? cfg.cardFrequencies
    : [...cfg.cardFrequencies, frequencyId].sort(
        (a, b) => freqDef(a).perWeek - freqDef(b).perWeek)
  const i = ladder.indexOf(frequencyId)
  const start = Math.max(0, Math.min(i - 1, ladder.length - 3))
  const cardIds = ladder.slice(start, start + 3)

  const cards = cardIds.map(id => ({
    frequencyId: id,
    label: freqDef(id).label,
    perWeek: freqDef(id).perWeek,
    isPick: id === frequencyId,
    ...priceFor(id),
  }))

  // ---- Post-construction (one-time, priced per sq ft per phase) -------------
  let postConstruction = null
  if ((answers.add_ons || []).includes('post_construction')) {
    const phases = postConstructionPhases(answers.pc_phases)
    const exact = postConstructionPrice(sqftUsed, phases).total
    const lo = sqftIsEstimate ? postConstructionPrice(range.low, phases).total : exact * (1 - cfg.lockPercent)
    const hi = sqftIsEstimate ? postConstructionPrice(range.high, phases).total : exact * (1 + cfg.lockPercent)
    postConstruction = {
      phases: postConstructionPrice(sqftUsed, phases).lines,
      exact,
      low: Math.max(roundDown(lo, cfg.roundTo), POST_CONSTRUCTION.minTotal),
      high: Math.max(roundUp(hi, cfg.roundTo), POST_CONSTRUCTION.minTotal),
    }
  }

  return {
    needsReview: false,
    reviewReason: null,
    postConstruction,
    frequencyId,
    frequencyAssumed,
    sqftUsed,
    sqftIsEstimate,
    facility: toFacility(sqftUsed, frequencyId),
    cards,
    pick: cards.find(c => c.isPick),
  }

  function review(reason) {
    return { needsReview: true, reviewReason: reason, cards: [], pick: null }
  }
}

function freqDef(id) {
  return FREQUENCIES.find(f => f.id === id) ?? FREQUENCIES[2]
}
function applyMinimum(n) {
  return Math.max(n, CLIENT_QUOTE.minimumMonthly || 0)
}
function roundDown(n, step) { return Math.floor(n / step) * step }
function roundUp(n, step) { return Math.ceil(n / step) * step }

/** Whole-dollar currency, e.g. "$1,275". */
export function formatWholeDollars(n) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

/** Next N months as { value: 'YYYY-MM', label: 'January 2027' }. */
export function upcomingStartMonths(n = CLIENT_QUOTE.startMonthsAhead, from = new Date()) {
  const out = []
  for (let k = 1; k <= n; k++) {
    const d = new Date(from.getFullYear(), from.getMonth() + k, 1)
    out.push({
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    })
  }
  return out
}

// ---------------------------------------------------------------------------
// Post-construction: one-time, per sq ft per phase (POST_CONSTRUCTION in pricing.js).
// Used by the client quote AND the staff app's one-time job, so numbers match.
// ---------------------------------------------------------------------------

/** Keeps only known phase ids, in rough → standard → final order. Empty → default. */
export function postConstructionPhases(ids) {
  const want = Array.isArray(ids) ? ids : []
  const kept = POST_CONSTRUCTION.phases.filter(p => want.includes(p.id)).map(p => p.id)
  return kept.length ? kept : POST_CONSTRUCTION.defaultPhases
}

/** { lines: [{ id, label, perSqft, amount }], subtotal, total } — total has the $465 floor. */
export function postConstructionPrice(sqft, phaseIds) {
  const n = Number(sqft) || 0
  const lines = POST_CONSTRUCTION.phases
    .filter(p => (phaseIds || []).includes(p.id))
    .map(p => ({ id: p.id, label: p.label, perSqft: p.perSqft, amount: round(n * p.perSqft, 2) }))
  const subtotal = round(lines.reduce((s, l) => s + l.amount, 0), 2)
  return { lines, subtotal, total: lines.length ? Math.max(subtotal, POST_CONSTRUCTION.minTotal) : 0 }
}
