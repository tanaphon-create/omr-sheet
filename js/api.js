// ตรวจไว — เชื่อมกับ Apps Script ของระบบนี้ (แยกเดี่ยว ไม่ผูกกับเว็บอื่น)
// ใส่ URL /exec หลัง deploy; ถ้ายังว่างหรือเปิดด้วย ?local=1 จะเป็นโหมดทดลอง (เก็บในเครื่องนี้เท่านั้น)
export const API_URL = 'https://script.google.com/macros/s/AKfycbxTUyU4FhnWsIUJWbTSYP82biNLJOblmJ_FN8UNwK5Jg9wEX4-LE4irdfVOP3nMjjwT1g/exec';

const forceLocal = new URLSearchParams(location.search).has('local');
export const isDemo = () => forceLocal || !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(API_URL);

const TK = 'tv_token';
export const token = { get: () => { try { return localStorage.getItem(TK) || ''; } catch { return ''; } },
  set: (t) => { try { t ? localStorage.setItem(TK, t) : localStorage.removeItem(TK); } catch {} } };

export async function call(a, body = {}) {
  const payload = { a, token: token.get(), ...body };
  if (isDemo()) return mock(payload);
  let r;
  try { r = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) }); } // text/plain → ไม่มี preflight
  catch { throw Object.assign(new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจอินเทอร์เน็ต'), { net: true }); }
  let j; try { j = await r.json(); } catch { throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง'); }
  if (!j.ok) throw Object.assign(new Error(j.error || 'เกิดข้อผิดพลาด'), { auth: !!j.auth });
  return j;
}

/* ───── โหมดทดลอง: จำลองเซิร์ฟเวอร์ใน localStorage ───── */
const MK = 'tv_mock1';
const load = () => { try { return JSON.parse(localStorage.getItem(MK)) || {}; } catch { return {}; } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
async function hash(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
}
const ADMINS = ['tanaphon@wangchan.ac.th'];
const USER_RE = /^([a-z0-9._-]{3,30}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})$/;
async function mock(p) {
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 200));
  const D = load(); D.users ||= []; D.exams ||= []; D.results ||= []; D.sess ||= {}; D.reg ||= { mode: 'open', code: '' };
  const save = () => localStorage.setItem(MK, JSON.stringify(D));
  const fail = (e, x) => { throw Object.assign(new Error(e), x || {}); };
  const isAdmin = (u) => ADMINS.includes(u.username);
  const me = () => { const u = D.users.find((x) => x.id === D.sess[p.token]); if (!u) fail('กรุณาเข้าสู่ระบบใหม่', { auth: true }); return u; };
  const admin = () => { const u = me(); if (!isAdmin(u)) fail('เฉพาะผู้ดูแลระบบ'); return u; };
  const own = (id) => { const u = me(), e = D.exams.find((x) => x.id === id && (x.owner === u.id || isAdmin(u))); if (!e) fail('ไม่พบชุดข้อสอบนี้'); return e; };
  const user = (u) => ({ id: u.id, username: u.username, name: u.name, admin: isAdmin(u), hasPassword: !!u.h });
  const summaries = (ownerId) => D.exams.filter((e) => e.owner === ownerId).map((e) => ({ id: e.id, updated: e.updated, created: e.created,
    title: e.data.title, n: e.data.n, subject: ((e.data.header.fields || []).find((f) => f.l === 'วิชา') || {}).v || '',
    count: D.results.filter((r) => r.examId === e.id).length }));
  const uname = String(p.username || '').trim().toLowerCase();
  switch (p.a) {
    case 'config': return { ok: true, needCode: D.reg.mode === 'code', closed: D.reg.mode === 'closed', demo: true, googleClientId: '' };
    case 'register': {
      const adm = ADMINS.includes(uname);
      if (!adm && D.reg.mode === 'closed') fail('ปิดรับสมัครชั่วคราว — ติดต่อผู้ดูแลระบบ');
      if (!adm && D.reg.mode === 'code' && String(p.code || '').trim() !== D.reg.code) fail('รหัสสมัครใช้งานไม่ถูกต้อง');
      if (!USER_RE.test(uname)) fail('ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ยาว 3–30 ตัว หรือใช้อีเมล');
      if (String(p.password || '').length < 6) fail('รหัสผ่านอย่างน้อย 6 ตัว');
      if (D.users.some((u) => u.username === uname)) fail('ชื่อผู้ใช้นี้มีคนใช้แล้ว');
      const u = { id: uid(), username: uname, name: String(p.name || uname).trim().slice(0, 60), h: await hash(uname + ':' + p.password), created: new Date().toISOString() };
      D.users.push(u); const t = uid() + uid(); D.sess[t] = u.id; save();
      return { ok: true, token: t, user: user(u) };
    }
    case 'login': {
      const u = D.users.find((x) => x.username === uname);
      if (!u || u.h !== await hash(uname + ':' + p.password)) fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      const t = uid() + uid(); D.sess[t] = u.id; save();
      return { ok: true, token: t, user: user(u) };
    }
    case 'me': return { ok: true, user: user(me()) };
    case 'password': {
      const u = me();
      if (u.h !== await hash(u.username + ':' + p.old)) fail('รหัสผ่านเดิมไม่ถูกต้อง');
      if (String(p.password || '').length < 6) fail('รหัสผ่านใหม่อย่างน้อย 6 ตัว');
      u.h = await hash(u.username + ':' + p.password); save(); return { ok: true };
    }
    case 'listExams': return { ok: true, exams: summaries(me().id) };
    case 'getExam': {
      const u = me(), e = own(p.id), out = { ok: true, exam: { ...e.data, id: e.id, updated: e.updated } };
      if (e.owner !== u.id) { const o = D.users.find((x) => x.id === e.owner) || {}; out.owner = { name: o.name || '', username: o.username || '' }; }
      return out;
    }
    case 'saveExam': {
      const u = me(), now = new Date().toISOString();
      let e = p.exam.id && D.exams.find((x) => x.id === p.exam.id && (x.owner === u.id || isAdmin(u)));
      const data = { ...p.exam }; delete data.id; delete data.updated;
      if (e) { e.data = data; e.updated = now; } else { e = { id: uid(), owner: u.id, data, created: now, updated: now }; D.exams.push(e); }
      save(); return { ok: true, id: e.id, updated: now };
    }
    case 'deleteExam': { own(p.id); D.exams = D.exams.filter((e) => e.id !== p.id); D.results = D.results.filter((r) => r.examId !== p.id); save(); return { ok: true }; }
    case 'listResults': { own(p.examId); return { ok: true, results: D.results.filter((r) => r.examId === p.examId) }; }
    case 'saveResults': {
      const e = own(p.examId), now = new Date().toISOString(), out = [];
      for (const r of p.rows || []) {
        let x = (r.id && D.results.find((y) => y.id === r.id && y.examId === p.examId)) || (r.sid && !r.sid.includes('?') && D.results.find((y) => y.examId === p.examId && y.sid === r.sid));
        if (x) Object.assign(x, { sid: r.sid, name: r.name, set: r.set, ans: r.ans, score: r.score, updated: now }, r.w !== undefined ? { w: r.w } : {});
        else { x = { id: uid(), examId: p.examId, owner: e.owner, sid: r.sid, name: r.name, set: r.set, ans: r.ans, score: r.score, w: r.w || [], created: now, updated: now }; D.results.push(x); }
        out.push(x);
      }
      save(); return { ok: true, results: out };
    }
    case 'deleteResults': { own(p.examId); const ids = new Set(p.ids || []); D.results = D.results.filter((r) => !(r.examId === p.examId && ids.has(r.id))); save(); return { ok: true }; }
    case 'logout': delete D.sess[p.token]; save(); return { ok: true };
    case 'adminOverview': {
      admin();
      const owners = Object.fromEntries(D.exams.map((e) => [e.id, e.owner]));
      return { ok: true, regMode: D.reg.mode, regCode: D.reg.code, users: D.users.map((u) => ({ ...user(u), created: u.created,
        exams: D.exams.filter((e) => e.owner === u.id).length, results: D.results.filter((r) => owners[r.examId] === u.id).length })) };
    }
    case 'adminUserExams': admin(); return { ok: true, exams: summaries(p.userId) };
    case 'adminResetPassword': {
      admin(); const u = D.users.find((x) => x.id === p.userId); if (!u) fail('ไม่พบผู้ใช้');
      if (String(p.password || '').length < 6) fail('รหัสผ่านอย่างน้อย 6 ตัว');
      u.h = await hash(u.username + ':' + p.password);
      for (const k in D.sess) if (D.sess[k] === u.id) delete D.sess[k];
      save(); return { ok: true };
    }
    case 'adminDeleteUser': {
      const a = admin(); const u = D.users.find((x) => x.id === p.userId); if (!u) fail('ไม่พบผู้ใช้');
      if (u.id === a.id) fail('ลบบัญชีของตัวเองไม่ได้');
      const ex = new Set(D.exams.filter((e) => e.owner === u.id).map((e) => e.id));
      D.results = D.results.filter((r) => !ex.has(r.examId)); D.exams = D.exams.filter((e) => !ex.has(e.id)); D.users = D.users.filter((x) => x !== u);
      save(); return { ok: true };
    }
    case 'adminSetReg': {
      admin(); const m = ['open', 'code', 'closed'].includes(p.mode) ? p.mode : 'open', code = String(p.code || '').trim();
      if (m === 'code' && code.length < 4) fail('รหัสสมัครอย่างน้อย 4 ตัว');
      D.reg.mode = m; if (m === 'code') D.reg.code = code; save(); return { ok: true, regMode: m, regCode: D.reg.code };
    }
  }
  fail('ไม่รู้จักคำสั่ง');
}
