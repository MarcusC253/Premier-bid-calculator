/**
 * Premier Janitorial — Client Quote Lead Log (Google Apps Script)
 * ============================================================================
 * Status flow: Saw price → Quoted → Accepted → Signed   (or Needs review)
 *
 * GOOGLE REVIEW REQUESTS (automatic, one month after signing)
 *  - When a client signs, change their Status cell to "Signed". The
 *    "Signed on" date fills in by itself (or type the real date there).
 *  - Once a day, every row that has been Signed for REVIEW_DELAY_DAYS gets
 *    one short email with the Google review link, from your Google account,
 *    and the "Review email sent" column records when. Each client gets it
 *    once. Same email to every client: no incentives, no filtering.
 *  - One-time setup: paste your review link into REVIEW_LINK below (Google
 *    Business Profile → "Ask for reviews" → copy link), save, then pick
 *    setupReviewRequests in the function menu and click Run once.
 *
 * SETUP (one time, about 5 minutes):
 *  1. Create a blank Google Sheet named "Premier Quote Leads".
 *  2. Extensions → Apps Script. Delete what's there, paste this whole file.
 *  3. Change SECRET below to any long random phrase. Save.
 *  4. Deploy → New deployment → type "Web app".
 *       Execute as: Me      Who has access: Anyone
 *     Click Deploy, approve the permissions, copy the Web app URL.
 *  5. In Netlify → Site configuration → Environment variables, add:
 *       LEADS_WEBHOOK_URL    = the Web app URL
 *       LEADS_WEBHOOK_SECRET = the same phrase you put in SECRET
 *  6. Redeploy the site.
 *
 * "Anyone" only means the URL can receive posts; requests without the secret
 * are ignored, and nobody can read the sheet through it.
 * ============================================================================
 */

const SECRET = 'CHANGE-ME-to-a-long-random-phrase';
const SHEET_NAME = 'Leads';

// ---- Google review requests -------------------------------------------------
const REVIEW_LINK = '';            // e.g. https://g.page/r/XXXXXXXX/review
const REVIEW_DELAY_DAYS = 30;      // about one month after signing
const REVIEW_REPLY_TO = 'email@premierjanservices.com';
const REVIEW_FROM_NAME = 'Premier Janitorial Services';
const REVIEW_PHONE = '(253) 245-1534';

const COLUMNS = [
  'Received', 'Lead ID', 'Status', 'Accepted at',
  'Business', 'Contact', 'Email', 'Phone', 'Address', 'Start month',
  'Facility', 'Sq ft', 'Sq ft estimate?', 'Floors', 'Restrooms', 'Frequency',
  'Add-ons', 'Price low', 'Price high', 'Exact price', 'Review reason',
  'Signed on', 'Review email sent',
];
const COL_STATUS = 3, COL_BUSINESS = 5, COL_CONTACT = 6, COL_EMAIL = 7;
const COL_SIGNED_ON = 22, COL_REVIEW_SENT = 23;

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return out({ ok: false, error: 'bad json' });
  }
  if (data.secret !== SECRET) return out({ ok: false, error: 'unauthorized' });

  const sheet = getSheet();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (data.action === 'accept') return out(markAccepted(sheet, data.id));
    if (data.action === 'update') {
      const r = findRow(sheet, data.id);
      if (r) {
        sheet.getRange(r, 3).setValue(data.status);
        sheet.getRange(r, 11, 1, 11).setValues([[
          data.facility_type, data.sqft, data.sqft_is_estimate, data.floor_mix,
          data.restrooms, data.frequency, data.add_ons,
          data.price_low, data.price_high, data.price_exact, data.review_reason,
        ]]);
        return out({ ok: true });
      }
      // Row missing (e.g. sheet set up mid-way): fall through and add it.
    }
    sheet.appendRow([
      new Date(), data.id, data.status, '',
      data.business_name, data.contact_name, data.contact_email, data.contact_phone,
      data.site_address, data.start_month,
      data.facility_type, data.sqft, data.sqft_is_estimate, data.floor_mix,
      data.restrooms, data.frequency, data.add_ons,
      data.price_low, data.price_high, data.price_exact, data.review_reason,
    ]);
    return out({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function findRow(sheet, id) {
  if (sheet.getLastRow() < 2) return 0;
  const ids = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  return 0;
}

function markAccepted(sheet, id) {
  const r = findRow(sheet, id);
  if (!r) return { ok: false, error: 'id not found' };
  sheet.getRange(r, 3).setValue('Accepted');
  if (!sheet.getRange(r, 4).getValue()) sheet.getRange(r, 4).setValue(new Date());
  return { ok: true };
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(COLUMNS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
  }
  return sheet;
}

// ---- Google review requests ---------------------------------------------------

/** Run once from the editor: adds the new columns and a daily 10 AM trigger. */
function setupReviewRequests() {
  const sheet = getSheet();
  ensureHeaders(sheet);
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendReviewRequests')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendReviewRequests').timeBased().everyDays(1).atHour(10).create();
  if (!REVIEW_LINK) throw new Error('Trigger set, but paste your Google review link into REVIEW_LINK first.');
}

/** Simple trigger: Status changed to "Signed" → stamp today's date if blank. */
function onEdit(e) {
  const range = e && e.range;
  if (!range || range.getSheet().getName() !== SHEET_NAME) return;
  if (range.getColumn() !== COL_STATUS || range.getRow() < 2) return;
  if (String(range.getValue()).trim().toLowerCase() !== 'signed') return;
  const cell = range.getSheet().getRange(range.getRow(), COL_SIGNED_ON);
  if (!cell.getValue()) cell.setValue(new Date());
}

/** Daily: email the review link to clients signed REVIEW_DELAY_DAYS ago or more. */
function sendReviewRequests() {
  if (!REVIEW_LINK) { console.warn('REVIEW_LINK is empty; no review emails sent.'); return; }
  const sheet = getSheet();
  ensureHeaders(sheet);
  const last = sheet.getLastRow();
  if (last < 2) return;
  const rows = sheet.getRange(2, 1, last - 1, COL_REVIEW_SENT).getValues();
  const cutoff = Date.now() - REVIEW_DELAY_DAYS * 24 * 60 * 60 * 1000;
  let sent = 0;
  rows.forEach((r, i) => {
    const status = String(r[COL_STATUS - 1]).trim().toLowerCase();
    const signedOn = r[COL_SIGNED_ON - 1];
    const email = String(r[COL_EMAIL - 1]).trim();
    if (status !== 'signed' || !(signedOn instanceof Date) || r[COL_REVIEW_SENT - 1] || !email) return;
    if (signedOn.getTime() > cutoff) return;
    if (sent >= 20 || MailApp.getRemainingDailyQuota() < 1) return;
    const name = String(r[COL_CONTACT - 1]).trim().split(/\s+/)[0] || 'there';
    MailApp.sendEmail({
      to: email,
      name: REVIEW_FROM_NAME,
      replyTo: REVIEW_REPLY_TO,
      subject: 'How is your cleaning going? A quick favor',
      body: reviewText(name),
      htmlBody: reviewHtml(name),
    });
    sheet.getRange(i + 2, COL_REVIEW_SENT).setValue(new Date());
    sent++;
  });
  console.log(`Review requests sent: ${sent}`);
}

function reviewText(name) {
  return `Hi ${name},\n\nThank you for choosing Premier Janitorial Services. You've been with us about a month now, and we hope the cleaning is everything you expected.\n\nIf you have a minute, a Google review would mean a lot to our local team and helps other Pierce County businesses find us:\n${REVIEW_LINK}\n\nIf anything isn't right, just reply to this email or call ${REVIEW_PHONE} and we'll fix it.\n\nThank you,\nMarcus Crockett\nPremier Janitorial Services`;
}

function reviewHtml(name) {
  const p = 'style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#0A1628;margin:0 0 16px"';
  return `<p ${p}>Hi ${esc(name)},</p>
<p ${p}>Thank you for choosing Premier Janitorial Services. You've been with us about a month now, and we hope the cleaning is everything you expected.</p>
<p ${p}>If you have a minute, a Google review would mean a lot to our local team and helps other Pierce County businesses find us:</p>
<p style="margin:24px 0"><a href="${REVIEW_LINK}" style="background:#0A1628;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-family:Helvetica,Arial,sans-serif;font-weight:bold;font-size:15px;display:inline-block">Leave a Google review</a></p>
<p ${p}>If anything isn't right, just reply to this email or call ${REVIEW_PHONE} and we'll fix it.</p>
<p ${p}>Thank you,<br>Marcus Crockett<br>Premier Janitorial Services</p>`;
}

function ensureHeaders(sheet) {
  const have = sheet.getLastColumn();
  if (have < COLUMNS.length) {
    sheet.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]).setFontWeight('bold');
  }
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
