/**
 * ตรวจไว API — Apps Script แยกเดี่ยว (ไม่ผูกกับระบบอื่น)
 * Deploy: Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone
 * ครั้งแรกจะสร้าง Google Sheet "ตรวจไว — ฐานข้อมูล" ให้เองใน Drive ของเจ้าของสคริปต์
 * Script properties (ไม่บังคับ): REG_CODE = รหัสที่ต้องใส่ตอนสมัคร (ถ้าไม่ตั้ง ใครก็สมัครได้)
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
const pub = (u) => ({ id: u.id, username: u.username, name: u.name });

/* ───── คำสั่ง ───── */
function route(p) {
  const lock = LockService.getScriptLock();
  const writes = ['register', 'password', 'saveExam', 'deleteExam', 'saveResults', 'deleteResults'];
  if (writes.indexOf(p.a) >= 0) lock.waitLock(20000);
  try { return run(p); } finally { if (writes.indexOf(p.a) >= 0) lock.releaseLock(); }
}

function run(p) {
  const uname = String(p.username || '').trim().toLowerCase();
  switch (p.a) {
    case 'config': return { ok: true, needCode: !!P.getProperty('REG_CODE') };
    case 'register': {
      const code = P.getProperty('REG_CODE');
      if (code && String(p.code || '').trim() !== code) fail('รหัสสมัครใช้งานไม่ถูกต้อง');
      if (!/^[a-z0-9._-]{3,30}$/.test(uname)) fail('ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ยาว 3–30 ตัว');
      if (String(p.password || '').length < 6) fail('รหัสผ่านอย่างน้อย 6 ตัว');
      if (rows('users').some((u) => u.username === uname)) fail('ชื่อผู้ใช้นี้มีคนใช้แล้ว');
      const salt = uid() + uid();
      const u = { id: uid(), username: uname, name: String(p.name || uname).trim().slice(0, 60), salt, hash: pwHash(salt, p.password), created: now() };
      put('users', u);
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'login': {
      const u = rows('users').find((x) => x.username === uname);
      if (!u || pwHash(u.salt, p.password) !== u.hash) { Utilities.sleep(300); fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'); }
      return { ok: true, token: makeToken(u), user: pub(u) };
    }
    case 'me': return { ok: true, user: pub(auth(p)) };
    case 'logout': return { ok: true };
    case 'password': {
      const u = auth(p);
      if (pwHash(u.salt, p.old) !== u.hash) fail('รหัสผ่านเดิมไม่ถูกต้อง');
      if (String(p.password || '').length < 6) fail('รหัสผ่านใหม่อย่างน้อย 6 ตัว');
      u.salt = uid() + uid(); u.hash = pwHash(u.salt, p.password);
      put('users', u, u._row);
      return { ok: true, token: makeToken(u) };
    }
    case 'listExams': {
      const u = auth(p), res = rows('results'), cnt = {};
      res.forEach((r) => { if (r.owner === u.id) cnt[r.examId] = (cnt[r.examId] || 0) + 1; });
      return { ok: true, exams: rows('exams').filter((e) => e.owner === u.id).map((e) => {
        let d = {}; try { d = JSON.parse(e.data); } catch (x) {}
        const f = ((d.header || {}).fields || []).find((x) => x.l === 'วิชา') || {};
        return { id: e.id, title: e.title, n: d.n, subject: f.v || '', created: e.created, updated: e.updated, count: cnt[e.id] || 0 };
      }) };
    }
    case 'getExam': {
      const u = auth(p), e = rows('exams').find((x) => x.id === p.id && x.owner === u.id);
      if (!e) fail('ไม่พบชุดข้อสอบนี้');
      const d = JSON.parse(e.data); d.id = e.id; d.updated = e.updated;
      return { ok: true, exam: d };
    }
    case 'saveExam': {
      const u = auth(p), d = p.exam || {};
      const data = JSON.parse(JSON.stringify(d)); delete data.id; delete data.updated;
      const json = JSON.stringify(data);
      if (json.length > 49000) fail('ข้อมูลชุดนี้ใหญ่เกินไป (ลองใช้โลโก้ไฟล์เล็กลง หรือลดรายชื่อ)');
      const t = now();
      const e = d.id && rows('exams').find((x) => x.id === d.id && x.owner === u.id);
      if (e) { put('exams', { id: e.id, owner: u.id, title: data.title, data: json, created: e.created, updated: t }, e._row); return { ok: true, id: e.id, updated: t }; }
      const id = uid();
      put('exams', { id, owner: u.id, title: data.title, data: json, created: t, updated: t });
      return { ok: true, id, updated: t };
    }
    case 'deleteExam': {
      const u = auth(p), e = rows('exams').find((x) => x.id === p.id && x.owner === u.id);
      if (!e) fail('ไม่พบชุดข้อสอบนี้');
      del('results', rows('results').filter((r) => r.examId === e.id && r.owner === u.id).map((r) => r._row));
      del('exams', [e._row]);
      return { ok: true };
    }
    case 'listResults': {
      const u = auth(p);
      return { ok: true, results: rows('results').filter((r) => r.examId === p.examId && r.owner === u.id).map(clean) };
    }
    case 'saveResults': {
      const u = auth(p);
      if (!rows('exams').some((x) => x.id === p.examId && x.owner === u.id)) fail('ไม่พบชุดข้อสอบนี้');
      const all = rows('results').filter((r) => r.examId === p.examId && r.owner === u.id), t = now(), saved = [];
      (p.rows || []).slice(0, 300).forEach((r) => {
        const sid = String(r.sid || '').slice(0, 20);
        let x = (r.id && all.find((y) => y.id === r.id)) || (sid && sid.indexOf('?') < 0 && all.find((y) => y.sid === sid));
        const o = { examId: p.examId, owner: u.id, sid, name: String(r.name || '').slice(0, 80), set: +r.set || 0,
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
      const u = auth(p), ids = p.ids || [];
      del('results', rows('results').filter((r) => r.examId === p.examId && r.owner === u.id && ids.indexOf(r.id) >= 0).map((r) => r._row));
      return { ok: true };
    }
  }
  fail('ไม่รู้จักคำสั่ง');
}
function clean(r) {
  let w = []; try { w = (JSON.parse(r.extra || '{}').w) || []; } catch (x) {}
  return { id: r.id, examId: r.examId, sid: String(r.sid), name: r.name, set: +r.set || 0, ans: String(r.ans), score: +r.score || 0, w, created: r.created, updated: r.updated };
}
