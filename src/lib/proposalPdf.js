// ============================================================================
// Staff proposal PDF (recurring + one-time). Built with pdf-lib, so the same
// file runs in the browser (preview) and in a Netlify function (send/sign).
// Layout follows the one-page proposals sent in Dec 2026.
// ============================================================================

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { PROPOSAL_COMPANY as CO } from '../config/proposal.js'

const INK = rgb(10 / 255, 22 / 255, 40 / 255)
const NAVY = rgb(50 / 255, 74 / 255, 110 / 255)
const MUTED = rgb(80 / 255, 108 / 255, 144 / 255)
const GOLD = rgb(200 / 255, 166 / 255, 113 / 255)
const RULE = rgb(221 / 255, 229 / 255, 238 / 255)
const FAINT = rgb(238 / 255, 241 / 255, 245 / 255)

const W = 612, H = 792, M = 36 // letter, 0.5in margins

/**
 * @param {object} p  output of buildProposal()
 * @param {object} [opts] { signature: { name, date } } to stamp a signed copy
 * @returns {Promise<Uint8Array>}
 */
export async function buildStaffProposalPdf(p, opts = {}) {
  const pdf = await PDFDocument.create()
  pdf.setTitle(`${p.title} — ${p.client.business}`)
  pdf.setAuthor(CO.legalName)
  const F = {
    reg: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    sig: await pdf.embedFont(StandardFonts.HelveticaBoldOblique),
  }

  let page, y
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M }
  const ensure = (h) => { if (y - h < M + 24) { footer(); newPage() } }
  const txt = (s, x, yy, size = 9, font = F.reg, color = INK) =>
    page.drawText(clean(s), { x, y: yy, size, font, color })
  const rightTxt = (s, xr, yy, size = 9, font = F.reg, color = INK) =>
    txt(s, xr - font.widthOfTextAtSize(clean(s), size), yy, size, font, color)
  const para = (s, { x = M, width = W - 2 * M, size = 9, font = F.reg, color = INK, lead = 2.4 } = {}) => {
    for (const line of wrap(clean(s), font, size, width)) {
      ensure(size + lead)
      txt(line, x, y - size, size, font, color)
      y -= size + lead
    }
  }
  const h2 = (s) => {
    ensure(34)
    y -= 10
    txt(s, M, y - 12, 12, F.bold, rgb(31 / 255, 53 / 255, 86 / 255))
    y -= 16
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.75, color: RULE })
    y -= 6
  }
  const footer = () => {
    const s = `${CO.legalName}  ·  ${CO.phone}  ·  ${CO.email}  ·  ${CO.website}`
    txt(s, (W - F.reg.widthOfTextAtSize(clean(s), 8)) / 2, M - 8, 8, F.reg, MUTED)
  }

  // ---- Header ---------------------------------------------------------------
  newPage()
  page.drawRectangle({ x: M, y: y - 34, width: 34, height: 34, color: INK })
  txt('P', M + 10, y - 26, 20, F.bold, GOLD)
  txt(CO.displayName, M + 44, y - 15, 15, F.bold)
  txt(CO.tagline.toUpperCase(), M + 44, y - 29, 7.5, F.reg, MUTED)
  rightTxt(`Proposal date: ${p.date}`, W - M, y - 8, 9, F.reg, NAVY)
  rightTxt(CO.phone, W - M, y - 20, 9, F.reg, NAVY)
  rightTxt(CO.email, W - M, y - 32, 9, F.reg, NAVY)
  y -= 44
  page.drawRectangle({ x: M, y: y - 3, width: W - 2 * M, height: 3, color: GOLD })
  y -= 12

  // ---- Title + prepared for / service ---------------------------------------
  txt(p.title, M, y - 17, 17, F.bold)
  y -= 30
  const colW = (W - 2 * M - 24) / 2
  const left = ['Prepared for', p.client.business, p.client.contact && `Attn: ${p.client.contact}`, p.client.email, p.client.address].filter(Boolean)
  const right = ['Service', ...p.service].filter(Boolean)
  const colLines = (arr, x) => {
    let yy = y
    arr.forEach((s, i) => {
      for (const line of wrap(clean(s), i === 0 ? F.bold : F.reg, 9.5, colW)) {
        txt(line, x, yy - 9.5, 9.5, i === 0 ? F.bold : F.reg)
        yy -= 12
      }
    })
    return yy
  }
  y = Math.min(colLines(left, M), colLines(right, M + colW + 24))

  // ---- Scope ------------------------------------------------------------------
  if (p.scope.length) {
    h2('Scope of work')
    if (p.scopeLegend) { para(p.scopeLegend, { size: 8, color: MUTED }); y -= 2 }
    // Two columns when it fits on this page (keeps most proposals to one page).
    const cw = (W - 2 * M - 24) / 2
    const laid = p.scope.map(b => ({
      label: b.label,
      tasks: b.tasks.map(t => wrap(clean(t), F.reg, 8.4, cw - 12)),
    }))
    const hOf = (b) => 15 + b.tasks.reduce((s, l) => s + l.length * 10.2, 0)
    const total = laid.reduce((s, b) => s + hOf(b), 0)
    const cols = [[], []]; let acc = 0, ci = 0
    for (const b of laid) {
      if (ci === 0 && cols[0].length && acc + hOf(b) / 2 > total / 2) ci = 1
      cols[ci].push(b); acc += hOf(b)
    }
    const colH = cols.map(c => c.reduce((s, b) => s + hOf(b), 0))
    const twoCol = p.scope.length > 1 && Math.max(...colH) < y - M - 24
    if (twoCol) {
      const top = y
      const ends = cols.map((c, ci) => {
        let yy = top
        const x = M + ci * (cw + 24)
        for (const b of c) {
          yy -= 3
          txt(b.label, x, yy - 9.5, 9.5, F.bold); yy -= 12.5
          for (const lines of b.tasks) {
            txt('•', x + 2, yy - 8.4, 8.4, F.reg, MUTED)
            for (const line of lines) { txt(line, x + 12, yy - 8.4, 8.4); yy -= 10.2 }
          }
        }
        return yy
      })
      y = Math.min(...ends)
    }
    for (const block of twoCol ? [] : p.scope) {
      ensure(30)
      y -= 3
      para(block.label, { font: F.bold, size: 9.5 })
      for (const t of block.tasks) {
        const lines = wrap(clean(t), F.reg, 8.8, W - 2 * M - 14)
        ensure(lines.length * 11)
        txt('•', M + 4, y - 8.8, 8.8, F.reg, MUTED)
        lines.forEach((line) => { txt(line, M + 14, y - 8.8, 8.8); y -= 11 })
      }
    }
  }
  if (p.notes.length) {
    h2('Site notes')
    for (const n of p.notes) para(`•  ${n}`, { size: 8.8 })
  }

  // ---- Investment ---------------------------------------------------------------
  h2('Investment')
  const row = (label, amount, { bold = false, size = 9.5, boxed = false, color = INK } = {}) => {
    const lw = W - 2 * M - 130
    const lines = wrap(clean(label), bold ? F.bold : F.reg, size, lw - (boxed ? 16 : 0))
    ensure(lines.length * (size + 3) + 8)
    if (boxed) page.drawRectangle({ x: M, y: y - size - 1, width: 9, height: 9, borderColor: INK, borderWidth: 1.2 })
    rightTxt(amount, W - M, y - size, size, bold ? F.bold : F.reg, color)
    lines.forEach((line) => { txt(line, M + (boxed ? 16 : 0), y - size, size, bold ? F.bold : F.reg, color); y -= size + 3 })
    y -= 4
    page.drawLine({ start: { x: M, y: y + 2 }, end: { x: W - M, y: y + 2 }, thickness: 0.5, color: FAINT })
  }
  for (const it of p.items) row(it.label, `${money(it.amount)}${it.suffix || ''}`)
  if (p.optional) row(p.optional.label, `+ ${money(p.optional.amount)} / month`, { boxed: true })
  ensure(24)
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1.5, color: INK })
  y -= 4
  row(p.totalLabel, `${money(p.total)}${p.totalSuffix}`, { bold: true, size: 12 })
  if (p.optional) row('With optional supplies', `${money(p.optional.withTotal)} / month`, { color: NAVY, size: 9 })

  // ---- Terms ------------------------------------------------------------------------
  // Keep the terms (and the signature lines) together: if they don't all fit
  // on this page, start them on a fresh page.
  const termLines = p.terms.map((t) => wrap(clean(t), F.reg, 8.8, W - 2 * M - 16))
  const termsHeight = 34 + termLines.reduce((h, l) => h + l.length * 11 + 1.5, 0) + 64
  if (y - termsHeight < M + 24) { footer(); newPage() }
  h2('Terms and conditions')
  p.terms.forEach((t, i) => {
    const lines = termLines[i]
    ensure(lines.length * 11 + 2)
    txt(`${i + 1}.`, M, y - 8.8, 8.8, F.bold, NAVY)
    lines.forEach((line) => { txt(line, M + 16, y - 8.8, 8.8); y -= 11 })
    y -= 1.5
  })

  // ---- Signatures ---------------------------------------------------------------------
  ensure(64)
  y -= 34
  const sw = (W - 2 * M - 40) / 2
  const sig = opts.signature
  if (sig) {
    txt(sig.name, M, y + 6, 15, F.sig, rgb(17 / 255, 38 / 255, 92 / 255))
    rightTxt(sig.date, M + sw, y + 6, 9, F.reg, NAVY)
  }
  // Premier signs when it sends the proposal.
  txt(CO.signer, M + sw + 40, y + 6, 15, F.sig, rgb(17 / 255, 38 / 255, 92 / 255))
  if (p.date) rightTxt(p.date, W - M, y + 6, 9, F.reg, NAVY)
  page.drawLine({ start: { x: M, y }, end: { x: M + sw, y }, thickness: 0.75, color: INK })
  page.drawLine({ start: { x: M + sw + 40, y }, end: { x: W - M, y }, thickness: 0.75, color: INK })
  txt(sig ? 'Client signature (signed electronically) / date' : 'Client signature / date', M, y - 11, 9, F.reg, NAVY)
  txt(`${CO.signer}, ${CO.legalName}`, M + sw + 40, y - 11, 9, F.reg, NAVY)
  y -= 18
  if (sig?.detail) para(sig.detail, { size: 7.5, color: MUTED })

  footer()
  return pdf.save()
}

// ---------------------------------------------------------------------------

function wrap(s, font, size, width) {
  const out = []
  let line = ''
  for (const w of s.split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${w}` : w
    if (font.widthOfTextAtSize(test, size) <= width) { line = test; continue }
    if (line) out.push(line)
    line = w
  }
  if (line) out.push(line)
  return out.length ? out : ['']
}

// Standard PDF fonts only draw WinAnsi characters.
function clean(s) {
  return String(s ?? '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/×/g, 'x').replace(/→/g, '->').replace(/–|—/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF•·]/g, '')
}

function money(n) {
  return Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
}
