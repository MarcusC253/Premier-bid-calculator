// ============================================================================
// Branded PDF proposal for the client self-serve quote.
// Pure pdf-lib (no fonts to download): Times for headings, Helvetica for body.
// ============================================================================

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { COMPANY, FACILITY_AREAS, CLIENT_QUOTE, AGREEMENT } from '../../src/config/pricing.js'

const INK = rgb(10 / 255, 22 / 255, 40 / 255)
const NAVY = rgb(80 / 255, 108 / 255, 144 / 255)
const MUTED = rgb(126 / 255, 151 / 255, 184 / 255)
const GOLD = rgb(200 / 255, 166 / 255, 113 / 255)
const RULE = rgb(221 / 255, 229 / 255, 238 / 255)
const PAPER = rgb(244 / 255, 241 / 255, 236 / 255)

const PAGE_W = 612, PAGE_H = 792, M = 54 // letter, 0.75in margins

// Which areas go in the proposal's scope of work, by facility type.
const DEFAULT_AREAS = {
  open_office:    ['lobby', 'offices', 'restrooms', 'breakroom', 'conference', 'hallways'],
  mixed_office:   ['lobby', 'offices', 'restrooms', 'breakroom', 'conference', 'hallways'],
  medical_dental: ['lobby', 'offices', 'restrooms', 'breakroom', 'hallways'],
  warehouse:      ['offices', 'restrooms', 'breakroom', 'hallways'],
  retail:         ['lobby', 'restrooms', 'breakroom', 'hallways'],
  school:         ['lobby', 'offices', 'restrooms', 'breakroom', 'hallways', 'stairs'],
  church:         ['lobby', 'offices', 'restrooms', 'breakroom', 'hallways'],
}

const FREQ_TAG = { EV: 'Each visit', M: 'Monthly', Q: 'Quarterly' }

/**
 * @returns {Promise<Uint8Array>}
 */
export async function buildProposalPdf({ leadId, contact, answers, quote, acceptLink, startMonthLabel }) {
  const pdf = await PDFDocument.create()
  pdf.setTitle(`Cleaning Proposal — ${contact.business_name}`)
  pdf.setAuthor(COMPANY.name)

  const fonts = {
    serif: await pdf.embedFont(StandardFonts.TimesRomanBold),
    sans: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  }

  let page, y
  const newPage = () => {
    page = pdf.addPage([PAGE_W, PAGE_H])
    y = PAGE_H - M
  }
  const ensure = (h) => { if (y - h < M + 20) { footer(); newPage() } }
  const footer = () => {
    page.drawLine({ start: { x: M, y: M - 6 }, end: { x: PAGE_W - M, y: M - 6 }, thickness: 0.5, color: RULE })
    text(`${COMPANY.name}  ·  ${COMPANY.phone}  ·  ${COMPANY.website}  ·  Proposal ${leadId}`,
      { x: M, y: M - 20, size: 8, font: fonts.sans, color: MUTED })
  }
  const text = (s, { x = M, y: yy = y, size = 10, font = fonts.sans, color = INK } = {}) =>
    page.drawText(clean(s), { x, y: yy, size, font, color })

  /** Wrapped paragraph; advances y. */
  const para = (s, { size = 10, font = fonts.sans, color = INK, x = M, width = PAGE_W - 2 * M, gap = 4 } = {}) => {
    const lines = wrap(clean(s), font, size, width)
    for (const line of lines) {
      ensure(size + gap)
      text(line, { x, y: y - size, size, font, color })
      y -= size + gap
    }
  }
  const heading = (s) => {
    ensure(40)
    y -= 14
    text(s.toUpperCase(), { y: y - 9, size: 9, font: fonts.bold, color: NAVY })
    y -= 16
    page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 0.5, color: RULE })
    y -= 10
  }

  // ---- Page 1 header band ---------------------------------------------------
  newPage()
  page.drawRectangle({ x: 0, y: PAGE_H - 110, width: PAGE_W, height: 110, color: INK })
  text('Premier Janitorial', { x: M, y: PAGE_H - 58, size: 22, font: fonts.serif, color: rgb(1, 1, 1) })
  text('COMMERCIAL CLEANING  ·  ' + COMPANY.city.toUpperCase(), { x: M, y: PAGE_H - 78, size: 8.5, font: fonts.bold, color: GOLD })
  const right = (s, yy, size, font, color) =>
    text(s, { x: PAGE_W - M - font.widthOfTextAtSize(clean(s), size), y: yy, size, font, color })
  right('Cleaning Proposal', PAGE_H - 56, 14, fonts.serif, rgb(1, 1, 1))
  right(`${leadId}  ·  ${longDate(new Date())}`, PAGE_H - 76, 8.5, fonts.sans, MUTED)
  y = PAGE_H - 140

  // ---- Prepared for ---------------------------------------------------------
  text('PREPARED FOR', { y, size: 8, font: fonts.bold, color: NAVY }); y -= 16
  text(contact.business_name, { y, size: 14, font: fonts.serif }); y -= 15
  para(`${contact.contact_name}  ·  ${contact.site_address}`, { size: 10, color: NAVY })

  // ---- Price box ------------------------------------------------------------
  const pick = quote.pick
  const facilityLabel = CLIENT_QUOTE.facilityTypes.find(t => t.id === answers.facility_type)?.label ?? ''
  const floorLabel = CLIENT_QUOTE.floorMix.find(m => m.id === answers.floor_mix)?.short
  y -= 14
  const boxH = 108
  page.drawRectangle({ x: M, y: y - boxH, width: PAGE_W - 2 * M, height: boxH, color: PAPER })
  page.drawRectangle({ x: M, y: y - boxH, width: 4, height: boxH, color: GOLD })
  text('ESTIMATED MONTHLY INVESTMENT', { x: M + 20, y: y - 22, size: 8, font: fonts.bold, color: NAVY })
  text(`${money(pick.low)} – ${money(pick.high)}`, { x: M + 20, y: y - 52, size: 26, font: fonts.serif })
  text(`${pick.label}  ·  ${quote.sqftIsEstimate ? 'about ' : ''}${quote.sqftUsed.toLocaleString('en-US')} sq ft${floorLabel ? `, ${floorLabel}` : ''}  ·  ${facilityLabel}  ·  ${answers.restrooms} restroom${Number(answers.restrooms) === 1 ? '' : 's'}`,
    { x: M + 20, y: y - 72, size: 9.5, color: NAVY })
  text(`Price locked within ±${Math.round(CLIENT_QUOTE.lockPercent * 100)}% pending your walkthrough.`,
    { x: M + 20, y: y - 90, size: 9.5, font: fonts.bold })
  y -= boxH + 8
  para(
    'Your final price stays within this range unless the space is very different from what you entered ' +
    '(for example, square footage off by more than 15%). If that happens, we send an updated quote before anything is billed.',
    { size: 8.5, color: NAVY })

  // ---- Other frequencies ------------------------------------------------------
  const others = quote.cards.filter(c => !c.isPick)
  if (others.length) {
    heading('Other options')
    for (const c of others) {
      ensure(16)
      text(c.label, { y: y - 10, size: 10 })
      right(`${money(c.low)} – ${money(c.high)} / month`, y - 10, 10, fonts.sans, INK)
      y -= 16
    }
  }

  // ---- Next steps -------------------------------------------------------------
  heading('How to get started')
  const steps = [
    'Tap "Book my walkthrough" in your email, or use the link below.',
    'We call you within one business day to set a time for a short in-person walkthrough of your space.',
    'After the walkthrough we send your final price and service agreement to review and sign.',
    startMonthLabel
      ? `We plan your first clean for the first week of ${startMonthLabel}.`
      : 'We plan your first clean for the first week of the month you choose.',
  ]
  steps.forEach((s, i) => {
    ensure(28)
    text(`${i + 1}`, { y: y - 10, size: 10, font: fonts.bold, color: GOLD })
    para(s, { x: M + 18, width: PAGE_W - 2 * M - 18 })
    y -= 2
  })
  ensure(30)
  y -= 4
  text('Book your walkthrough online:', { y: y - 10, size: 9, font: fonts.bold })
  y -= 14
  para(acceptLink, { size: 7.5, color: NAVY })

  // ---- Extra services ---------------------------------------------------------
  const pc = quote.postConstruction
  if (pc) {
    heading('Post-construction cleanup (one-time)')
    ensure(16)
    text(pc.phases.map(p => p.label).join(' + '), { y: y - 10, size: 10 })
    right(`${money(pc.low)} – ${money(pc.high)} one-time`, y - 10, 10, fonts.sans, INK)
    y -= 16
    para('Billed once, separate from the monthly price. Confirmed at your walkthrough.', { size: 8.5, color: NAVY })
  }

  const addOns = (answers.add_ons || [])
    .filter(id => !(pc && id === 'post_construction'))
    .map(id => CLIENT_QUOTE.addOns.find(a => a.id === id)?.label).filter(Boolean)
  if (addOns.length) {
    heading('Extra services you asked about')
    para(`${addOns.join(', ')}. These are quoted separately and are not included in the monthly price above. We will follow up with pricing.`)
  }

  // ---- Scope of work ----------------------------------------------------------
  heading('Scope of work')
  para('Every option above includes the full scope below. It is confirmed and finalized after your walkthrough.', { size: 9, color: NAVY })
  y -= 4
  const areaIds = DEFAULT_AREAS[answers.facility_type] ?? DEFAULT_AREAS.mixed_office
  for (const id of areaIds) {
    const area = FACILITY_AREAS.find(a => a.id === id)
    if (!area) continue
    ensure(70)  // keep an area's heading with its first few tasks
    y -= 6
    const label = id === 'restrooms' ? `${area.label} (${answers.restrooms})` : area.label
    text(label, { y: y - 10, size: 10.5, font: fonts.bold })
    y -= 16
    for (const t of area.tasks) {
      const tag = FREQ_TAG[t.freq] ?? t.freq
      ensure(14)
      text(tag, { x: M + 6, y: y - 9, size: 7.5, font: fonts.bold, color: MUTED })
      para(t.text, { x: M + 66, width: PAGE_W - 2 * M - 66, size: 9, gap: 3 })
    }
  }

  // ---- Insurance + terms note -------------------------------------------------
  heading('Insurance and agreement')
  para(AGREEMENT.insuranceText, { size: 9 })
  y -= 4
  para('This proposal is an estimate, not a contract. Your full Service Agreement is provided for signature after your walkthrough confirms the price.', { size: 9, color: NAVY })

  footer()
  return pdf.save()
}

// ---------------------------------------------------------------------------

function wrap(s, font, size, width) {
  const words = s.split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (font.widthOfTextAtSize(test, size) <= width) { line = test; continue }
    if (line) lines.push(line)
    // Very long tokens (URLs): hard-break them.
    let rest = w
    while (font.widthOfTextAtSize(rest, size) > width) {
      let n = rest.length
      while (n > 1 && font.widthOfTextAtSize(rest.slice(0, n), size) > width) n--
      lines.push(rest.slice(0, n))
      rest = rest.slice(n)
    }
    line = rest
  }
  if (line) lines.push(line)
  return lines
}

// Standard PDF fonts only cover WinAnsi; swap characters they can't draw.
function clean(s) {
  return String(s ?? '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/×/g, 'x').replace(/→/g, '->')
    .replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ–—•€…]/g, '')
}

function money(n) {
  return Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

function longDate(d) {
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Los_Angeles' })
}
