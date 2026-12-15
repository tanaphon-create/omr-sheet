/**
 * ตรวจไว API — Apps Script แยกเดี่ยว (ไม่ผูกกับระบบอื่น)
 * Deploy: Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone
 * ครั้งแรกจะสร้าง Google Sheet "ตรวจไว — ฐานข้อมูล" ให้เองใน Drive ของเจ้าของสคริปต์
 * แอดมิน: tanaphon@wangchan.ac.th (เพิ่มได้ที่ Script property ADMIN_EMAILS) — ตั้งการสมัครได้ในหน้าผู้ดูแลระบบ
 */
const TOKEN_DAYS = 30;
const P = PropertiesService.getScriptProperties();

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
  users: ['id', 'username', 'name', 'salt', 'hash', 'created'],
  exams: ['id', 'owner', 'title', 'data', 'created', 'updated'],
  results: ['id', 'examId', 'owner', 'sid', 'name', 'set', 'ans', 'score', 'created', 'updated', 'extra'],
};
let SS = null;
const CACHE = {};
function db() {
  if (SS) return SS;
  const id = P.getProperty('SHEET_ID');
  if (id) { try { SS = SpreadsheetApp.openById(id); } catch (x) { SS = null; } }
  if (SS && P.getProperty('DB_READY') === '2') return SS;
  if (!SS) { SS = SpreadsheetApp.create('ตรวจไว — ฐานข้อมูล'); P.setProperty('SHEET_ID', SS.getId()); }
  for (const t in TABS) {
    let sh = SS.getSheetByName(t);
    if (!sh) {
      sh = SS.insertSheet(t);
      sh.getRange(1, 1, 1, TABS[t].length).setValues([TABS[t]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    sh.getRange(1, 1, sh.getMaxRows(), TABS[t].length).setNumberFormat('@'); // เก็บเป็นข้อความ (เลข 0 นำหน้าไม่หาย)
  }
  const def = SS.getSheetByName('Sheet1') || SS.getSheetByName('แผ่น1') || SS.getSheetByName('ชีต1');
  if (def && SS.getSheets().length > 1) SS.deleteSheet(def);
  P.setProperty('DB_READY', '2');
  return SS;
}
function sheet(t) { return db().getSheetByName(t); }
function rows(t) {
  if (CACHE[t]) return CACHE[t];
  const v = sheet(t).getDataRange().getDisplayValues(), h = v.shift();
  return (CACHE[t] = v.map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => (o[k] = r[j])); return o; }));
}
function put(t, o, row) {
  const sh = sheet(t), vals = [TABS[t].map((k) => (o[k] == null ? '' : String(o[k])))];
  const r = row || sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, vals[0].length).setNumberFormat('@').setValues(vals);
  delete CACHE[t];
  return r;
}
function del(t, rowsToDel) {
  const sh = sheet(t);
  rowsToDel.sort((a, b) => b - a).forEach((r) => sh.deleteRow(r));
  delete CACHE[t];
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
  let s = P.getProperty('TOKEN_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); P.setProperty('TOKEN_SECRET', s); }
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
  return u;
}
// ผู้ดูแลระบบ (เข้าสู่ระบบด้วยอีเมลนี้เป็นชื่อผู้ใช้) — เพิ่มได้ที่ Script property ADMIN_EMAILS (คั่นด้วยจุลภาค)
const ADMINS = ['tanaphon@wangchan.ac.th'];
// OAuth Client ID (เว็บ) สำหรับปุ่ม "เข้าสู่ระบบด้วย Google" — ตั้งใน Script property GOOGLE_CLIENT_ID หรือใส่ตรงนี้
const GOOGLE_CLIENT_ID_DEFAULT = '812512736977-fsoaf8vedlrq1ke7mp7nnegj71qfj8fr.apps.googleusercontent.com';
const googleClientId = () => P.getProperty('GOOGLE_CLIENT_ID') || GOOGLE_CLIENT_ID_DEFAULT;
function adminList() { return ADMINS.concat(String(P.getProperty('ADMIN_EMAILS') || '').split(',')).map((s) => s.trim().toLowerCase()).filter(Boolean); }
const isAdmin = (u) => !!u && adminList().indexOf(String(u.username).toLowerCase()) >= 0;
const pub = (u) => ({ id: u.id, username: u.username, name: u.name, admin: isAdmin(u), hasPassword: !!u.hash });
const USER_RE = /^([a-z0-9._-]{3,30}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})$/;
function regMode() { const m = P.getProperty('REG_MODE'); return m === 'code' || m === 'closed' ? m : (P.getProperty('REG_CODE') ? 'code' : 'open'); }
function requireAdmin(p) { const u = auth(p); if (!isAdmin(u)) fail('เฉพาะผู้ดูแลระบบ'); return u; }
// ชุดข้อสอบที่ผู้ใช้นี้เข้าถึงได้ (เจ้าของ หรือ แอดมิน)
function examFor(u, id) {
  const e = rows('exams').find((x) => x.id === id && (x.owner === u.id || isAdmin(u)));
  if (!e) fail('ไม่พบชุดข้อสอบนี้');
  return e;
}
function examSummaries(ownerId) {
  const cnt = {};
  rows('results').forEach((r) => { if (r.owner === ownerId) cnt[r.examId] = (cnt[r.examId] || 0) + 1; });
  return rows('exams').filter((e) => e.owner === ownerId).map((e) => {
    let d = {}; try { d = JSON.parse(e.data); } catch (x) {}
    const f = ((d.header || {}).fields || []).find((x) => x.l === 'วิชา') || {};
    return { id: e.id, title: e.title, n: d.n, subject: f.v || '', created: e.created, updated: e.updated, count: cnt[e.id] || 0 };
  });
}

/* ───── คำสั่ง ───── */
const WRITES = ['google', 'register', 'password', 'saveExam', 'deleteExam', 'saveResults', 'deleteResults', 'adminResetPassword', 'adminDeleteUser', 'adminSetReg'];
function route(p) {
  const lock = LockService.getScriptLock(), w = WRITES.indexOf(p.a) >= 0;
  if (w) lock.waitLock(20000);
  try { return run(p); } finally { if (w) lock.releaseLock(); }
}

function run(p) {
  const uname = String(p.username || '').trim().toLowerCase();
  switch (p.a) {
    case 'config': { const m = regMode(); return { ok: true, needCode: m === 'code', closed: m === 'closed', googleClientId: googleClientId() }; }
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
        if (!adminReg && m === 'code' && String(p.code || '').trim() !== String(P.getProperty('REG_CODE') || '')) fail('ผู้ใช้ใหม่ต้องใส่รหัสสมัครใช้งานก่อนกดปุ่ม Google', false);
        u = { id: uid(), username: email, name: String(t.name || email.split('@')[0]).slice(0, 60), salt: uid() + uid(), hash: '', created: now() };
        put('users', u); created = true;
      }
      return { ok: true, token: makeToken(u), user: pub(u), created };
    }
    case 'register': {
      const m = regMode(), adminReg = adminList().indexOf(uname) >= 0;
      if (!adminReg && m === 'closed') fail('ปิดรับสมัครชั่วคราว — ติดต่อผู้ดูแลระบบ');
      if (!adminReg && m === 'code' && String(p.code || '').trim() !== String(P.getProperty('REG_CODE') || '')) fail('รหัสสมัครใช้งานไม่ถูกต้อง');
      if (!USER_RE.test(uname) || uname.length > 80) fail('ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ยาว 3–30 ตัว หรือใช้อีเมล');
      if (String(p.password || '').length < 6) fail('รหัสผ่านอย่างน้อย 6 ตัว');
      if (rows('users').some((u) => u.username === uname)) fail('ชื่อผู้ใช้นี้มีคนใช้แล้ว');
      const salt = uid() + uid();
      const u = { id: uid(), username: uname, name: String(p.name || uname).trim().slice(0, 60), salt, hash: pwHash(salt, p.password), created: now() };
      put('users', u);
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'login': {
      const u = rows('users').find((x) => x.username === uname);
      if (u && !u.hash) fail('บัญชีนี้เข้าสู่ระบบด้วยปุ่ม “เข้าสู่ระบบด้วย Google”');
      if (!u || pwHash(u.salt, p.password) !== u.hash) { Utilities.sleep(300); fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'); }
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'me': return { ok: true, user: pub(auth(p)) };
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
      const e = d.id && rows('exams').find((x) => x.id === d.id && (x.owner === u.id || isAdmin(u)));
      if (e) { put('exams', { id: e.id, owner: e.owner, title: data.title, data: json, created: e.created, updated: t }, e._row); return { ok: true, id: e.id, updated: t }; }
      const id = uid();
      put('exams', { id, owner: u.id, title: data.title, data: json, created: t, updated: t });
      return { ok: true, id, updated: t };
    }
    case 'deleteExam': {
      const e = examFor(auth(p), p.id);
      del('results', rows('results').filter((r) => r.examId === e.id).map((r) => r._row));
      del('exams', [e._row]);
      return { ok: true };
    }
    case 'listResults': {
      const e = examFor(auth(p), p.examId);
      return { ok: true, results: rows('results').filter((r) => r.examId === e.id).map(clean) };
    }
    case 'saveResults': {
      const e = examFor(auth(p), p.examId);
      const all = rows('results').filter((r) => r.examId === e.id), t = now(), saved = [];
      (p.rows || []).slice(0, 300).forEach((r) => {
        const sid = String(r.sid || '').slice(0, 20);
        let x = (r.id && all.find((y) => y.id === r.id)) || (sid && sid.indexOf('?') < 0 && all.find((y) => y.sid === sid));
        const o = { examId: e.id, owner: e.owner, sid, name: String(r.name || '').slice(0, 80), set: +r.set || 0,
          ans: String(r.ans || '').slice(0, 200), score: +r.score || 0, updated: t };
        // คะแนนข้อเขียน: ถ้าไม่ส่งมา (เช่น ตรวจปรนัยซ้ำ) ให้คงค่าเดิมไว้
        o.extra = Array.isArray(r.w) ? JSON.stringify({ w: r.w.slice(0, 40).map((v) => (v === '' || v == null ? '' : +v)) }) : (x ? x.extra : '');
        if (x) { o.id = x.id; o.created = x.created; put('results', o, x._row); Object.assign(x, o); }
        else { o.id = uid(); o.created = t; o._row = put('results', o); all.push(o); }
        saved.push(clean(o));
      });
      return { ok: true, results: saved };
    }
    case 'deleteResults': {
      const e = examFor(auth(p), p.examId), ids = p.ids || [];
      del('results', rows('results').filter((r) => r.examId === e.id && ids.indexOf(r.id) >= 0).map((r) => r._row));
      return { ok: true };
    }

    /* ── ผู้ดูแลระบบ ── */
    case 'adminOverview': {
      requireAdmin(p);
      const ex = {}, rs = {};
      rows('exams').forEach((e) => (ex[e.owner] = (ex[e.owner] || 0) + 1));
      rows('results').forEach((r) => (rs[r.owner] = (rs[r.owner] || 0) + 1));
      return { ok: true, regMode: regMode(), regCode: P.getProperty('REG_CODE') || '',
        users: rows('users').map((u) => ({ ...pub(u), created: u.created, exams: ex[u.id] || 0, results: rs[u.id] || 0 })) };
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
      del('results', rows('results').filter((r) => r.owner === u.id).map((r) => r._row));
      del('exams', rows('exams').filter((e) => e.owner === u.id).map((e) => e._row));
      del('users', [u._row]);
      return { ok: true };
    }
    case 'adminSetReg': {
      requireAdmin(p);
      const m = ['open', 'code', 'closed'].indexOf(p.mode) >= 0 ? p.mode : 'open';
      const code = String(p.code || '').trim().slice(0, 40);
      if (m === 'code' && code.length < 4) fail('รหัสสมัครอย่างน้อย 4 ตัว');
      P.setProperty('REG_MODE', m);
      if (m === 'code') P.setProperty('REG_CODE', code);
      return { ok: true, regMode: m, regCode: P.getProperty('REG_CODE') || '' };
    }
  }
  fail('ไม่รู้จักคำสั่ง');
}
function clean(r) {
  let w = []; try { w = (JSON.parse(r.extra || '{}').w) || []; } catch (x) {}
  return { id: r.id, examId: r.examId, sid: String(r.sid), name: r.name, set: +r.set || 0, ans: String(r.ans), score: +r.score || 0, w, created: r.created, updated: r.updated };
}

// เรียกครั้งเดียวในตัวแก้ไข (เลือกฟังก์ชันนี้ → เรียกใช้) เพื่ออนุญาตสิทธิ์ "เชื่อมต่อบริการภายนอก" ที่ใช้ตรวจบัตร Google
function authorizeGoogleSignIn() {
  UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=test', { muteHttpExceptions: true });
  return 'ok';
}
