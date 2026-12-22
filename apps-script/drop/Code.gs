/**
 * Meaning Making Media: My bank. Apps Script backend (v1.1, 2026-12-21)
 * Keeps the board in a private Google Sheet, and files loaded from the computer in one private Drive folder,
 * and gets the cover and description for a web link.
 *
 * SETUP
 * 1. script.google.com > New project. Paste this file over Code.gs, and appsscript.json over the manifest. Save.
 * 2. Pick "setup" at the top, tap Run, approve the permissions. It makes the sheet and the folder.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the link.
 * 4. On the site: My bank > Settings. Paste the link and the key (the key is in the sheet's Settings tab).
 *
 * WHAT IT CAN REACH: with the drive.file permission it only sees Drive files it made itself. It can't search or open
 * anything else in Drive. The key opens the board's list, so don't share it. To make a new one, run newKey().
 */
const HEAD = ['Id', 'Saved', 'Deleted', 'Name', 'Description', 'Type', 'Folder', 'Tags', 'Link', 'From', 'Json', 'Cover'];
const P = () => PropertiesService.getScriptProperties();

function setup() {
  const p = P();
  if (!p.getProperty('sheet')) {
    const ss = SpreadsheetApp.create('Meaning Making Media - My bank');
    const sh = ss.getSheets()[0].setName('Items');
    sh.appendRow(HEAD); sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#8b238f').setFontColor('#ffffff');
    const st = ss.insertSheet('Settings');
    st.appendRow(['Key', 'Value']); st.getRange('A1:B1').setFontWeight('bold');
    p.setProperty('sheet', ss.getId());
  }
  if (!p.getProperty('folder')) p.setProperty('folder', Drive.Files.create({ name: 'Meaning Making Media - My bank files', mimeType: 'application/vnd.google-apps.folder' }).id);
  if (!p.getProperty('key')) newKey();
  Logger.log('Ready. Your sheet: ' + book_().getUrl() + '  The key is in its Settings tab.');
}
function newKey() {
  const k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  P().setProperty('key', k);
  const st = book_().getSheetByName('Settings');
  st.getRange(2, 1, 1, 2).setValues([['Page key (keep private)', k]]);
}
const book_ = () => SpreadsheetApp.openById(P().getProperty('sheet'));
const items_ = () => book_().getSheetByName('Items');
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function doGet() { return out_({ ok: true, msg: 'My bank is running.' }); }
function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents || '{}'), key = P().getProperty('key');
    if (!key || String(b.key || '') !== key) { Utilities.sleep(1500); return out_({ ok: false, error: 'That key is not right. Copy it again from the Settings tab of the sheet.', badKey: true }); }
    const fn = { hello: hello_, load: load_, save: save_, upload: upload_, peek: peek_, dropbox: dropbox_ }[b.action];
    if (!fn) return out_({ ok: false, error: 'Unknown action' });
    return out_(Object.assign({ ok: true }, fn(b)));
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function hello_() { return { dbx: P().getProperty('dbx') || '', sheet: book_().getUrl(), folder: 'https://drive.google.com/drive/folders/' + P().getProperty('folder') }; }
function dropbox_(b) { P().setProperty('dbx', String(b.dbx || '').replace(/[^a-z0-9]/gi, '').slice(0, 40)); return hello_(); }

/* ---------- the list ---------- */
function load_(b) {
  const now = Date.now(), sh = items_(), n = sh.getLastRow() - 1;
  if (n < 1) return { now: now, items: [], more: false };
  const since = Number(b.since) || 0, saved = sh.getRange(2, 2, n, 1).getValues();
  const rows = []; saved.forEach((r, i) => { if (Number(r[0]) > since) rows.push([Number(r[0]), i + 2]); });
  rows.sort((x, y) => x[0] - y[0]);
  /* covers are big, so send up to 120 at a time (never splitting ones saved together) */
  let cut = Math.min(120, rows.length); while (cut < rows.length && rows[cut][0] === rows[cut - 1][0]) cut++;
  const items = rows.slice(0, cut).map(r => { const v = sh.getRange(r[1], 11, 1, 2).getValues()[0], o = JSON.parse(v[0]); o.cover = v[1] || ''; return o; });
  const more = cut < rows.length;
  return { now: more ? rows[cut - 1][0] : (rows.length ? rows[rows.length - 1][0] : since), items: items, more: more };
}
const txt_ = v => { v = String(v == null ? '' : v).slice(0, 8000); return /^[=+\-@']/.test(v) ? "'" + v : v; };
function save_(b) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = items_(), last = sh.getLastRow(), at = {}, now = Date.now(), old = [];
    if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach((r, i) => at[r[0]] = i + 2);
    const fresh = [];
    (b.items || []).slice(0, 60).forEach(o => {
      if (!/^[\w-]{1,40}$/.test(o.id || '')) return;
      const row = at[o.id];
      if (row) { const was = JSON.parse(sh.getRange(row, 11).getValue() || '{}'); if ((was.up || 0) > (o.up || 0)) { old.push(o.id); return; } }
      const cover = String(o.cover || '').slice(0, 49000), j = Object.assign({}, o); delete j.cover;
      const r = [o.id, now, o.del ? 'yes' : '', txt_(o.t), txt_(o.d), txt_(o.k), txt_(b.names && b.names[o.f] || ''), txt_((o.tags || []).join(', ')), txt_(o.url), txt_(o.src), JSON.stringify(j), cover];
      if (o.fid && o.own) trash_(o.fid, !!o.del);
      if (row) sh.getRange(row, 1, 1, HEAD.length).setValues([r]); else fresh.push(r);
    });
    if (fresh.length) sh.getRange(sh.getLastRow() + 1, 1, fresh.length, HEAD.length).setValues(fresh);
    SpreadsheetApp.flush();
    return { now: now, old: old };
  } finally { lock.releaseLock(); }
}
/* only touches files in this page's own folder */
function trash_(fid, yes) {
  try { const f = Drive.Files.get(fid, { fields: 'parents,trashed' });
    if ((f.parents || []).indexOf(P().getProperty('folder')) >= 0 && !!f.trashed !== yes) Drive.Files.update({ trashed: yes }, fid);
  } catch (x) {}
}
function upload_(b) {
  const f = Drive.Files.create({ name: String(b.name || 'file').slice(0, 200), parents: [P().getProperty('folder')] }, Utilities.newBlob(Utilities.base64Decode(b.data), b.mime || 'application/octet-stream'), { fields: 'id,webViewLink' });
  return { fid: f.id, url: f.webViewLink };
}

function blob_(url, opt) {
  try { const r = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true }, opt || {})), b = r.getBlob(), n = b.getBytes().length;
    if (r.getResponseCode() !== 200 || !/^image\/(png|jpe?g|gif|webp|avif)/.test(b.getContentType() || '') || n < 200 || n > 6e6) return '';
    return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
  } catch (x) { return ''; }
}
/* ---------- any link ---------- */
function peek_(b) {
  const url = String(b.url || '');
  if (!/^https?:\/\//i.test(url)) return {};
  if (b.img) return { cover: blob_(url) };
  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinkPreview)' } });
  const type = String(r.getHeaders()['Content-Type'] || '');
  if (/^image\//.test(type)) return { cover: blob_(url) };
  if (r.getResponseCode() !== 200 || !/html/.test(type)) return {};
  const h = r.getContentText().slice(0, 600000), meta = {};
  (h.match(/<meta\b[^>]*>/gi) || []).forEach(t => {
    const n = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(t), c = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(t);
    if (n && c && !meta[n[1].toLowerCase()]) meta[n[1].toLowerCase()] = un_(c[1] || c[2] || '');
  });
  let img = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || '';
  const o = /^(https?:)\/\/[^\/]+/i.exec(url);
  if (/^\/\//.test(img)) img = o[1] + img; else if (/^\//.test(img)) img = o[0] + img;
  return { t: meta['og:title'] || un_((/<title[^>]*>([^<]*)/i.exec(h) || [])[1] || ''), d: meta['og:description'] || meta.description || '', cover: /^https?:/i.test(img) ? blob_(img) : '' };
}
function un_(s) { return String(s).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&#?apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim(); }
