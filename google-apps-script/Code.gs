/**
 * YAZZ LAB — приём заявок с лендинга в Google Таблицу.
 *
 * Подключение — пошагово в README.md, раздел «Заявка → Google Таблица».
 * Кратко:
 *   1. Откройте нужную Google Таблицу → Расширения → Apps Script.
 *   2. Вставьте этот код в Code.gs и сохраните.
 *   3. Развернуть → Новое развёртывание → Веб-приложение:
 *      запуск от имени «Я», доступ — «Все».
 *   4. Скопируйте URL (заканчивается на /exec) в js/form.js → SHEETS_ENDPOINT.
 */

const SHEET_NAME = 'Заявки';
const TIMEZONE = 'Europe/Moscow';

const HEADERS = [
  'Дата получения',
  'Имя',
  'Телефон',
  'Желаемая дата и время',
  'Комментарий',
  'Страница',
  'User-Agent'
];

function doPost(e) {
  try {
    const params = (e && e.parameter) || {};

    // Honeypot: bots fill the hidden "website" field.
    if (params.website) {
      return jsonResponse({ ok: true, skipped: true });
    }

    const sheet = getSheet();
    const receivedAt = Utilities.formatDate(new Date(), TIMEZONE, 'dd.MM.yyyy HH:mm:ss');

    sheet.appendRow([
      receivedAt,
      clean(params.name),
      clean(params.phone),
      formatDate(params.date),
      clean(params.comment),
      clean(params.page),
      clean(params.userAgent)
    ]);

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, error: String(error) });
  }
}

function doGet() {
  return jsonResponse({ ok: true, message: 'YAZZ LAB lead endpoint is running.' });
}

function getSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 150);
    sheet.setColumnWidth(2, 160);
    sheet.setColumnWidth(3, 150);
    sheet.setColumnWidth(4, 170);
    sheet.setColumnWidth(5, 320);
    sheet.setColumnWidth(6, 260);
    sheet.setColumnWidth(7, 220);
  }

  return sheet;
}

/**
 * datetime-local sends "2026-11-20T15:30".
 * Store it as "20.11.2026 15:30" so the sheet reads naturally.
 */
function formatDate(value) {
  const raw = clean(value);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);

  if (!match) return raw;

  return `${match[3]}.${match[2]}.${match[1]} ${match[4]}:${match[5]}`;
}

/** Keep cell values as plain text and cut oversized payloads. */
function clean(value) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .slice(0, 2000)
    .trim();
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
