/**
 * ตรวจไว API — Apps Script แยกเดี่ยว (ไม่ผูกกับระบบอื่น)
 * Deploy: Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone
 * ครั้งแรกจะสร้าง Google Sheet "ตรวจไว — ฐานข้อมูล" ให้เองใน Drive ของเจ้าของสคริปต์
 * แอดมิน: tanaphon@wangchan.ac.th (เพิ่มได้ที่ Script property ADMIN_EMAILS) — ตั้งการสมัครได้ในหน้าผู้ดูแลระบบ
 */
const TOKEN_DAYS = 30;
const P = PropertiesService.getScriptProperties();
let PROPS = null; // อ่านค่าตั้งทั้งหมดครั้งเดียวต่อคำสั่ง
const prop = (k) => { if (!PROPS) PROPS = P.getProperties(); return PROPS[k] == null ? null : PROPS[k]; };
const setProp = (k, v) => { P.setProperty(k, v); if (PROPS) PROPS[k] = v; };

function doPost(e) {
  let p;
  try { p = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: false, error: 'คำขอไม่ถูกต้อง' }); }
  try { return out(route(p)); }
  catch (x) { return out({ ok: false, error: x.message || String(x), auth: !!x.auth }); }
}
function doGet() { return out({ ok: true, service: 'ตรวจไว API' }); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fail(m, auth) { const e = new Error(m); e.auth = !!auth; throw e; }

/* ───── ฐานข้อมูล ───── */
const TABS = {
  users: ['id', 'username', 'name', 'salt', 'hash', 'created', 'status', 'lastSeen'],
  exams: ['id', 'owner', 'title', 'data', 'created', 'updated'],
  results: ['id', 'examId', 'owner', 'sid', 'name', 'set', 'ans', 'score', 'created', 'updated', 'extra'],
};
let SS = null;
const CACHE = {};
function db() {
  if (SS) return SS;
  const id = prop('SHEET_ID');
  if (id) { try { SS = SpreadsheetApp.openById(id); } catch (x) { SS = null; } }
  if (SS && prop('DB_READY') === '3') return SS;
  if (!SS) { SS = SpreadsheetApp.create('ตรวจไว — ฐานข้อมูล'); setProp('SHEET_ID', SS.getId()); }
  for (const t in TABS) {
    let sh = SS.getSheetByName(t);
    if (!sh) {
      sh = SS.insertSheet(t);
      sh.getRange(1, 1, 1, TABS[t].length).setValues([TABS[t]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    sh.getRange(1, 1, 1, TABS[t].length).setValues([TABS[t]]).setFontWeight('bold'); // เพิ่มคอลัมน์ใหม่ให้ชีตเดิม
    sh.getRange(1, 1, sh.getMaxRows(), TABS[t].length).setNumberFormat('@'); // เก็บเป็นข้อความ (เลข 0 นำหน้าไม่หาย)
  }
  const def = SS.getSheetByName('Sheet1') || SS.getSheetByName('แผ่น1') || SS.getSheetByName('ชีต1');
  if (def && SS.getSheets().length > 1) SS.deleteSheet(def);
  setProp('DB_READY', '3');
  return SS;
}
function sheet(t) { return db().getSheetByName(t); }
const SC = CacheService.getScriptCache();
function rows(t) {
  if (CACHE[t]) return CACHE[t];
  if (t === 'users') { const c = SC.get('rows_users'); if (c) { try { return (CACHE[t] = JSON.parse(c)); } catch (x) {} } }
  const v = sheet(t).getDataRange().getDisplayValues(), h = v.shift();
  const seen = {};
  const arr = v.map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => (o[k] = r[j])); return o; }).filter((o) => o.id && !(t === 'users' && seen[o.id]) && (seen[o.id] = 1));
  if (t === 'users') { const j = JSON.stringify(arr); if (j.length < 95000) SC.put('rows_users', j, 21600); }
  return (CACHE[t] = arr);
}
// หาแถวด้วย TextFinder (ไม่ต้องอ่านทั้งแท็บ)
function findRow(t, id) {
  if (CACHE[t]) return CACHE[t].find((x) => x.id === id) || null;
  const sh = sheet(t), last = sh.getLastRow();
  if (last < 2 || !id) return null;
  const f = sh.getRange(2, 1, last - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!f) return null;
  const r = f.getRow(), v = sh.getRange(r, 1, 1, TABS[t].length).getDisplayValues()[0], o = { _row: r };
  TABS[t].forEach((k, j) => (o[k] = v[j]));
  return o;
}
function bust(owner) { if (owner) SC.remove('sum_' + owner); }
// เขียนผลเป็นก้อน: แถวเดิมเขียนเป็นช่วงต่อเนื่อง · แถวใหม่ 1 แถว = appendRow (ไม่ต้องล็อก) · หลายแถว = ล็อกสั้น ๆ แล้วเขียนทีเดียว
function writeResults(upd, add) {
  const sh = sheet('results'), K = TABS.results, row = (o) => K.map((k) => (o[k] == null ? '' : String(o[k])));
  upd.sort((a, b) => a._row - b._row);
  for (let i = 0; i < upd.length;) {
    let j = i; while (j + 1 < upd.length && upd[j + 1]._row === upd[j]._row + 1) j++;
    sh.getRange(upd[i]._row, 1, j - i + 1, K.length).setNumberFormat('@').setValues(upd.slice(i, j + 1).map(row));
    i = j + 1;
  }
  if (add.length === 1) sh.appendRow(row(add[0]).map((v) => (/^[0-9+\-=@.]/.test(v) ? "'" + v : v)));
  else if (add.length > 1) {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) fail('ระบบมีผู้ใช้งานพร้อมกันมาก — ลองบันทึกอีกครั้ง');
    try { const r0 = sh.getLastRow() + 1; sh.getRange(r0, 1, add.length, K.length).setNumberFormat('@').setValues(add.map(row)); SpreadsheetApp.flush(); }
    finally { lock.releaseLock(); }
  }
  delete CACHE.results;
  if (upd.length || add.length) bust((upd[0] || add[0]).owner);
}
// แถวที่คอลัมน์ col (1-based) = value: ใช้ TextFinder หาแถว แล้วอ่านเฉพาะช่วงที่ครอบแถวเหล่านั้น
function rowsWhere(t, col, value) {
  if (CACHE[t]) return CACHE[t].filter((x) => x[TABS[t][col - 1]] === value);
  const sh = sheet(t), last = sh.getLastRow();
  if (last < 2 || !value) return [];
  const found = sh.getRange(2, col, last - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findAll();
  if (!found.length) return [];
  const rs = found.map((r) => r.getRow()), lo = Math.min.apply(null, rs), hi = Math.max.apply(null, rs);
  const v = sh.getRange(lo, 1, hi - lo + 1, TABS[t].length).getDisplayValues(), key = TABS[t][col - 1];
  return v.map((r, i) => { const o = { _row: lo + i }; TABS[t].forEach((k, j) => (o[k] = r[j])); return o; }).filter((o) => o[key] === value);
}
const resultsOf = (examId) => rowsWhere('results', 2, examId);   // คอลัมน์ B = examId
const resultsOwnedBy = (owner) => rowsWhere('results', 3, owner); // คอลัมน์ C = owner
const examsOwnedBy = (owner) => rowsWhere('exams', 2, owner);     // คอลัมน์ B = owner
// อัปเดตแถวเดิม (row) หรือเพิ่มแถวใหม่ด้วย appendRow (ปลอดภัยเมื่อบันทึกพร้อมกันหลายคน)
function put(t, o, row) {
  const sh = sheet(t), vals = TABS[t].map((k) => (o[k] == null ? '' : String(o[k])));
  let r = row;
  if (r) sh.getRange(r, 1, 1, vals.length).setNumberFormat('@').setValues([vals]);
  else { sh.appendRow(vals.map((v) => (/^[0-9+\-=@.]/.test(v) ? "'" + v : v))); r = 0; } // ' = เก็บเป็นข้อความ (เลข 0 นำหน้าไม่หาย)
  delete CACHE[t];
  if (t === 'users') SC.remove('rows_users');
  if (t === 'exams' || t === 'results') bust(o.owner);
  return r;
}
function del(t, rowsToDel) {
  const sh = sheet(t);
  const L = String.fromCharCode(64 + TABS[t].length), list = rowsToDel.filter(Boolean).map((r) => 'A' + r + ':' + L + r);
  if (list.length) sh.getRangeList(list).clearContent(); // ล้างแทนลบ (ครั้งเดียวทุกแถว): แถวอื่นไม่เลื่อนตำแหน่ง
  delete CACHE[t];
  if (t === 'users') SC.remove('rows_users');
}
const uid = () => Utilities.getUuid().replace(/-/g, '').slice(0, 16);
const now = () => new Date().toISOString();

/* ───── รหัสผ่าน / โทเคน ───── */
function hex(bytes) { return bytes.map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join(''); }
function pwHash(salt, pw) {
  let h = salt + ':' + pw;
  for (let i = 0; i < 150; i++) h = hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8));
  return h;
}
function secret() {
  let s = prop('TOKEN_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); setProp('TOKEN_SECRET', s); }
  return s;
}
function sign(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret())).replace(/=+$/, ''); }
function makeToken(u) {
  const exp = Date.now() + TOKEN_DAYS * 864e5, body = u.id + '.' + exp;
  return body + '.' + sign(body + '.' + u.salt);
}
function auth(p) {
  const parts = String(p.token || '').split('.');
  if (parts.length !== 3 || +parts[1] < Date.now()) fail('กรุณาเข้าสู่ระบบใหม่', true);
  const u = rows('users').find((x) => x.id === parts[0]);
  if (!u || sign(parts[0] + '.' + parts[1] + '.' + u.salt) !== parts[2]) fail('กรุณาเข้าสู่ระบบใหม่', true);
  checkStatus(u, true);
  return u;
}
// สถานะ: '' หรือ active = ใช้งานได้ · pending = รออนุมัติ · suspended = ระงับ
function checkStatus(u, asAuth) {
  if (isAdmin(u)) return;
  if (u.status === 'pending') fail('บัญชีนี้รอผู้ดูแลระบบอนุมัติ — ลองใหม่ภายหลัง', !!asAuth);
  if (u.status === 'suspended') fail('บัญชีนี้ถูกระงับการใช้งาน — ติดต่อผู้ดูแลระบบ', !!asAuth);
}
function touch(u, force) {
  if (!u._row) return; // เพิ่งสร้าง (ยังไม่รู้แถว) — lastSeen ตั้งไว้แล้วตอนสร้าง
  const last = Date.parse(u.lastSeen || '') || 0;
  if (!force && Date.now() - last < 30 * 60000) return;
  u.lastSeen = now(); put('users', u, u._row);
}
// ผู้ดูแลระบบ (เข้าสู่ระบบด้วยอีเมลนี้เป็นชื่อผู้ใช้) — เพิ่มได้ที่ Script property ADMIN_EMAILS (คั่นด้วยจุลภาค)
const ADMINS = ['tanaphon@wangchan.ac.th'];
// OAuth Client ID (เว็บ) สำหรับปุ่ม "เข้าสู่ระบบด้วย Google" — ตั้งใน Script property GOOGLE_CLIENT_ID หรือใส่ตรงนี้
const GOOGLE_CLIENT_ID_DEFAULT = '812512736977-fsoaf8vedlrq1ke7mp7nnegj71qfj8fr.apps.googleusercontent.com';
const googleClientId = () => prop('GOOGLE_CLIENT_ID') || GOOGLE_CLIENT_ID_DEFAULT;
function adminList() { return ADMINS.concat(String(prop('ADMIN_EMAILS') || '').split(',')).map((s) => s.trim().toLowerCase()).filter(Boolean); }
const isAdmin = (u) => !!u && adminList().indexOf(String(u.username).toLowerCase()) >= 0;
const pub = (u) => ({ id: u.id, username: u.username, name: u.name, admin: isAdmin(u), hasPassword: !!u.hash });
const USER_RE = /^([a-z0-9._-]{3,30}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})$/;
function regMode() { const m = prop('REG_MODE'); return ['code', 'closed', 'approve'].indexOf(m) >= 0 ? m : (prop('REG_CODE') ? 'code' : 'open'); }
function requireAdmin(p) { const u = auth(p); if (!isAdmin(u)) fail('เฉพาะผู้ดูแลระบบ'); return u; }
// ชุดข้อสอบที่ผู้ใช้นี้เข้าถึงได้ (เจ้าของ หรือ แอดมิน)
function examFor(u, id) {
  const e = findRow('exams', id);
  if (!e || !(e.owner === u.id || isAdmin(u))) fail('ไม่พบชุดข้อสอบนี้');
  return e;
}
function examSummaries(ownerId) {
  const c = SC.get('sum_' + ownerId);
  if (c) { try { return JSON.parse(c); } catch (x) {} }
  const out = examSummariesRaw(ownerId), j = JSON.stringify(out);
  if (j.length < 95000) SC.put('sum_' + ownerId, j, 21600);
  return out;
}
function examSummariesRaw(ownerId) {
  const cnt = {};
  resultsOwnedBy(ownerId).forEach((r) => { cnt[r.examId] = (cnt[r.examId] || 0) + 1; });
  return examsOwnedBy(ownerId).map((e) => {
    let d = {}; try { d = JSON.parse(e.data); } catch (x) {}
    const fl = (d.header || {}).fields || [], f = fl.find((x) => x.l === 'วิชา') || {}, lv = fl.find((x) => x.l === 'ชั้น') || {};
    const rooms = Array.from(new Set((d.roster || []).map((r) => r.cls).filter(Boolean)));
    return { id: e.id, title: e.title, n: d.n, subject: f.v || '', level: lv.v || '', rooms, created: e.created, updated: e.updated, count: cnt[e.id] || 0 };
  });
}

/* ───── คำสั่ง ───── */
// saveResults/deleteResults ไม่ต้องล็อก: เพิ่มแถวด้วย appendRow และลบด้วยการล้างแถว (ตำแหน่งแถวคงที่)
const WRITES = ['google', 'register', 'adminSetStatus', 'sheetLink', 'sheetUnlink', 'password', 'saveExam', 'deleteExam', 'adminResetPassword', 'adminDeleteUser', 'adminSetReg'];
let AFTER = []; // งานที่ทำหลังปล่อยล็อก
function route(p) {
  const lock = LockService.getScriptLock(), w = WRITES.indexOf(p.a) >= 0;
  AFTER = [];
  if (w) { if (!lock.tryLock(25000)) fail('ระบบมีผู้ใช้งานพร้อมกันมาก — ลองบันทึกอีกครั้ง'); }
  let out;
  try { out = run(p); } finally { if (w) lock.releaseLock(); }
  AFTER.forEach((f) => { try { f(out); } catch (x) { out.sheetError = 'บันทึกลง Google Sheet ไม่สำเร็จ: ' + (x.message || x); } });
  return out;
}

function run(p) {
  const uname = String(p.username || '').trim().toLowerCase();
  switch (p.a) {
    case 'config': { const m = regMode(); return { ok: true, needCode: m === 'code', closed: m === 'closed', approve: m === 'approve', googleClientId: googleClientId() }; }
    case 'google': {
      const cid = googleClientId();
      if (!cid) fail('ยังไม่ได้เปิดใช้การเข้าสู่ระบบด้วย Google');
      const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(p.credential || '')), { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) fail('ยืนยันบัญชี Google ไม่สำเร็จ ลองใหม่อีกครั้ง');
      const t = JSON.parse(res.getContentText());
      if (t.aud !== cid || ['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0 || String(t.email_verified) !== 'true' || +t.exp * 1000 < Date.now()) fail('ยืนยันบัญชี Google ไม่สำเร็จ');
      const email = String(t.email || '').toLowerCase();
      let u = rows('users').find((x) => x.username === email), created = false;
      if (!u) {
        const m = regMode(), adminReg = adminList().indexOf(email) >= 0;
        if (!adminReg && m === 'closed') fail('ปิดรับสมัครชั่วคราว — ติดต่อผู้ดูแลระบบ');
        if (!adminReg && m === 'code' && String(p.code || '').trim() !== String(prop('REG_CODE') || '')) fail('ผู้ใช้ใหม่ต้องใส่รหัสสมัครใช้งานก่อนกดปุ่ม Google', false);
        u = { id: uid(), username: email, name: String(t.name || email.split('@')[0]).slice(0, 60), salt: uid() + uid(), hash: '', created: now(),
          status: m === 'approve' && !adminReg ? 'pending' : 'active', lastSeen: now() };
        put('users', u); created = true;
        if (u.status === 'pending') return { ok: true, pending: true, message: 'ส่งคำขอใช้งานแล้ว — รอผู้ดูแลระบบอนุมัติ แล้วกดปุ่ม Google อีกครั้ง' };
      }
      checkStatus(u); touch(u, true);
      return { ok: true, token: makeToken(u), user: pub(u), created };
    }
    case 'register': {
      const m = regMode(), adminReg = adminList().indexOf(uname) >= 0;
      if (!adminReg && m === 'closed') fail('ปิดรับสมัครชั่วคราว — ติดต่อผู้ดูแลระบบ');
      if (!adminReg && m === 'code' && String(p.code || '').trim() !== String(prop('REG_CODE') || '')) fail('รหัสสมัครใช้งานไม่ถูกต้อง');
      if (!USER_RE.test(uname) || uname.length > 80) fail('ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ยาว 3–30 ตัว หรือใช้อีเมล');
      if (String(p.password || '').length < 6) fail('รหัสผ่านอย่างน้อย 6 ตัว');
      if (rows('users').some((u) => u.username === uname)) fail('ชื่อผู้ใช้นี้มีคนใช้แล้ว');
      const salt = uid() + uid();
      const u = { id: uid(), username: uname, name: String(p.name || uname).trim().slice(0, 60), salt, hash: pwHash(salt, p.password), created: now(),
        status: m === 'approve' && !adminReg ? 'pending' : 'active', lastSeen: now() };
      put('users', u);
      if (u.status === 'pending') return { ok: true, pending: true, message: 'สมัครแล้ว — รอผู้ดูแลระบบอนุมัติก่อนจึงจะเข้าสู่ระบบได้' };
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'login': {
      const u = rows('users').find((x) => x.username === uname);
      if (u && !u.hash) fail('บัญชีนี้เข้าสู่ระบบด้วยปุ่ม “เข้าสู่ระบบด้วย Google”');
      if (!u || pwHash(u.salt, p.password) !== u.hash) { Utilities.sleep(300); fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'); }
      checkStatus(u); touch(u, true);
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'me': { const u = auth(p); touch(u); return { ok: true, user: pub(u) }; }
    case 'logout': return { ok: true };
    case 'password': {
      const u = auth(p);
      if (u.hash && pwHash(u.salt, p.old) !== u.hash) fail('รหัสผ่านเดิมไม่ถูกต้อง');
      if (String(p.password || '').length < 6) fail('รหัสผ่านใหม่อย่างน้อย 6 ตัว');
      u.salt = uid() + uid(); u.hash = pwHash(u.salt, p.password);
      put('users', u, u._row);
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'listExams': return { ok: true, exams: examSummaries(auth(p).id) };
    case 'boot': { const u = auth(p); touch(u); return { ok: true, user: pub(u), exams: examSummaries(u.id) }; }
    case 'openExam': {
      const u = auth(p), e = examFor(u, p.id), d = JSON.parse(e.data);
      d.id = e.id; d.updated = e.updated;
      const out = { ok: true, exam: d, results: resultsOf(e.id).map(clean) };
      if (e.owner !== u.id) { const o = rows('users').find((x) => x.id === e.owner) || {}; out.owner = { name: o.name || '', username: o.username || '' }; }
      return out;
    }
    case 'getExam': {
      const u = auth(p), e = examFor(u, p.id);
      const d = JSON.parse(e.data); d.id = e.id; d.updated = e.updated;
      const out = { ok: true, exam: d };
      if (e.owner !== u.id) { const o = rows('users').find((x) => x.id === e.owner) || {}; out.owner = { name: o.name || '', username: o.username || '' }; }
      return out;
    }
    case 'saveExam': {
      const u = auth(p), d = p.exam || {};
      const data = JSON.parse(JSON.stringify(d)); delete data.id; delete data.updated;
      const json = JSON.stringify(data);
      if (json.length > 49000) fail('ข้อมูลชุดนี้ใหญ่เกินไป (ลองใช้โลโก้ไฟล์เล็กลง หรือลดรายชื่อ)');
      const t = now();
      const e0 = d.id && findRow('exams', d.id), e = e0 && (e0.owner === u.id || isAdmin(u)) ? e0 : null;
      if (e) { put('exams', { id: e.id, owner: e.owner, title: data.title, data: json, created: e.created, updated: t }, e._row); return { ok: true, id: e.id, updated: t }; }
      const id = uid();
      put('exams', { id, owner: u.id, title: data.title, data: json, created: t, updated: t });
      return { ok: true, id, updated: t };
    }
    case 'deleteExam': {
      const e = examFor(auth(p), p.id);
      del('results', resultsOf(e.id).map((r) => r._row));
      del('exams', [e._row]); bust(e.owner);
      return { ok: true };
    }
    case 'listResults': {
      const e = examFor(auth(p), p.examId);
      return { ok: true, results: resultsOf(e.id).map(clean) };
    }
    case 'saveResults': {
      const e = examFor(auth(p), p.examId);
      const all = resultsOf(e.id), t = now(), saved = [];
      const upd = [], add = [];
      (p.rows || []).slice(0, 300).forEach((r) => {
        const sid = String(r.sid || '').slice(0, 20);
        let x = (r.id && all.find((y) => y.id === r.id)) || (sid && sid.indexOf('?') < 0 && all.find((y) => y.sid === sid));
        const o = { examId: e.id, owner: e.owner, sid, name: String(r.name || '').slice(0, 80), set: +r.set || 0,
          ans: String(r.ans || '').slice(0, 200), score: +r.score || 0, updated: t };
        // คะแนนข้อเขียน: ถ้าไม่ส่งมา (เช่น ตรวจปรนัยซ้ำ) ให้คงค่าเดิมไว้
        o.extra = Array.isArray(r.w) ? JSON.stringify({ w: r.w.slice(0, 40).map((v) => (v === '' || v == null ? '' : +v)) }) : (x ? x.extra : '');
        if (x && x._row) { o.id = x.id; o.created = x.created; o._row = x._row; Object.assign(x, o); if (upd.indexOf(x) < 0) upd.push(x); }
        else if (x) { Object.assign(x, o); } // ซ้ำในชุดเดียวกัน (แถวใหม่) → ใช้ค่าล่าสุด
        else { o.id = uid(); o.created = t; all.push(o); add.push(o); }
        saved.push(clean(x || o));
      });
      writeResults(upd, add);
      if (p.sheetRows && p.sheetRows.length) AFTER.push(() => writeSheetRows(e, p.sheetHeader, p.sheetRows));
      return { ok: true, results: saved, sheetError: '' };
    }
    case 'deleteResults': {
      const e = examFor(auth(p), p.examId), ids = p.ids || [];
      del('results', resultsOf(e.id).filter((r) => ids.indexOf(r.id) >= 0).map((r) => r._row)); bust(e.owner);
      return { ok: true };
    }

    /* ── ผู้ดูแลระบบ ── */
    case 'adminOverview': {
      requireAdmin(p);
      const ex = {}, rs = {};
      rows('exams').forEach((e) => (ex[e.owner] = (ex[e.owner] || 0) + 1));
      rows('results').forEach((r) => (rs[r.owner] = (rs[r.owner] || 0) + 1));
      return { ok: true, regMode: regMode(), regCode: prop('REG_CODE') || '',
        users: rows('users').map((u) => ({ ...pub(u), created: u.created, lastSeen: u.lastSeen, status: isAdmin(u) ? 'active' : (u.status || 'active'), exams: ex[u.id] || 0, results: rs[u.id] || 0 })) };
    }
    case 'adminUserExams': { requireAdmin(p); return { ok: true, exams: examSummaries(String(p.userId)) }; }
    case 'adminResetPassword': {
      requireAdmin(p);
      const u = rows('users').find((x) => x.id === p.userId);
      if (!u) fail('ไม่พบผู้ใช้');
      if (String(p.password || '').length < 6) fail('รหัสผ่านอย่างน้อย 6 ตัว');
      u.salt = uid() + uid(); u.hash = pwHash(u.salt, p.password); // เปลี่ยน salt = โทเคนเดิมของผู้ใช้นั้นใช้ไม่ได้
      put('users', u, u._row);
      return { ok: true };
    }
    case 'adminDeleteUser': {
      const me = requireAdmin(p);
      const u = rows('users').find((x) => x.id === p.userId);
      if (!u) fail('ไม่พบผู้ใช้');
      if (u.id === me.id) fail('ลบบัญชีของตัวเองไม่ได้');
      del('results', resultsOwnedBy(u.id).map((r) => r._row));
      del('exams', examsOwnedBy(u.id).map((e) => e._row));
      del('users', [u._row]); bust(u.id);
      return { ok: true };
    }
    case 'adminSetStatus': {
      requireAdmin(p);
      const u = rows('users').find((x) => x.id === p.userId);
      if (!u) fail('ไม่พบผู้ใช้');
      if (isAdmin(u)) fail('เปลี่ยนสถานะผู้ดูแลระบบไม่ได้');
      const st = ['active', 'pending', 'suspended'].indexOf(p.status) >= 0 ? p.status : 'active';
      u.status = st; put('users', u, u._row);
      return { ok: true, status: st };
    }

    /* ── Google Sheet ของชุดข้อสอบ ── */
    case 'sheetInfo': { auth(p); return { ok: true, serviceEmail: serviceEmail() }; }
    case 'sheetLink': {
      const u = auth(p), e = examFor(u, p.examId), d = JSON.parse(e.data);
      const ownerU = rows('users').find((x) => x.id === e.owner) || u;
      const url = String(p.url || '').trim();
      let ss, note = '';
      const sid = (url.match(/\/spreadsheets\/d\/([\w-]{20,})/) || [])[1];
      const fid = (url.match(/\/folders\/([\w-]{20,})/) || url.match(/[?&]id=([\w-]{20,})/) || [])[1];
      if (sid) {
        try { ss = SpreadsheetApp.openById(sid); } catch (x) { fail('เปิดชีตนี้ไม่ได้ — แชร์ชีตให้ ' + serviceEmail() + ' เป็น “ผู้แก้ไข” ก่อน'); }
      } else {
        ss = SpreadsheetApp.create('ตรวจไว — ' + String(d.title || 'คะแนน').slice(0, 80));
        const file = DriveApp.getFileById(ss.getId());
        if (fid) {
          let folder;
          try { folder = DriveApp.getFolderById(fid); folder.getName(); } catch (x) { file.setTrashed(true); fail('เปิดโฟลเดอร์นี้ไม่ได้ — แชร์โฟลเดอร์ให้ ' + serviceEmail() + ' เป็น “ผู้แก้ไข” ก่อน'); }
          try { file.moveTo(folder); } catch (x) { file.setTrashed(true); fail('สร้างชีตในโฟลเดอร์นี้ไม่ได้ — ต้องให้สิทธิ์ “ผู้แก้ไข” กับ ' + serviceEmail()); }
        } else if (url) fail('ลิงก์ไม่ถูกต้อง — ใช้ลิงก์โฟลเดอร์ Google Drive หรือลิงก์ Google Sheet');
        const em = String(ownerU.username || '');
        if (/@/.test(em)) { try { file.addEditor(em); } catch (x) { note = 'สร้างชีตแล้ว แต่แชร์ให้ ' + em + ' ไม่ได้ (อาจติดนโยบายโดเมน) — เปิดผ่านโฟลเดอร์ของคุณ หรือให้ผู้ดูแลแชร์ให้'; } }
        else note = 'บัญชีนี้ไม่ใช่อีเมล จึงแชร์ชีตให้อัตโนมัติไม่ได้ — ใช้ลิงก์โฟลเดอร์ของคุณเองที่แชร์ให้ระบบ';
      }
      if (p.roster && p.roster.length) writeRoster(ss, p.roster, p.sheetHeader);
      else if (p.sheetHeader) writeHeader(scoreTab(ss, ''), p.sheetHeader);
      d.sheet = { id: ss.getId(), url: ss.getUrl(), name: ss.getName() };
      put('exams', { id: e.id, owner: e.owner, title: e.title, data: JSON.stringify(d), created: e.created, updated: now() }, e._row);
      return { ok: true, sheet: d.sheet, note };
    }
    case 'sheetUnlink': {
      const u = auth(p), e = examFor(u, p.examId), d = JSON.parse(e.data);
      delete d.sheet;
      put('exams', { id: e.id, owner: e.owner, title: e.title, data: JSON.stringify(d), created: e.created, updated: now() }, e._row);
      return { ok: true };
    }
    case 'sheetPullRoster': {
      const e = examFor(auth(p), p.examId), d = JSON.parse(e.data);
      if (!d.sheet) fail('ยังไม่ได้เชื่อม Google Sheet');
      const out = [];
      SpreadsheetApp.openById(d.sheet.id).getSheets().forEach((sh) => {
        const last = sh.getLastRow();
        if (last < 2 || String(sh.getRange(1, 2).getDisplayValue()).trim() !== 'เลขประจำตัว') return;
        const cls = sh.getName() === 'คะแนน' ? '' : sh.getName();
        sh.getRange(2, 1, last - 1, 3).getDisplayValues().forEach((r) => { if (String(r[1]).trim()) out.push({ cls, no: String(r[0]).trim(), id: String(r[1]).trim(), name: String(r[2]).trim() }); });
      });
      return { ok: true, roster: out };
    }
    case 'sheetSync': {
      const e = examFor(auth(p), p.examId);
      if (p.roster && p.roster.length) { const d = JSON.parse(e.data); if (d.sheet) writeRoster(SpreadsheetApp.openById(d.sheet.id), p.roster, p.sheetHeader); }
      const n = writeSheetRows(e, p.sheetHeader, p.sheetRows || []);
      return { ok: true, written: n };
    }

    case 'adminSetReg': {
      requireAdmin(p);
      const m = ['open', 'code', 'closed', 'approve'].indexOf(p.mode) >= 0 ? p.mode : 'open';
      const code = String(p.code || '').trim().slice(0, 40);
      if (m === 'code' && code.length < 4) fail('รหัสสมัครอย่างน้อย 4 ตัว');
      setProp('REG_MODE', m);
      if (m === 'code') setProp('REG_CODE', code);
      return { ok: true, regMode: m, regCode: prop('REG_CODE') || '' };
    }
  }
  fail('ไม่รู้จักคำสั่ง');
}
/* ───── เขียน Google Sheet ของครู ───── */
// อีเมลบัญชีระบบ (เจ้าของสคริปต์) ที่ครูต้องแชร์โฟลเดอร์/ชีตให้
function serviceEmail() {
  try { const e = Session.getEffectiveUser().getEmail(); if (e) return e; } catch (x) {}
  return prop('SERVICE_EMAIL') || ADMINS[0];
}
// แท็บละห้อง (ชื่อแท็บ = ห้อง เช่น ม.5/1; ไม่ระบุห้อง → แท็บ "คะแนน")
// A เลขที่ · B เลขประจำตัว · C ชื่อ-สกุล · D… คะแนน (หัวตารางส่งมาจากหน้าเว็บ)
const tabName = (cls) => String(cls || '').replace(/[\[\]*?:\\]/g, '-').trim().slice(0, 90) || 'คะแนน';
function scoreTab(ss, cls) {
  const name = tabName(cls);
  let sh = ss.getSheetByName(name);
  if (!sh) {
    const first = ss.getSheets()[0];
    if (ss.getSheets().length === 1 && first.getLastRow() === 0 && /^(Sheet1|แผ่น1|ชีต1|คะแนน)$/.test(first.getName())) { sh = first; sh.setName(name); }
    else sh = ss.insertSheet(name, ss.getSheets().length);
    sh.getRange('A:B').setNumberFormat('@');
    sh.setFrozenRows(1); sh.setFrozenColumns(3);
    sh.setColumnWidth(3, 220);
  }
  return sh;
}
function writeHeader(sh, header) {
  const h = (header || []).slice(0, 80).map(String);
  if (!h.length) return;
  sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#eef0ff');
  const extra = sh.getLastColumn() - h.length;
  if (extra > 0) sh.getRange(1, h.length + 1, 1, extra).clearContent().setBackground(null);
}
function rowIndexBySid(sh) {
  const last = sh.getLastRow(), map = {};
  if (last >= 2) sh.getRange(2, 2, last - 1, 1).getDisplayValues().forEach((r, i) => { const k = String(r[0]).trim(); if (k && !map[k]) map[k] = i + 2; });
  return map;
}
function groupBy(list, f) { const g = {}; list.forEach((x) => { const k = f(x); (g[k] = g[k] || []).push(x); }); return g; }
function writeRoster(ss, roster, header) {
  const groups = groupBy(roster.slice(0, 1500).filter((s) => String(s.id || '').trim()), (s) => tabName(s.cls));
  Object.keys(groups).forEach((name) => {
    const sh = scoreTab(ss, name === 'คะแนน' ? '' : name);
    if (header) writeHeader(sh, header);
    const idx = rowIndexBySid(sh);
    let next = Math.max(sh.getLastRow() + 1, 2);
    groups[name].sort((a, b) => (+a.no || 999) - (+b.no || 999)).forEach((s) => {
      const sid = String(s.id).trim(), r = idx[sid] || (idx[sid] = next++);
      sh.getRange(r, 1, 1, 3).setNumberFormat('@').setValues([[String(s.no || ''), sid, String(s.name || '')]]);
    });
  });
}
function writeSheetRows(e, header, list) {
  const d = JSON.parse(e.data);
  if (!d.sheet || !list || !list.length) return 0;
  const ss = SpreadsheetApp.openById(d.sheet.id);
  const groups = groupBy(list.slice(0, 1500).filter((x) => { const k = String(x.sid || '').trim(); return k && k.indexOf('?') < 0; }), (x) => tabName(x.cls));
  let n = 0;
  Object.keys(groups).forEach((name) => {
    const sh = scoreTab(ss, name === 'คะแนน' ? '' : name);
    if (header) writeHeader(sh, header);
    const idx = rowIndexBySid(sh);
    let next = Math.max(sh.getLastRow() + 1, 2);
    groups[name].forEach((x) => {
      const sid = String(x.sid).trim();
      let r = idx[sid];
      if (!r) { r = idx[sid] = next++; sh.getRange(r, 1, 1, 3).setNumberFormat('@').setValues([[String(x.no || ''), sid, String(x.name || '')]]); }
      else {
        const cur = sh.getRange(r, 1, 1, 3).getDisplayValues()[0];
        if (!cur[0] && x.no) sh.getRange(r, 1).setNumberFormat('@').setValue(String(x.no));
        if (!cur[2] && x.name) sh.getRange(r, 3).setValue(String(x.name));
      }
      const vals = (x.values || []).slice(0, 77);
      if (vals.length) sh.getRange(r, 4, 1, vals.length).setValues([vals]);
      n++;
    });
  });
  return n;
}
function clean(r) {
  let w = []; try { w = (JSON.parse(r.extra || '{}').w) || []; } catch (x) {}
  return { id: r.id, examId: r.examId, sid: String(r.sid), name: r.name, set: +r.set || 0, ans: String(r.ans), score: +r.score || 0, w, created: r.created, updated: r.updated };
}

// เรียกครั้งเดียวในตัวแก้ไข (เลือกฟังก์ชันนี้ → เรียกใช้) เพื่ออนุญาตสิทธิ์ "เชื่อมต่อบริการภายนอก" ที่ใช้ตรวจบัตร Google
function authorizeGoogleSignIn() { // ใช้ซ้ำเมื่อระบบต้องการสิทธิ์เพิ่ม (Google, Drive)
  UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=test', { muteHttpExceptions: true });
  Session.getEffectiveUser().getEmail();
  const f = DriveApp.createFile('ตรวจไว-ทดสอบสิทธิ์.txt', 'ok'); f.setTrashed(true); // สิทธิ์ Drive เต็ม (ย้าย/แชร์/ทิ้งไฟล์)
  DriveApp.getRootFolder().getName(); // สิทธิ์ Drive: สร้าง/ย้ายชีตไปโฟลเดอร์ของครู และแชร์ให้ครู
  return 'ok';
}
