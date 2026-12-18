/**
 * Premier Janitorial — Client Quote Lead Log (Google Apps Script)
 * ============================================================================
 * Status flow: Saw price → Quoted → Accepted   (or Needs review)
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

const COLUMNS = [
  'Received', 'Lead ID', 'Status', 'Accepted at',
  'Business', 'Contact', 'Email', 'Phone', 'Address', 'Start month',
  'Facility', 'Sq ft', 'Sq ft estimate?', 'Floors', 'Restrooms', 'Frequency',
  'Add-ons', 'Price low', 'Price high', 'Exact price', 'Review reason',
];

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

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
