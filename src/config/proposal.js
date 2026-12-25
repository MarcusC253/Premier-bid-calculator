// ============================================================================
// PROPOSAL RULES — the one place Premier's proposal wording lives.
// ============================================================================
// Every staff proposal (recurring or one-time) is built from this file.
// Change a term here, redeploy, and every new proposal uses it.
// Wording matches the proposals Marcus sent in Dec 2026 (Foss, Bishop Cuts).
// ============================================================================

export const PROPOSAL_COMPANY = {
  legalName: 'Premier Janitorial Services LLC',
  displayName: 'Premier Janitorial Services',
  tagline: 'Commercial cleaning · Tacoma, WA · since 2015',
  phone: '(253) 245-1534',
  // Proposals come from and list joinus@: client replies land in GoHighLevel
  // and stop the post-proposal follow-up workflow.
  email: 'joinus@premierjanservices.com',
  website: 'www.premierjanservices.com',
  signer: 'Marcus C.',
}

export const INSURANCE_TERM =
  'Premier Janitorial Services LLC carries $2,000,000 general liability coverage and a ' +
  '$10,000 janitorial bond. A certificate of insurance is available on request.'

export const DUSTING_TERM = 'Dusting is limited to surfaces 12 feet or lower.'

export const COLLECTIONS_TERM =
  'If a balance remains owed after the due date, Premier Janitorial Services LLC reserves the ' +
  'right to send the account to collections for the balance owed and any additional fees ' +
  'incurred during the collection process.'

// Recurring: termination notice, cure period and early-cancel multiple.
export const RECURRING_RULES = {
  noticeDays: 20,
  cureDays: 30,
  earlyCancelMultiple: 2.5,
  minMonthly: 465, // floor price (Marcus, Dec 17 2026): the calculator never quotes below this
  costOfLivingPct: 3, // yearly cost of living increase (Marcus, Dec 25 2026)
}

// One-time jobs: billable labor rate and payment terms.
export const ONE_TIME_RULES = {
  hourlyRate: 75,
  paymentTerms: 'Net 15 (within 15 days of the invoice date) after services are rendered',
  fixWithinHours: 24,
  minTotal: 465, // floor price applies to one-time jobs too (Marcus, Dec 17 2026)
}

// Optional restroom supplies add-on (recurring only). Price is entered per
// proposal; Premier's rule is Costco cost x 1.20.
// Appliance cleaning add-ons, price PER OCCURRENCE (Marcus, Dec 18 2026).
// Recurring: price x times per month, folded into the monthly price. One-time: once.
// The client sees the task in the scope, not a separate price.
export const APPLIANCE_ADDONS = [
  { id: 'microwave', label: 'Microwave cleaning', task: 'Clean microwave', price: 20 },
  { id: 'fridge', label: 'Refrigerator cleaning', task: 'Clean refrigerator', price: 35 },
]

export const SUPPLIES_ADDON = {
  label: 'Premier supplies restroom consumables (toilet paper, trash liners, seat covers). Check the box to add.',
  items: 'toilet paper, trash liners, and seat covers',
}

const money = (n) =>
  Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })

/**
 * Numbered terms for a proposal.
 * p = { kind: 'recurring'|'one_time', clientName, total, startLabel, serviceDays,
 *       suppliesOffered, suppliesPrice }
 */
export function buildTerms(p) {
  const client = p.clientName || 'the client'
  const start = p.startLabel || 'TBD'

  if (p.kind === 'one_time') {
    return [
      'This Agreement is for a one-time cleaning service.',
      `The total cost of service will be ${money(p.total)}, payable ${ONE_TIME_RULES.paymentTerms}.`,
      `Date of service is ${start}. Cleaning will be scheduled on a date and time agreed upon by ${client} and Premier Janitorial Services LLC.`,
      'Cleaning supplies and equipment to perform this service will be supplied by Premier Janitorial Services LLC.',
      DUSTING_TERM,
      `If any part of the service does not meet ${client}'s standards, ${client} will notify Premier Janitorial Services LLC, and the issue will be addressed within ${ONE_TIME_RULES.fixWithinHours} hours.`,
      INSURANCE_TERM,
      COLLECTIONS_TERM,
    ]
  }

  const r = RECURRING_RULES
  const supplies = p.suppliesOffered && Number(p.suppliesPrice) > 0
    ? ` If the optional supplies box is checked, Premier Janitorial Services LLC will also supply ${SUPPLIES_ADDON.items} for ${money(p.suppliesPrice)} per month; otherwise, these items are supplied by ${client}.`
    : ` Restroom paper products, hand soap, and trash liners are supplied by ${client}.`
  const days = p.serviceDays ? `Service will be performed ${p.serviceDays}, at times agreed upon by ${client} and Premier Janitorial Services LLC.` :
    `Service days and times will be agreed upon by ${client} and Premier Janitorial Services LLC.`
  const fee = Number(p.total) * r.earlyCancelMultiple
  return [
    'This is a monthly service agreement that continues month to month until terminated as described below.',
    `The cost of service is ${money(p.total)} per month, payable on the 1st of the month following the month of service.`,
    `To keep up with the rising cost of living, the monthly cost of service will increase by ${r.costOfLivingPct}% each year on the anniversary of the start date.`,
    `Start date is ${start}. ${days}`,
    `Cleaning chemicals and equipment to perform this service will be supplied by Premier Janitorial Services LLC.${supplies}`,
    DUSTING_TERM,
    `Either party may terminate this agreement by giving ${r.noticeDays} calendar days written notice.`,
    `If any part of the service does not meet ${client}'s standards, ${client} will give Premier Janitorial Services LLC a written warning, and Premier Janitorial Services LLC will have ${r.cureDays} days to correct the issue.`,
    `If ${client} cancels service without the required written notice, ${client} will pay a cancellation fee equal to ${r.earlyCancelMultiple} times the monthly service fee${p.suppliesOffered ? ', excluding optional supplies' : ''} (${money(fee)}).`,
    INSURANCE_TERM,
    COLLECTIONS_TERM,
  ]
}

// ---------------------------------------------------------------------------
// One-time scope blocks. Staff tick the blocks that apply; each prints with
// its tasks. Dusting lines carry the 12 ft limit.
// ---------------------------------------------------------------------------
export const ONE_TIME_SCOPE = [
  {
    id: 'deep_clean',
    label: 'Deep clean (all areas)',
    tasks: [
      'Clean and disinfect counters, workstations, and all horizontal surfaces',
      'Clean mirrors and entrance glass streak-free',
      'Wipe down and sanitize chairs and waiting-area seating',
      'Clean and disinfect light switches, door handles, and high-touch points',
      'High and low dusting: light fixtures, vents, ledges, and cobwebs (up to 12 ft; surfaces above 12 ft are not included)',
      'Hand-wipe all baseboards and doors; spot-clean walls',
      'Remove all trash and replace liners',
    ],
  },
  {
    id: 'restrooms',
    label: 'Restrooms',
    tasks: [
      'Clean and disinfect toilets: seat, bowl, tank, and base, and remove water rings',
      'Clean and disinfect sinks, faucet handles, and dispensers',
      'Clean mirrors streak-free',
      'Detail-clean partitions, walls, and baseboards',
      'Mop floors',
    ],
  },
  {
    id: 'breakroom',
    label: 'Break room / kitchen',
    tasks: [
      'Clean and disinfect counters, tables, and sink',
      'Wipe down exterior of appliances and cabinet fronts',
      'Sweep and mop floor',
    ],
  },
  {
    id: 'floors_scrub',
    label: 'Floors',
    tasks: [
      'Sweep and dust-mop all hard floors, including edges and corners',
      'Machine scrub all floor areas and recover dirty water',
      'Final rinse and dry so the floor is ready for use',
    ],
  },
  {
    id: 'carpet',
    label: 'Carpet',
    tasks: [
      'Vacuum all carpeted areas, including edges and corners',
      'Spot-treat visible stains',
    ],
  },
]
