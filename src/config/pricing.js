// ============================================================================
// PRICING CONFIG — Premier Janitorial Bid Calculator
// ============================================================================
// EDIT THIS FILE to change billable rate, production rates, multipliers, etc.
// No other file needs to change. Save, redeploy, done.
// ============================================================================

export const PRICING = {
  // -------- Labor & overhead (informational; only billableRate is used) ------
  cleanerLoadedRate: 30.00,        // $/hr
  supervisorLoadedRate: 38.00,     // $/hr
  supervisionFactor: 0.15,         // 15% of cleaning hours
  blendedLaborRate: 35.70,         // $/hr (cleaner + supervision blended)
  overheadAllocation: 25.00,       // $/hr
  trueCostPerHour: 60.70,          // $/hr
  targetMargin: 0.35,              // 35%+

  // -------- The number that actually drives bids ---------------------------
  // Recurring rates are set per frequency in FREQUENCIES below.
  billableRate: 75.00,             // $/hr, fallback if a frequency has no rate

  // -------- Time-per-task (minutes) ----------------------------------------
  minutesPerRestroom: 6,
  minutesPerBin: 0.5,              // applies to trash + recycle bins
  minutesPerExamRoom: 3,           // medical/dental only: exam rooms + operatories
}

// Production rates (sqft per hour) for cleanable floor area
export const PRODUCTION_RATES = {
  open_office:    3500,
  mixed_office:   3000,
  medical_dental: 2250,
  warehouse:      9000,
  retail:         4500,
  school:         3500,
  church:         4000,
}

// Production rates (sqft per hour) for hard floor, by facility type.
// Warehouse concrete is open and machine-friendly, so it runs much faster.
export const HARD_FLOOR_RATES = {
  open_office:    2000,
  mixed_office:   2000,
  medical_dental: 2000,
  warehouse:      8500,
  retail:         2000,
  school:         2000,
  church:         2000,
}

// Facility type display labels (used in the UI)
export const FACILITY_TYPES = [
  // One office choice. Priced at the open_office rate (3,500 sq ft/hr).
  { id: 'open_office',    label: 'Office',               blurb: 'Admin offices, cubicles, private offices' },
  { id: 'medical_dental', label: 'Medical or Dental',    blurb: 'Exam rooms, lobbies, sanitization-heavy' },
  { id: 'warehouse',      label: 'Warehouse',            blurb: 'Open production or storage areas' },
  { id: 'retail',         label: 'Retail',               blurb: 'Showroom or storefront' },
  { id: 'school',         label: 'School',               blurb: 'Classrooms, hallways, common areas' },
  { id: 'church',         label: 'Church',               blurb: 'Sanctuary, classrooms, common areas' },
]

// Condition multipliers
export const CONDITIONS = [
  { id: 'light',    label: 'Light / Clean',  multiplier: 1.00, blurb: 'Well-maintained, low foot traffic' },
  { id: 'normal',   label: 'Normal',         multiplier: 1.10, blurb: 'Typical commercial wear' },
  { id: 'heavy',    label: 'Heavy',          multiplier: 1.25, blurb: 'High traffic, visible buildup' },
  { id: 'disaster', label: 'Disaster',       multiplier: 1.50, blurb: 'Neglected, deep cleaning required' },
]

// Frequency: cleanings per month, and the billable rate ($/hr) at that frequency
export const FREQUENCIES = [
  { id: '1x_week', label: '1× per week',         perWeek: 1, perMonth: 4.33, billableRate: 75.00 },
  { id: '2x_week', label: '2× per week',         perWeek: 2, perMonth: 8.67, billableRate: 75.00 },
  { id: '3x_week', label: '3× per week',         perWeek: 3, perMonth: 13.00, billableRate: 65.00 },
  { id: '4x_week', label: '4× per week',         perWeek: 4, perMonth: 17.33, billableRate: 65.00 },
  { id: '5x_week', label: '5× per week (M–F)',   perWeek: 5, perMonth: 21.67, billableRate: 62.00 },
  { id: '7x_week', label: '7× per week (daily)', perWeek: 7, perMonth: 30.33, billableRate: 62.00 },
]

// Branding
export const COMPANY = {
  name: 'Premier Janitorial Services LLC',
  shortName: 'Premier Janitorial',
  city: 'Tacoma, WA',
  phone: '(253) 245-1534',
  email: 'joinus@premierjanservices.com',
  website: 'www.premierjanservices.com',
  ownerName: 'Marcus C.',
}

// ============================================================================
// v2 ADDITIONS — Facility areas (Scope of Work)
// ============================================================================
// Each area declares whether it needs a quantity input and lists the tasks
// that should appear in the Scope of Work when the area is selected.
//
// Frequency tags: EV = Each Visit, M = Monthly, Q = Quarterly.
// ============================================================================

export const FACILITY_AREAS = [
  {
    id: 'lobby',
    label: 'Lobby / Reception',
    needsQuantity: false,
    tasks: [
      { freq: 'EV', text: 'Remove trash from all bins and replace liners' },
      { freq: 'EV', text: 'Clean and disinfect all horizontal surfaces, light switches, and door handles' },
      { freq: 'EV', text: 'Vacuum or mop all floor surfaces' },
      { freq: 'EV', text: 'Dust all surfaces' },
      { freq: 'EV', text: 'Clean entrance glass — remove fingerprints and smudges without streaks' },
      { freq: 'M',  text: 'Wipe down all baseboards' },
      { freq: 'M',  text: 'Dust light fixtures and remove cobwebs throughout' },
      { freq: 'M',  text: 'Dust blinds and window frames throughout' },
      { freq: 'M',  text: 'Dust surfaces and underneath furniture and seating' },
    ],
  },
  {
    id: 'offices',
    label: 'Offices / Workstations',
    needsQuantity: false,
    tasks: [
      { freq: 'EV', text: 'Remove trash from all bins and replace liners' },
      { freq: 'EV', text: 'Clean and disinfect all horizontal surfaces, light switches, and door handles' },
      { freq: 'EV', text: 'Vacuum or mop all floor surfaces' },
      { freq: 'EV', text: 'Dust all surfaces' },
      { freq: 'EV', text: 'Vacuum stairs and sanitize handrails (if applicable)' },
      { freq: 'M',  text: 'Dust underside of chairs, desk counters, credenzas, and hutches' },
      { freq: 'M',  text: 'Dust behind monitors, printers, keyboards, mice, and phones' },
      { freq: 'M',  text: 'Wipe down all baseboards' },
      { freq: 'M',  text: 'Dust light fixtures and remove cobwebs throughout' },
      { freq: 'M',  text: 'Dust blinds and window frames throughout' },
    ],
  },
  {
    id: 'restrooms',
    label: 'Restrooms',
    needsQuantity: true,
    quantityLabel: 'Number of restrooms',
    tasks: [
      { freq: 'EV', text: 'Remove trash and replace liners' },
      { freq: 'EV', text: 'Clean and disinfect all light switches and door handles' },
      { freq: 'EV', text: 'Clean and disinfect toilets — seat, bowl interior/exterior, tank, base, and remove water rings' },
      { freq: 'EV', text: 'Clean and disinfect sinks including faucet handles' },
      { freq: 'EV', text: 'Clean mirrors without streaks or marks' },
      { freq: 'EV', text: 'Mop floors and clean baseboards' },
      { freq: 'EV', text: 'Remove recycling from recycling bins' },
      { freq: 'M',  text: 'Remove dirt or stains from inside trash bins' },
      { freq: 'M',  text: 'Vacuum fan vents' },
      { freq: 'M',  text: 'Dust light fixtures, underneath sinks, and remove cobwebs' },
      { freq: 'M',  text: 'Dust underneath cabinets and corners of walls' },
    ],
  },
  {
    id: 'breakroom',
    label: 'Break Room / Kitchen',
    needsQuantity: false,
    tasks: [
      { freq: 'EV', text: 'Remove trash from all bins and replace liners' },
      { freq: 'EV', text: 'Clean and disinfect all horizontal surfaces, light switches, and door handles' },
      { freq: 'EV', text: 'Clean sink and faucet handles' },
      { freq: 'EV', text: 'Wipe down exterior of appliances' },
      { freq: 'EV', text: 'Sweep and mop floor' },
      { freq: 'M',  text: 'Remove dirt or stains from inside trash and recycling bins' },
      { freq: 'M',  text: 'Dust surfaces and underneath furniture and seating' },
      { freq: 'M',  text: 'Wipe down all baseboards' },
      { freq: 'M',  text: 'Dust light fixtures and remove cobwebs throughout' },
    ],
  },
  {
    id: 'conference',
    label: 'Conference Rooms',
    needsQuantity: true,
    quantityLabel: 'Number of conference rooms',
    tasks: [
      { freq: 'EV', text: 'Remove trash from all bins and replace liners' },
      { freq: 'EV', text: 'Clean and disinfect tables, chairs, and surfaces' },
      { freq: 'EV', text: 'Vacuum or mop all floor surfaces' },
      { freq: 'EV', text: 'Wipe down whiteboards (if requested)' },
      { freq: 'M',  text: 'Dust light fixtures and remove cobwebs' },
      { freq: 'M',  text: 'Wipe down all baseboards' },
    ],
  },
  {
    id: 'stairs',
    label: 'Stairs / Multiple Floors',
    needsQuantity: false,
    tasks: [
      { freq: 'EV', text: 'Vacuum or mop all stair surfaces' },
      { freq: 'EV', text: 'Sanitize handrails along the full length of staircases' },
      { freq: 'EV', text: 'Spot-clean walls along stairwells' },
      { freq: 'M',  text: 'Dust baseboards, ledges, and corners of stairwells' },
      { freq: 'M',  text: 'Dust light fixtures and remove cobwebs' },
    ],
  },
  {
    id: 'hallways',
    label: 'Hallways / Common Areas',
    needsQuantity: false,
    tasks: [
      { freq: 'EV', text: 'Vacuum or mop all floor surfaces' },
      { freq: 'EV', text: 'Spot-clean walls and doors' },
      { freq: 'EV', text: 'Empty trash receptacles in common areas' },
      { freq: 'M',  text: 'Dust baseboards' },
      { freq: 'M',  text: 'Dust light fixtures and remove cobwebs' },
    ],
  },
]

// ============================================================================
// Insurance wording for the client self-serve quote PDF.
// Staff proposal wording and terms live in src/config/proposal.js.
// ============================================================================

export const AGREEMENT = {
  insuranceText:
    'Premier Janitorial Services LLC maintains $2,000,000 general liability ' +
    'coverage and a $10,000 janitorial bond. Certificates of insurance are ' +
    'available upon request.',
}

// ============================================================================
// v3 ADDITIONS — Client self-serve quote (/quote)
// ============================================================================
// Settings for the client-facing quote wizard. The client quote runs through
// the SAME computeBid() engine and the SAME rates above — these settings only
// translate the client's six simple answers into engine inputs and control
// how the price range is shown.
// ============================================================================

export const CLIENT_QUOTE = {
  // Price lock: client sees exact price -/+ this percent.
  lockPercent: 0.15,

  // Range ends are rounded to the nearest this many dollars.
  roundTo: 25,

  // Condition assumed for every client quote (confirmed at the walkthrough).
  defaultCondition: 'normal',

  // Frequency used when the client picks "Not sure yet".
  defaultFrequency: '3x_week',

  // Trash bins AND recycling bins estimated per this many sq ft (each).
  // e.g. 500 → a 6,000 sq ft space = 12 trash + 12 recycling bins.
  sqftPerBin: 500,

  // Floor mix answers → share of total sq ft that is carpet.
  // `short` is the wording shown on the price screen and the PDF.
  floorMix: [
    { id: 'mostly_carpet', label: 'Mostly carpet',                       short: 'mostly carpet',     blurb: 'Offices, cubicles, carpeted rooms', carpetShare: 0.8 },
    { id: 'half',          label: 'About half carpet, half hard floor',  short: 'carpet + hard floor', blurb: 'A mix of both',                   carpetShare: 0.5 },
    { id: 'mostly_hard',   label: 'Mostly hard floor',                   short: 'mostly hard floor', blurb: 'Tile, VCT, concrete, LVP',          carpetShare: 0.2 },
  ],

  // Size ranges for clients who don't know exact square footage.
  // `sqft` = the value priced; low/high widen the shown range.
  sizeRanges: [
    { id: 'xs', label: 'Under 2,500 sq ft',       sqft: 1750,  low: 1000,  high: 2500 },
    { id: 's',  label: '2,500 – 5,000 sq ft',     sqft: 3750,  low: 2500,  high: 5000 },
    { id: 'm',  label: '5,000 – 10,000 sq ft',    sqft: 7500,  low: 5000,  high: 10000 },
    { id: 'l',  label: '10,000 – 20,000 sq ft',   sqft: 15000, low: 10000, high: 20000 },
    { id: 'xl', label: 'Over 20,000 sq ft',       sqft: null,  low: 20000, high: null },  // → review, no instant price
  ],

  // Frequencies offered as side-by-side cards on the price screen.
  // The client's pick is always shown, plus its neighbors from this list.
  cardFrequencies: ['1x_week', '2x_week', '3x_week', '5x_week', '7x_week'],

  // Facility types offered to clients, with client-friendly labels.
  // `id` must match a key in PRODUCTION_RATES; 'other' → review, no price.
  facilityTypes: [
    // One office choice for clients, priced the same as the staff app's
    // "Office" (open_office, 3,500 sq ft/hr). Marcus, Dec 21 2026: they match.
    { id: 'open_office',    label: 'Office' },
    { id: 'medical_dental', label: 'Medical or Dental' },
    { id: 'warehouse',      label: 'Warehouse' },
    { id: 'retail',         label: 'Retail' },
    { id: 'school',         label: 'School' },
    { id: 'church',         label: 'Church' },
    { id: 'other',          label: 'Something Else' },
  ],

  // Optional add-ons — shown to the client, quoted separately, never priced.
  addOns: [
    { id: 'strip_wax',        label: 'Floor strip & wax' },
    { id: 'carpet_extract',   label: 'Carpet extraction' },
    { id: 'windows',          label: 'Interior windows' },
    { id: 'electrostatic',    label: 'Electrostatic disinfection' },
    { id: 'post_construction', label: 'Post-construction cleanup' },
  ],

  // Months ahead offered for the start-month dropdown (service starts the
  // first week of the chosen month).
  startMonthsAhead: 3,

  // Minimum monthly price. No range end is ever shown below this. The client
  // never sees the word "minimum" — just a price at or above it.
  minimumMonthly: 465,

  // Add-ons that need eyes on the space: picking one skips instant pricing
  // and sends the quote to review. (Post-construction now has its own price below.)
  reviewAddOns: [],
}

// ============================================================================
// Post-construction cleaning — ONE-TIME price per sq ft, per phase.
// Same rates in the client quote and the staff app (Marcus, Dec 21 2026).
// Total never goes below the one-time floor ($465).
// ============================================================================

export const POST_CONSTRUCTION = {
  phases: [
    { id: 'rough',    label: 'Rough clean',    perSqft: 0.40, blurb: 'Debris, dust and leftovers removed while trades finish up' },
    { id: 'standard', label: 'Standard clean', perSqft: 0.35, blurb: 'Full top-to-bottom clean once construction is done' },
    { id: 'final',    label: 'Final clean',    perSqft: 0.30, blurb: 'Move-in ready detail clean and touch-ups' },
  ],
  defaultPhases: ['final'],
  minTotal: 465,
}
