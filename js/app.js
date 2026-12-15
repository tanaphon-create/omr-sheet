// ตรวจไว — แอปหลัก
import { call, isDemo, token } from './api.js?v=18';
import { newExam, newWritten, normalizeHeader, renderSheet, renderWrittenPage, writtenPageOverflow, writtenTotal, geometry, labelsOf, setCount, score, totalPoints, pointOf, sumW, MAXQ } from './layout.js?v=18';
import { analyze, drawOverlay, drawMarks, grayOf, locate, apply, MARK_COLORS } from './omr.js?v=18';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const app = $('#app');
// จำข้อมูลล่าสุดไว้ในเครื่อง เพื่อเปิดหน้าได้ทันที (ล้างเมื่อออกจากระบบ)
const cache = {
  get(k) { try { return JSON.parse(localStorage.getItem('tvc_' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('tvc_' + k, JSON.stringify(v)); } catch { try { cache.clear(true); localStorage.setItem('tvc_' + k, JSON.stringify(v)); } catch {} } },
  clear(keepUser) { try { Object.keys(localStorage).filter((k) => k.startsWith('tvc_') && !(keepUser && k === 'tvc_user')).forEach((k) => localStorage.removeItem(k)); } catch {} },
};
function cacheExam() { if (S.exam && S.exam.id) cache.set('ex_' + S.exam.id, { exam: S.exam, results: S.results, owner: S.owner }); }
const S = { user: null, exam: null, results: [], tab: 'design', keySet: 0 };

/* ───── ไอคอน ───── */
const I = {
  sheet: '<svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  upA: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 15l-6-6-6 6"/></svg>',
  dnA: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M17 6l3 3M15 8l2 2"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
};
const logoMark = '<span class="logo" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20"><circle cx="6" cy="6" r="3.2" fill="#fff"/><circle cx="14" cy="6" r="3.2" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="6" cy="14" r="3.2" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="14" cy="14" r="3.2" fill="#fff"/></svg></span>';

/* ───── ตัวช่วย UI ───── */
function toast(msg, type = '') {
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), type === 'bad' ? 5000 : 2800);
}
function modal(html, { wide = false, onOpen } = {}) {
  return new Promise((resolve) => {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    const prev = document.activeElement;
    const close = (v) => { bg.remove(); if (!document.querySelector('.modal-bg')) document.body.classList.remove('modal-open'); document.removeEventListener('keydown', key); prev && prev.focus && prev.focus(); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') close(null); };
    document.addEventListener('keydown', key);
    bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(null); });
    document.body.append(bg); document.body.classList.add('modal-open');
    const m = bg.firstElementChild;
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-close]'); if (b) close(b.dataset.close || null); });
    onOpen && onOpen(m, close);
    const f = matchMedia('(pointer: coarse)').matches ? m.querySelector('[autofocus]') : m.querySelector('[autofocus], input, select, textarea, button.primary'); f && f.focus({ preventScroll: true });
  });
}
const confirmBox = (title, text, ok = 'ยืนยัน', danger = true) => modal(`<h2>${esc(title)}</h2><p style="color:var(--muted);margin:6px 0 0">${text}</p>
  <div class="modal-foot"><button class="btn" data-close="">ยกเลิก</button><button class="btn ${danger ? 'danger' : 'primary'}" data-close="ok">${esc(ok)}</button></div>`).then((v) => v === 'ok');
async function busy(btn, fn) {
  const old = btn && btn.innerHTML;
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + btn.textContent.trim(); }
  try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}
function handle(e) {
  console.error(e);
  if (e.auth) { token.set(''); S.user = null; S.exam = null; cache.clear(); location.hash = '#/login'; }
  toast(e.message || 'เกิดข้อผิดพลาด', 'bad');
}
const fmtDate = (s) => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); };

function topbar() {
  const u = S.user;
  return `<header class="topbar"><div class="in-wrap">
    <a class="brand" href="#/">${logoMark}<span>ตรวจไว<small>กระดาษคำตอบ · ตรวจด้วยกล้อง</small></span></a>
    ${isDemo() ? '<span class="badge demo" title="ข้อมูลเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น">โหมดทดลอง</span>' : ''}
    <span class="grow"></span>
    <div class="menu"><button class="btn ghost" id="um" aria-haspopup="true" aria-expanded="false"><span class="avatar" aria-hidden="true">${esc((u.name || u.username)[0] || '?')}</span><span class="sr">เมนูผู้ใช้</span><span class="u-name">${esc(u.name)}</span></button>
      <div class="menu-pop" id="ump" role="menu">
        <div style="padding:8px 12px 6px;color:var(--muted);font-size:13px">เข้าสู่ระบบเป็น <b>${esc(u.username)}</b></div>
        ${u.admin ? `<button role="menuitem" id="m-admin">${I.shield} ผู้ดูแลระบบ</button>` : ''}
        <button role="menuitem" id="m-pw">${I.key} เปลี่ยนรหัสผ่าน</button>
        <button role="menuitem" id="m-out">${I.out} ออกจากระบบ</button>
      </div></div>
  </div></header>`;
}
function bindTopbar() {
  const b = $('#um'), p = $('#ump');
  b.onclick = (e) => { e.stopPropagation(); const o = p.classList.toggle('open'); b.setAttribute('aria-expanded', o); };
  if ($('#m-admin')) $('#m-admin').onclick = () => (location.hash = '#/admin');
  $('#m-out').onclick = async () => { try { await call('logout'); } catch {} token.set(''); S.user = null; S.exam = null; cache.clear(); try { window.google && google.accounts.id.disableAutoSelect(); } catch {} location.hash = '#/login'; };
  $('#m-pw').onclick = () => modal(`<h2>${S.user.hasPassword === false ? 'ตั้งรหัสผ่านสำรอง' : 'เปลี่ยนรหัสผ่าน'}</h2>${S.user.hasPassword === false ? '<p class="hint" style="margin:4px 0 0">บัญชีนี้เข้าด้วย Google — ตั้งรหัสผ่านไว้ใช้เข้าด้วยอีเมล + รหัสผ่านได้ด้วย (ไม่บังคับ)</p>' : ''}<form id="pwf" class="stack" style="margin-top:14px">
      ${S.user.hasPassword === false ? '<input type="hidden" name="old" value="">' : '<label class="f">รหัสผ่านเดิม<input class="in" type="password" name="old" required autocomplete="current-password"></label>'}
      <label class="f">รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)<input class="in" type="password" name="pw" required minlength="6" autocomplete="new-password"></label>
      <div class="err" id="pwe"></div>
      <div class="modal-foot" style="margin:0"><button type="button" class="btn" data-close="">ยกเลิก</button><button class="btn primary">บันทึก</button></div></form>`,
    { onOpen: (m, close) => { $('#pwf', m).onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      try { const r = await busy(f.querySelector('.primary'), () => call('password', { old: f.old.value, password: f.pw.value })); if (r.token) token.set(r.token); if (r.user) S.user = r.user; toast('บันทึกรหัสผ่านแล้ว', 'ok'); close(); }
      catch (err) { $('#pwe', m).textContent = err.message; }
    }; } });
}

/* ───── Router ───── */
async function route() {
  const h = location.hash.replace(/^#\/?/, '');
  if (!S.user && token.get()) {
    S.user = cache.get('user');
    if (!S.user) {
      try { const b = await call('boot'); S.user = b.user; cache.set('user', b.user); S.bootData = b; S.bootAt = Date.now(); }
      catch (e) {
        if (e.auth) { token.set(''); cache.clear(); }
        else { app.innerHTML = `<main id="main" class="wrap"><div class="card empty"><h3>เชื่อมต่อเซิร์ฟเวอร์ไม่ได้</h3><p>${esc(e.message)}</p><button class="btn primary" onclick="location.reload()">ลองใหม่</button></div></main>`; return; }
      }
    }
  }
  if (!S.user) { if (h !== 'login') history.replaceState(null, '', '#/login'); return viewLogin(); }
  if (h === 'login') { history.replaceState(null, '', '#/'); return viewHome(); }
  const m = h.match(/^exam\/([\w-]+)(?:\/(\w+))?/);
  if (m) return viewExam(m[1], m[2]);
  if (h === 'admin' && S.user.admin) return viewAdmin();
  return viewHome();
}
document.addEventListener('click', () => { const p = $('#ump'), b = $('#um'); if (p) { p.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } });
window.addEventListener('hashchange', () => { stopCamera(); route(); });

/* ───── Login ───── */
async function viewLogin() {
  document.title = 'เข้าสู่ระบบ — ตรวจไว';
  let cfg = { needCode: false };
  try { cfg = await call('config'); } catch {}
  let mode = 'login';
  const bubbles = `<svg class="bubbles" width="380" height="380" viewBox="0 0 380 380" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => { const x = 30 + (i % 6) * 62, y = 30 + Math.floor(i / 6) * 62, f = (i * 7) % 5 === 0; return `<circle cx="${x}" cy="${y}" r="22" fill="${f ? '#fff' : 'none'}" stroke="#fff" stroke-width="3"/>`; }).join('')}</svg>`;
  app.innerHTML = `<main id="main" class="auth">
    <section class="auth-art">
      <div class="brand" style="color:#fff">${logoMark}<span>ตรวจไว</span></div>
      <div>
        <h1>สร้างกระดาษคำตอบ<br>แล้วตรวจด้วยกล้องมือถือ</h1>
        <p>กำหนดหัวกระดาษเอง พิมพ์ได้ทันที ฝนเสร็จถ่ายรูปหรือสแกน ระบบอ่านคำตอบ คิดคะแนน และวิเคราะห์ข้อสอบให้ — ใช้ฟรี</p>
        <div class="feat">
          <div><i>①</i>ออกแบบหัวกระดาษ จำนวนข้อ ตัวเลือก ชุดข้อสอบ</div>
          <div><i>②</i>ตรวจด้วยกล้องแบบต่อเนื่อง หรืออัปโหลดไฟล์สแกนทีละหลายแผ่น</div>
          <div><i>③</i>ดูคะแนน สถิติ วิเคราะห์รายข้อ ส่งออก Excel</div>
        </div>
      </div>
      <small style="opacity:.7">ภาพกระดาษคำตอบประมวลผลในเครื่องของคุณ ไม่ถูกอัปโหลด · <a href="privacy.html" style="color:#fff">นโยบายความเป็นส่วนตัว</a></small>
      ${bubbles}
    </section>
    <section class="auth-form"><div class="auth-card">
      ${isDemo() ? '<p class="badge demo" style="margin-bottom:14px">โหมดทดลอง — ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น</p>' : ''}
      <h2 id="ah">เข้าสู่ระบบ</h2><p id="as" style="color:var(--muted);margin:0">เข้าสู่ระบบเพื่อดูชุดข้อสอบและผลคะแนนของคุณ</p>
      ${cfg.googleClientId ? `<div class="gsi-wrap"><div id="gbtn" class="gbtn" aria-label="เข้าสู่ระบบด้วย Google"></div>
        <p class="hint" id="gnote" style="margin:6px 0 0;text-align:center">ใช้ได้ทุกบัญชี Google · ครั้งแรกระบบสร้างบัญชีให้อัตโนมัติ</p></div>
        <div class="or"><span>หรือใช้ชื่อผู้ใช้และรหัสผ่าน</span></div>` : ''}
      <form id="af" novalidate>
        <label class="f" data-r hidden>ชื่อที่แสดง<input class="in" name="name" autocomplete="name" placeholder="เช่น ครูสมชาย ใจดี"></label>
        <label class="f">ชื่อผู้ใช้ หรืออีเมล<input class="in" name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="a-z 0-9 หรือ name@example.com"></label>
        <label class="f">รหัสผ่าน<input class="in" type="password" name="password" required autocomplete="current-password"></label>
        <label class="f" data-r hidden>ยืนยันรหัสผ่าน<input class="in" type="password" name="password2" autocomplete="new-password"></label>
        ${cfg.needCode ? '<label class="f" data-r hidden>รหัสสมัครใช้งาน (ขอจากผู้ดูแลระบบ)<input class="in" name="code" autocomplete="off"></label>' : ''}
        ${cfg.approve ? '<p class="badge pri" data-r hidden style="white-space:normal;border-radius:10px;padding:8px 12px">สมัครแล้วต้องรอผู้ดูแลระบบอนุมัติก่อนใช้งาน</p>' : ''}
        ${cfg.closed ? '<p class="badge warn" data-r hidden style="white-space:normal;border-radius:10px;padding:8px 12px">ขณะนี้ปิดรับสมัคร — ติดต่อผู้ดูแลระบบเพื่อขอบัญชี</p>' : ''}
        <div class="err" id="ae" role="alert"></div>
        <button class="btn primary" id="ab" style="min-height:46px">เข้าสู่ระบบ</button>
        <p style="text-align:center;margin:0;color:var(--muted)" id="asw">ยังไม่มีบัญชี? <a href="#" id="tg">สมัครใช้งานฟรี</a></p>
      </form>
    </div></section></main>`;
  const f = $('#af');
  const setMode = (m) => {
    mode = m; const r = m === 'register';
    $$('[data-r]', f).forEach((el) => (el.hidden = !r));
    $('#ah').textContent = r ? 'สมัครใช้งาน' : 'เข้าสู่ระบบ';
    $('#as').textContent = r ? 'สร้างบัญชีสำหรับเก็บชุดข้อสอบและผลคะแนนของคุณ' : 'เข้าสู่ระบบเพื่อดูชุดข้อสอบและผลคะแนนของคุณ';
    $('#ab').textContent = r ? 'สร้างบัญชี' : 'เข้าสู่ระบบ';
    f.password.autocomplete = r ? 'new-password' : 'current-password';
    $('#asw').innerHTML = r ? 'มีบัญชีแล้ว? <a href="#" id="tg">เข้าสู่ระบบ</a>' : 'ยังไม่มีบัญชี? <a href="#" id="tg">สมัครใช้งานฟรี</a>';
    $('#tg').onclick = (e) => { e.preventDefault(); setMode(r ? 'login' : 'register'); };
    $('#ae').textContent = '';
  };
  setMode('login');
  if (cfg.googleClientId) initGoogle(cfg.googleClientId, async (cred) => {
    const err = $('#ae'); err.textContent = ''; const gn = $('#gnote'), gt = gn && gn.textContent;
    if (gn) gn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> กำลังเข้าสู่ระบบด้วย Google…';
    try {
      const r = await busy(null, () => call('google', { credential: cred, code: f.code ? f.code.value : '' }));
      if (r.pending) { if (gn) gn.textContent = gt; err.textContent = ''; return modal(`<h2>ส่งคำขอใช้งานแล้ว</h2><p style="color:var(--muted)">${esc(r.message)}</p><div class="modal-foot"><button class="btn primary" data-close="">ตกลง</button></div>`); }
      token.set(r.token); S.user = r.user; cache.set('user', r.user); if (r.created) toast('สร้างบัญชีด้วย Google แล้ว ยินดีต้อนรับ', 'ok');
      location.hash = '#/'; route();
    } catch (x) {
      if (gn) gn.textContent = gt;
      err.textContent = x.message;
      if (/รหัสสมัคร/.test(x.message) && f.code) { setMode('register'); err.textContent = x.message; f.code.focus(); }
    }
  });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#ae'); err.textContent = '';
    $$('.in', f).forEach((i) => i.removeAttribute('aria-invalid'));
    const bad = (el, m) => { el.setAttribute('aria-invalid', 'true'); el.focus(); err.textContent = m; };
    if (!f.username.value.trim()) return bad(f.username, 'ใส่ชื่อผู้ใช้');
    if (!f.password.value) return bad(f.password, 'ใส่รหัสผ่าน');
    if (mode === 'register') {
      if (!/^([a-zA-Z0-9._-]{3,30}|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})$/.test(f.username.value.trim())) return bad(f.username, 'ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ยาว 3–30 ตัว หรือใช้อีเมล');
      if (f.password.value.length < 6) return bad(f.password, 'รหัสผ่านอย่างน้อย 6 ตัว');
      if (f.password.value !== f.password2.value) return bad(f.password2, 'รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    }
    try {
      const r = await busy($('#ab'), () => call(mode, { username: f.username.value, password: f.password.value, name: f.name.value, code: f.code ? f.code.value : '' }));
      if (r.pending) { setMode('login'); return modal(`<h2>สมัครเรียบร้อย</h2><p style="color:var(--muted)">${esc(r.message)}</p><div class="modal-foot"><button class="btn primary" data-close="">ตกลง</button></div>`); }
      token.set(r.token); S.user = r.user; cache.set('user', r.user); location.hash = '#/'; route();
    } catch (x) { err.textContent = x.message; }
  };
}

/* ───── เข้าสู่ระบบด้วย Google (Google Identity Services) ───── */
let gsiLoading = null;
function loadGsi() {
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  return (gsiLoading ||= new Promise((res, rej) => {
    const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
    sc.onload = res; sc.onerror = () => { gsiLoading = null; rej(new Error('โหลดปุ่ม Google ไม่ได้')); };
    document.head.append(sc);
  }));
}
async function initGoogle(clientId, onCred) {
  const el = $('#gbtn'); if (!el) return;
  try {
    await loadGsi();
    google.accounts.id.initialize({ client_id: clientId, callback: (r) => onCred(r.credential), ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true, context: 'signin' });
    const w = Math.min(400, Math.max(220, el.clientWidth || 320));
    google.accounts.id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', logo_alignment: 'center', locale: 'th', width: w });
  } catch (e) { const n = $('#gnote'); if (n) n.textContent = e.message + ' — ใช้ชื่อผู้ใช้และรหัสผ่านแทน'; }
}

/* ───── หน้าแรก ───── */
const onHome = () => /^#?\/?$/.test(location.hash);
async function viewHome() {
  document.title = 'ชุดข้อสอบของฉัน — ตรวจไว';
  S.exam = null;
  const key = 'home_' + S.user.id, cached = cache.get(key);
  if (cached) renderHome(cached, true);
  else { app.innerHTML = `${topbar()}<main id="main" class="wrap"><div class="boot"><span class="spinner"></span> กำลังโหลดชุดข้อสอบ…</div></main>`; bindTopbar(); }
  try {
    const b = S.bootData && Date.now() - S.bootAt < 5000 ? S.bootData : await call('boot');
    S.bootData = null; S.user = b.user; cache.set('user', b.user);
    const exams = b.exams.sort((a, b2) => String(b2.updated).localeCompare(String(a.updated)));
    cache.set(key, exams);
    if (!onHome()) return;
    if (!cached || JSON.stringify(cached) !== JSON.stringify(exams)) renderHome(exams);
    else { const s = $('#homeSync'); if (s) s.remove(); }
  } catch (e) {
    if (e.auth || !cached) { handle(e); if (!cached && onHome()) $('#main').innerHTML = `<div class="card empty"><h3>โหลดข้อมูลไม่สำเร็จ</h3><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">ลองใหม่</button></div>`; return; }
    const s = $('#homeSync'); if (s) s.textContent = 'ออฟไลน์ — แสดงข้อมูลล่าสุดที่จำไว้';
  }
}
function renderHome(exams, stale) {
  app.innerHTML = `${topbar()}<main id="main" class="wrap"></main>`;
  bindTopbar();
  const totalScanned = exams.reduce((s, e) => s + (e.count || 0), 0);
  const subjects = Array.from(new Set(exams.map((e) => e.subject).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'th'));
  const mini = `<svg width="120" height="64" viewBox="0 0 120 64" aria-hidden="true">${Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => `<circle cx="${22 + c * 16}" cy="${12 + r * 13}" r="5" fill="${(r + c * 3) % 4 === 0 ? '#4f46e5' : '#fff'}" stroke="#a5b4fc" stroke-width="1.4"/>`).join('')).join('')}<rect x="88" y="6" width="22" height="4" rx="2" fill="#c7d2fe"/><rect x="88" y="14" width="16" height="4" rx="2" fill="#c7d2fe"/></svg>`;
  $('#main').innerHTML = `
    <div class="hello"><div><h1>สวัสดี ${esc(S.user.name)} 👋</h1><p>สร้างกระดาษคำตอบ พิมพ์ แล้วตรวจด้วยกล้องได้ในไม่กี่นาที${stale ? ' <span class="sync-pill" id="homeSync"><span class="spinner"></span> กำลังอัปเดต</span>' : ''}</p></div>
      <button class="btn primary" id="new">${I.plus} สร้างกระดาษคำตอบ</button></div>
    <div class="stats">
      <div class="card stat"><b>${exams.length}</b><span>ชุดข้อสอบ</span></div>
      <div class="card stat"><b>${totalScanned}</b><span>กระดาษที่ตรวจแล้ว</span></div>
      <div class="card stat"><b>${exams.filter((e) => e.count).length}</b><span>ชุดที่มีผลคะแนน</span></div>
    </div>
    <div class="section-title"><h2 style="font-size:18px">ชุดข้อสอบของฉัน</h2>
      ${exams.length > 3 ? '<input class="in" id="q" type="search" placeholder="ค้นหาชื่อชุด/วิชา/ห้อง" style="max-width:260px" aria-label="ค้นหาชุดข้อสอบ">' : ''}</div>
    ${subjects.length > 1 ? `<div class="room-bar" id="subj" role="group" aria-label="กรองตามวิชา"><span class="hint">วิชา:</span><button class="chip-btn" data-s="" aria-pressed="true">ทั้งหมด</button>${subjects.map((x) => `<button class="chip-btn" data-s="${esc(x)}" aria-pressed="false">${esc(x)}</button>`).join('')}</div>` : ''}
    <div id="list"></div>`;
  let subj = '';
  const draw = (q = ($('#q') && $('#q').value) || '') => {
    const list = exams.filter((e) => (!subj || e.subject === subj) && (!q || (e.title + ' ' + e.subject + ' ' + (e.level || '') + ' ' + (e.rooms || []).join(' ')).toLowerCase().includes(q.toLowerCase())));
    $('#list').innerHTML = !exams.length
      ? `<div class="card empty">${mini}<h3>ยังไม่มีชุดข้อสอบ</h3><p>เริ่มจากสร้างกระดาษคำตอบชุดแรก กำหนดหัวกระดาษและจำนวนข้อได้เอง</p><button class="btn primary" id="new2">${I.plus} สร้างกระดาษคำตอบ</button></div>`
      : !list.length ? '<div class="card empty"><h3>ไม่พบชุดที่ค้นหา</h3></div>'
      : `<div class="exam-grid">${list.map((e) => `
        <article class="card exam-card" data-id="${esc(e.id)}" tabindex="0" role="link" aria-label="เปิด ${esc(e.title)}">
          <div class="exam-thumb">${mini}</div>
          <h3>${esc(e.title)}</h3>
          <div class="meta"><span>${e.n || 0} ข้อ</span>${e.subject ? `<span>${esc(e.subject)}</span>` : ''}${e.level ? `<span>${esc(e.level)}</span>` : ''}<span>แก้ไข ${fmtDate(e.updated)}</span></div>
          ${e.rooms && e.rooms.length ? `<div class="meta">${e.rooms.slice(0, 6).map((c) => `<span class="badge">${esc(c)}</span>`).join('')}${e.rooms.length > 6 ? `<span class="hint">+${e.rooms.length - 6}</span>` : ''}</div>` : ''}
          <div class="row" style="justify-content:space-between">
            ${e.count ? `<span class="badge ok">ตรวจแล้ว ${e.count} แผ่น</span>` : '<span class="badge">ยังไม่ได้ตรวจ</span>'}
            <span class="row" style="gap:2px">
              <button class="btn ghost sm icon" data-dup="${esc(e.id)}" title="ทำสำเนา" aria-label="ทำสำเนา ${esc(e.title)}">${I.copy}</button>
              <button class="btn ghost sm icon danger" data-del="${esc(e.id)}" title="ลบ" aria-label="ลบ ${esc(e.title)}">${I.trash}</button>
            </span></div>
        </article>`).join('')}</div>`;
    const n2 = $('#new2'); if (n2) n2.onclick = createDialog;
  };
  draw();
  $('#new').onclick = createDialog;
  if ($('#q')) $('#q').oninput = (e) => draw(e.target.value);
  if ($('#subj')) $('#subj').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; subj = b.dataset.s; $$('#subj [data-s]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('#list').onclick = async (e) => {
    const del = e.target.closest('[data-del]'), dup = e.target.closest('[data-dup]'), card = e.target.closest('[data-id]');
    if (del) {
      e.stopPropagation();
      const ex = exams.find((x) => x.id === del.dataset.del);
      if (!(await confirmBox('ลบชุดข้อสอบ?', `“${esc(ex.title)}” และผลคะแนนทั้งหมด ${ex.count || 0} รายการจะถูกลบถาวร กู้คืนไม่ได้`, 'ลบถาวร'))) return;
      const keep = exams; exams = exams.filter((x) => x !== ex); cache.set('home_' + S.user.id, exams); try { localStorage.removeItem('tvc_ex_' + ex.id); } catch {}
      toast('ลบแล้ว'); draw();
      call('deleteExam', { id: ex.id }).catch((x) => { exams = keep; cache.set('home_' + S.user.id, exams); if (onHome()) draw(); handle(x); toast('ลบไม่สำเร็จ — คืนรายการแล้ว', 'bad'); });
    } else if (dup) {
      e.stopPropagation();
      try { const src = (await call('getExam', { id: dup.dataset.dup })).exam; delete src.id; src.title += ' (สำเนา)'; const r = await call('saveExam', { exam: src }); location.hash = `#/exam/${r.id}`; } catch (x) { handle(x); }
    } else if (card) location.hash = `#/exam/${card.dataset.id}`;
  };
  $('#list').onkeydown = (e) => { const c = e.target.closest('[data-id]'); if (c && e.key === 'Enter' && e.target === c) location.hash = `#/exam/${c.dataset.id}`; };
}

/* ───── ผู้ดูแลระบบ ───── */
function tempPassword() {
  const c = 'abcdefghjkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(b, (x) => c[x % c.length]).join('');
}
const ago = (t) => {
  const ms = Date.now() - (Date.parse(t || '') || 0);
  if (!t || ms > 400 * 864e5) return '<span class="hint">–</span>';
  if (ms < 3600e3) return 'ไม่ถึงชั่วโมง';
  if (ms < 864e5) return Math.floor(ms / 3600e3) + ' ชม.ที่แล้ว';
  if (ms < 30 * 864e5) return Math.floor(ms / 864e5) + ' วันที่แล้ว';
  return fmtDate(t);
};
const statusBadge = (u) => u.status === 'pending' ? '<span class="badge warn">รออนุมัติ</span>' : u.status === 'suspended' ? '<span class="badge bad">ระงับ</span>' : '<span class="badge ok">ใช้งาน</span>';
async function viewAdmin() {
  document.title = 'ผู้ดูแลระบบ — ตรวจไว';
  S.exam = null;
  app.innerHTML = `${topbar()}<main id="main" class="wrap"><div class="boot"><span class="spinner"></span> กำลังโหลดข้อมูลผู้ใช้…</div></main>`;
  bindTopbar();
  let D;
  try { D = await call('adminOverview'); }
  catch (e) { handle(e); $('#main').innerHTML = `<div class="card empty"><h3>โหลดไม่สำเร็จ</h3><p>${esc(e.message)}</p><a class="btn" href="#/">กลับหน้าแรก</a></div>`; return; }
  const users = D.users.sort((a, b) => (b.status === 'pending') - (a.status === 'pending') || String(b.lastSeen || b.created).localeCompare(String(a.lastSeen || a.created)));
  const tot = (k) => users.reduce((s, u) => s + (u[k] || 0), 0);
  $('#main').innerHTML = `
    <div class="hello"><div><h1 class="row" style="gap:10px">${I.shield.replace('<svg', '<svg width="28" height="28"')} ผู้ดูแลระบบ</h1><p>จัดการผู้ใช้ทั้งหมด ดูชุดข้อสอบและผลคะแนนของทุกคน และตั้งค่าการสมัคร</p></div>
      <a class="btn" href="#/">${I.back} ชุดข้อสอบของฉัน</a></div>
    <div class="stats">
      <div class="card stat"><b>${users.length}</b><span>ผู้ใช้</span></div>
      <div class="card stat" ${users.some((u) => u.status === 'pending') ? 'style="border-color:#f6c88a;background:var(--warn-50)"' : ''}><b>${users.filter((u) => u.status === 'pending').length}</b><span>รออนุมัติ</span></div>
      <div class="card stat"><b>${users.filter((u) => u.lastSeen && Date.now() - Date.parse(u.lastSeen) < 7 * 864e5).length}</b><span>เข้าใช้ใน 7 วัน</span></div>
      <div class="card stat"><b>${tot('exams')}</b><span>ชุดข้อสอบทั้งหมด</span></div>
      <div class="card stat"><b>${tot('results')}</b><span>กระดาษที่ตรวจแล้ว</span></div>
    </div>
    <div class="card pad stack" style="margin-bottom:18px">
      <div><h2>การสมัครใช้งาน</h2><p class="hint" style="margin:2px 0 0">ผู้ดูแลระบบ (${esc(S.user.username)}) สมัคร/เข้าสู่ระบบได้เสมอ ไม่ว่าจะตั้งแบบไหน</p></div>
      <div class="seg" id="rm" role="group" aria-label="โหมดการสมัคร">${[['open', 'เปิดให้ทุกคน'], ['approve', 'ต้องรอแอดมินอนุมัติ'], ['code', 'ต้องใช้รหัสสมัคร'], ['closed', 'ปิดรับสมัคร']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${D.regMode === v}">${t}</button>`).join('')}</div>
      <div class="row" id="rcw" ${D.regMode === 'code' ? '' : 'hidden'}><label class="f grow" style="max-width:320px">รหัสสมัคร (บอกครูที่ต้องการให้ใช้)<input class="in" id="rc" value="${esc(D.regCode)}" maxlength="40" autocomplete="off"></label>
        <button class="btn sm" id="rcg" style="align-self:end">สุ่มรหัส</button></div>
      <div class="row"><button class="btn primary sm" id="rsave">บันทึกการตั้งค่า</button><span class="hint" id="rst"></span></div>
    </div>
    <div class="card pad">
      <div class="section-title"><h2>ผู้ใช้ทั้งหมด</h2><input class="in" id="uq" type="search" placeholder="ค้นหาชื่อ/ชื่อผู้ใช้" style="max-width:240px;min-height:36px" aria-label="ค้นหาผู้ใช้"></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>ชื่อ</th><th>ชื่อผู้ใช้</th><th>สถานะ</th><th>เข้าใช้ล่าสุด</th><th>สมัครเมื่อ</th><th class="num">ชุดข้อสอบ</th><th class="num">ตรวจแล้ว</th><th><span class="sr">จัดการ</span></th></tr></thead><tbody id="ut"></tbody></table></div>
    </div>`;
  let mode = D.regMode;
  $('#rm').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; mode = b.dataset.v; $$('#rm button').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#rcw').hidden = mode !== 'code'; $('#rst').textContent = 'ยังไม่ได้บันทึก'; };
  $('#rcg').onclick = () => { $('#rc').value = tempPassword().slice(0, 6).toUpperCase(); $('#rst').textContent = 'ยังไม่ได้บันทึก'; };
  $('#rsave').onclick = async (e) => {
    try { const r = await busy(e.currentTarget, () => call('adminSetReg', { mode, code: $('#rc').value })); $('#rst').textContent = ''; toast(r.regMode === 'code' ? `ตั้งรหัสสมัครแล้ว: ${r.regCode}` : r.regMode === 'closed' ? 'ปิดรับสมัครแล้ว' : r.regMode === 'approve' ? 'ผู้ใช้ใหม่ต้องรอคุณอนุมัติ' : 'เปิดให้ทุกคนสมัครแล้ว', 'ok'); }
    catch (x) { $('#rst').textContent = x.message; }
  };
  const draw = () => {
    const q = ($('#uq').value || '').toLowerCase();
    const list = users.filter((u) => !q || (u.name + ' ' + u.username).toLowerCase().includes(q));
    $('#ut').innerHTML = list.map((u) => `<tr data-u="${esc(u.id)}"><td><b>${esc(u.name)}</b> ${u.admin ? '<span class="badge pri">แอดมิน</span>' : ''}${u.hasPassword === false ? ' <span class="badge">Google</span>' : ''}${u.id === S.user.id ? ' <span class="badge">คุณ</span>' : ''}</td>
      <td>${esc(u.username)}</td><td>${statusBadge(u)}</td><td>${ago(u.lastSeen)}</td><td>${fmtDate(u.created)}</td><td class="num">${u.exams}</td><td class="num">${u.results}</td>
      <td style="text-align:right;white-space:nowrap">${u.admin ? '' : u.status === 'pending' ? `<button class="btn sm primary" data-st="active" data-id="${esc(u.id)}">อนุมัติ</button>` : u.status === 'suspended' ? `<button class="btn sm" data-st="active" data-id="${esc(u.id)}">เปิดใช้</button>` : `<button class="btn sm ghost" data-st="suspended" data-id="${esc(u.id)}">ระงับ</button>`}
        <button class="btn sm" data-ex="${esc(u.id)}" ${u.exams ? '' : 'disabled'}>ดูชุดข้อสอบ</button>
        <button class="btn ghost sm icon" data-pw="${esc(u.id)}" title="รีเซ็ตรหัสผ่าน" aria-label="รีเซ็ตรหัสผ่าน ${esc(u.username)}">${I.key}</button>
        ${u.id === S.user.id ? '' : `<button class="btn ghost sm icon danger" data-del="${esc(u.id)}" title="ลบผู้ใช้" aria-label="ลบผู้ใช้ ${esc(u.username)}">${I.trash}</button>`}</td></tr>
      <tr class="sub-row" data-for="${esc(u.id)}" hidden><td colspan="8"></td></tr>`).join('') || '<tr><td colspan="8" class="hint" style="text-align:center;padding:24px">ไม่พบผู้ใช้</td></tr>';
  };
  draw();
  $('#uq').oninput = draw;
  $('#ut').onclick = async (e) => {
    const bEx = e.target.closest('[data-ex]'), bPw = e.target.closest('[data-pw]'), bDel = e.target.closest('[data-del]'), bSt = e.target.closest('[data-st]');
    if (bSt) {
      const u = users.find((x) => x.id === bSt.dataset.id), st = bSt.dataset.st;
      if (st === 'suspended' && !(await confirmBox('ระงับผู้ใช้?', `<b>${esc(u.name)}</b> จะเข้าสู่ระบบไม่ได้จนกว่าจะเปิดใช้อีกครั้ง (ข้อมูลไม่ถูกลบ)`, 'ระงับ'))) return;
      try { await busy(bSt, () => call('adminSetStatus', { userId: u.id, status: st })); u.status = st; toast(st === 'active' ? `อนุญาตให้ ${u.name} ใช้งานแล้ว` : 'ระงับแล้ว', 'ok'); draw(); } catch (x) { handle(x); }
      return;
    }
    if (bEx) {
      const id = bEx.dataset.ex, row = $(`tr[data-for="${id}"]`), cell = row.firstElementChild;
      if (!row.hidden) { row.hidden = true; return; }
      row.hidden = false; cell.innerHTML = '<span class="spinner"></span> กำลังโหลด…';
      try {
        const { exams } = await call('adminUserExams', { userId: id });
        cell.innerHTML = exams.length ? `<div class="admin-exams">${exams.sort((a, b) => String(b.updated).localeCompare(String(a.updated))).map((x) => `<a class="admin-exam" href="#/exam/${esc(x.id)}/results"><b>${esc(x.title)}</b><span class="hint">${x.n || 0} ข้อ${x.subject ? ' · ' + esc(x.subject) : ''} · ตรวจแล้ว ${x.count} · แก้ไข ${fmtDate(x.updated)}</span></a>`).join('')}</div>` : '<span class="hint">ไม่มีชุดข้อสอบ</span>';
      } catch (x) { cell.textContent = x.message; }
    } else if (bPw) {
      const u = users.find((x) => x.id === bPw.dataset.pw), pw = tempPassword();
      const ok = await confirmBox('รีเซ็ตรหัสผ่าน?', `ตั้งรหัสผ่านใหม่ให้ <b>${esc(u.name)}</b> (${esc(u.username)}) — ผู้ใช้จะต้องเข้าสู่ระบบใหม่ด้วยรหัสชั่วคราวที่ระบบสุ่มให้`, 'รีเซ็ต', false);
      if (!ok) return;
      try {
        await call('adminResetPassword', { userId: u.id, password: pw });
        modal(`<h2>รหัสผ่านชั่วคราว</h2><p style="color:var(--muted);margin:6px 0 12px">แจ้งรหัสนี้ให้ ${esc(u.name)} แล้วให้เปลี่ยนรหัสเองที่เมนู “เปลี่ยนรหัสผ่าน”</p>
          <div class="temp-pw">${esc(pw)}</div><div class="modal-foot"><button class="btn" id="cpw">คัดลอก</button><button class="btn primary" data-close="">เสร็จ</button></div>`,
        { onOpen: (m) => { $('#cpw', m).onclick = async () => { try { await navigator.clipboard.writeText(pw); toast('คัดลอกแล้ว', 'ok'); } catch { toast('คัดลอกไม่ได้ — จดรหัสไว้แทน', 'bad'); } }; } });
      } catch (x) { handle(x); }
    } else if (bDel) {
      const u = users.find((x) => x.id === bDel.dataset.del);
      const ok = await confirmBox('ลบผู้ใช้?', `บัญชี <b>${esc(u.name)}</b> (${esc(u.username)}) พร้อมชุดข้อสอบ ${u.exams} ชุด และผลคะแนน ${u.results} รายการ จะถูกลบถาวร กู้คืนไม่ได้`, 'ลบถาวร');
      if (!ok) return;
      try { await call('adminDeleteUser', { userId: u.id }); users.splice(users.indexOf(u), 1); toast('ลบผู้ใช้แล้ว'); draw(); } catch (x) { handle(x); }
    }
  };
}

function createDialog() {
  modal(`<h2>สร้างกระดาษคำตอบ</h2><p class="hint" style="margin:0">แก้รายละเอียดทั้งหมดได้ภายหลัง</p>
    <form id="cf" class="stack" style="margin-top:16px">
      <label class="f">ชื่อชุดข้อสอบ<input class="in" name="title" required maxlength="80" placeholder="เช่น สอบกลางภาค ส32101 ม.5" autofocus></label>
      <label class="f">ชื่อโรงเรียน<input class="in" name="school" maxlength="80" placeholder="โรงเรียน…" value="${esc(localStorage.getItem('tv_school') || '')}"></label>
      <div class="grid2">
        <label class="f">จำนวนข้อ (1–${MAXQ})<input class="in" name="n" type="number" min="1" max="${MAXQ}" value="20" required inputmode="numeric"></label>
        <label class="f">จำนวนตัวเลือก<select class="in" name="choices"><option value="4">4 ตัวเลือก (ก–ง)</option><option value="5">5 ตัวเลือก (ก–จ)</option></select></label>
      </div>
      <div class="err" id="ce"></div>
      <div class="modal-foot" style="margin:0"><button type="button" class="btn" data-close="">ยกเลิก</button><button class="btn primary">สร้าง</button></div>
    </form>`, { onOpen: (m, close) => { $('#cf', m).onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    const n = +f.n.value;
    if (!f.title.value.trim()) return ($('#ce', m).textContent = 'ใส่ชื่อชุดข้อสอบ');
    if (!(n >= 1 && n <= MAXQ)) return ($('#ce', m).textContent = `จำนวนข้อต้องอยู่ระหว่าง 1–${MAXQ}`);
    try { localStorage.setItem('tv_school', f.school.value.trim()); } catch {}
    const ex = newExam({ title: f.title.value.trim(), school: f.school.value.trim() || undefined, n, choices: f.choices.value });
    ex.header.title = 'กระดาษคำตอบ ' + f.title.value.trim();
    ex.n = Math.min(ex.n, geometry(ex).maxQ);
    try { const r = await busy(f.querySelector('.primary'), () => call('saveExam', { exam: ex })); close(); location.hash = `#/exam/${r.id}`; }
    catch (x) { $('#ce', m).textContent = x.message; }
  }; } });
}

/* ───── หน้าชุดข้อสอบ ───── */
const TABS = [['design', 'ออกแบบ', 'ออกแบบกระดาษ'], ['key', 'เฉลย', 'เฉลย'], ['print', 'พิมพ์', 'พิมพ์'], ['scan', 'ตรวจ', 'ตรวจกระดาษ'], ['results', 'คะแนน', 'ผลคะแนน']];
async function viewExam(id, tab) {
  if (!S.exam || S.exam.id !== id) {
    const cached = cache.get('ex_' + id);
    if (cached && cached.exam) { applyExam(cached, true); refreshExam(id); }
    else {
      app.innerHTML = `${topbar()}<main id="main" class="wrap"><div class="boot"><span class="spinner"></span> กำลังโหลด…</div></main>`; bindTopbar();
      try { applyExam(await call('openExam', { id })); }
      catch (x) { handle(x); $('#main').innerHTML = `<div class="card empty"><h3>เปิดชุดข้อสอบไม่ได้</h3><p>${esc(x.message)}</p><a class="btn" href="#/">กลับหน้าแรก</a></div>`; return; }
    }
  }
  S.tab = TABS.some((t) => t[0] === tab) ? tab : 'design';
  const ex = S.exam;
  document.title = `${ex.title} — ตรวจไว`;
  app.innerHTML = `${topbar()}<main id="main" class="wrap">
    ${S.owner ? `<div class="card pad admin-banner">${I.shield}<div class="grow">กำลังดูข้อมูลของ <b>${esc(S.owner.name)}</b> <span class="hint">(${esc(S.owner.username)})</span> ในฐานะผู้ดูแลระบบ — แก้ไขได้ และจะบันทึกลงบัญชีของเจ้าของ</div><a class="btn sm" href="#/admin">กลับหน้าผู้ดูแล</a></div>` : ''}
    <div class="exam-head"><a class="btn ghost icon" href="${S.owner ? '#/admin' : '#/'}" aria-label="กลับ">${I.back}</a>
      <div class="grow"><h1 id="et">${esc(ex.title)}</h1><span class="save-state" id="ss">บันทึกแล้ว</span></div>
      <button class="btn sm" id="ren">${I.edit} เปลี่ยนชื่อ</button></div>
    <nav class="tabs" role="tablist" aria-label="ขั้นตอน">${TABS.map((t, i) => `<button role="tab" aria-selected="${t[0] === S.tab}" data-tab="${t[0]}"><span class="n">${i + 1}</span><span>${t[1]}</span></button>`).join('')}</nav>
    <section id="pane" role="tabpanel"></section></main>`;
  bindTopbar();
  $('.tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) location.hash = `#/exam/${ex.id}/${b.dataset.tab}`; };
  $('#ren').onclick = () => modal(`<h2>เปลี่ยนชื่อชุดข้อสอบ</h2><form id="rf" style="margin-top:14px" class="stack"><input class="in" name="t" maxlength="80" required value="${esc(ex.title)}" aria-label="ชื่อชุดข้อสอบ">
    <div class="modal-foot" style="margin:0"><button type="button" class="btn" data-close="">ยกเลิก</button><button class="btn primary">บันทึก</button></div></form>`,
    { onOpen: (m, close) => { $('#rf', m).onsubmit = (e) => { e.preventDefault(); const v = e.target.t.value.trim(); if (!v) return; ex.title = v; $('#et').textContent = v; document.title = `${v} — ตรวจไว`; save(); close(); }; } });
  ({ design: paneDesign, key: paneKey, print: panePrint, scan: paneScan, results: paneResults })[S.tab]();
}
function applyExam(o, fromCache) {
  S.exam = normalize(o.exam); S.results = o.results || []; S.owner = o.owner || null; S.keySet = 0; S.editSeq = 0;
  if (!fromCache) cacheExam();
}
// โหลดข้อมูลล่าสุดเบื้องหลัง แล้วอัปเดตหน้าถ้ามีการเปลี่ยนแปลง (ไม่รบกวนเมื่อกำลังแก้ไข/สแกนอยู่)
async function refreshExam(id) {
  const seq = S.editSeq;
  let o;
  try { o = await call('openExam', { id }); } catch (e) { if (e.auth) handle(e); else if (S.exam && S.exam.id === id) toast('ออฟไลน์ — แสดงข้อมูลล่าสุดที่จำไว้', 'bad'); return; }
  if (!S.exam || S.exam.id !== id || S.editSeq !== seq) return;
  const same = o.exam.updated === S.exam.updated && JSON.stringify(o.results) === JSON.stringify(S.results);
  if (same) return;
  const busy = cam || $('.modal-bg') || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  applyExam(o);
  if (!busy) viewExam(id, S.tab); else toast('มีข้อมูลใหม่จากเซิร์ฟเวอร์ — จะแสดงเมื่อเปลี่ยนแท็บ', '');
}
function normalize(ex) {
  const d = newExam();
  const hadLayout = !!ex.mcLayout, hadId = !!ex.idLayout;
  ex = { ...d, ...ex, header: normalizeHeader({ ...d.header, ...(ex.header || {}) }) };
  if (!hadLayout) ex.mcLayout = 'vertical'; // ชุดเก่าคงแบบเดิม กระดาษที่พิมพ์ไปแล้วยังตรวจได้
  if (!hadId) ex.idLayout = 'vertical';
  ex.written = { ...newWritten(), ...(ex.written || {}) };
  ex.keys = Array.isArray(ex.keys) && ex.keys.length ? ex.keys : [[]];
  ex.points = ex.points || []; ex.roster = ex.roster || [];
  return ex;
}

let saveT = null, saving = null;
function save(now) {
  const ss = $('#ss'); if (ss) ss.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> กำลังบันทึก…';
  clearTimeout(saveT);
  return new Promise((res) => { saveT = setTimeout(async () => {
    await saving;
    S.editSeq = (S.editSeq || 0) + 1;
    saving = call('saveExam', { exam: S.exam }).then((r) => { S.exam.updated = r.updated; cacheExam(); const s = $('#ss'); if (s) s.textContent = 'บันทึกแล้ว ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }); })
      .catch((e) => { handle(e); const s = $('#ss'); if (s) s.innerHTML = '<span style="color:var(--bad)">บันทึกไม่สำเร็จ</span>'; });
    await saving; res();
  }, now ? 0 : 700); });
}

/* ── 1) ออกแบบ ── */
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setPath = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((a, k) => (a[k] ??= {}), o)[last] = v; };
const SIZES = {
  'header.fmt.schoolSize': [['เล็ก', 4.2], ['กลาง', 5], ['ใหญ่', 5.8]],
  'header.fmt.titleSize': [['เล็ก', 3.7], ['กลาง', 4.3], ['ใหญ่', 5]],
  'header.fmt.fieldSize': [['เล็ก', 3.1], ['กลาง', 3.5], ['ใหญ่', 4]],
};
function paneDesign() {
  const ex = S.exam, h = ex.header, sh = h.show, fm = h.fmt, W = ex.written;
  const chk = (path, label, extra = '') => `<label class="switch"><input type="checkbox" data-bind="${path}" ${getPath(ex, path) ? 'checked' : ''} ${extra}> ${label}</label>`;
  const sizeSel = (path, label) => `<label class="f">${label}<select class="in" data-bind="${path}" data-num>${SIZES[path].map(([t, v]) => `<option value="${v}" ${+getPath(ex, path) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const g = geometry(ex);
  const over = writtenPageOverflow(ex);
  $('#pane').innerHTML = `<div class="split">
    <div class="stack">
      <div class="card pad stack">
        <div><h2>ส่วนหัวกระดาษ</h2><p class="hint" style="margin:2px 0 0">ติ๊กเพื่อแสดง/ซ่อนแต่ละส่วน · ส่วนที่ซ่อน กระดาษจะเลื่อนขึ้นให้ใส่ข้อได้มากขึ้น</p></div>
        <div class="opt-row">${chk('header.show.school', '')}<label class="f grow">ชื่อโรงเรียน / หน่วยงาน<input class="in" data-bind="header.school" value="${esc(h.school)}" maxlength="90" ${sh.school ? '' : 'disabled'}></label></div>
        <div class="opt-row">${chk('header.show.title', '')}<label class="f grow">หัวเรื่อง<input class="in" data-bind="header.title" value="${esc(h.title)}" maxlength="90" ${sh.title ? '' : 'disabled'}></label></div>
        <div class="opt-row">${chk('header.show.logo', '')}<div class="logo-pick grow"><div class="ph" id="lgp">${h.logo ? `<img src="${esc(h.logo)}" alt="โลโก้">` : 'โลโก้'}</div>
          <div class="stack" style="gap:6px"><div class="row"><label class="btn sm">${I.up} เลือกรูปโลโก้<input type="file" accept="image/*" id="lgf" hidden></label>
            ${h.logo ? '<button class="btn sm ghost danger" id="lgx">นำออก</button>' : ''}</div><span class="hint">PNG/JPG — ย่อขนาดอัตโนมัติ</span></div></div></div>
        <div class="sub">
          <div class="row" style="justify-content:space-between;margin-bottom:8px">${chk('header.show.fields', '<b>ช่องรายละเอียด</b>')}
            <button class="btn sm" id="fadd" ${h.fields.length >= 12 ? 'disabled' : ''}>${I.plus} เพิ่มช่อง</button></div>
          <p class="hint" style="margin:0 0 8px">ติ๊กหน้าช่องเพื่อแสดง · ใส่ค่าไว้ หรือเว้นว่างให้นักเรียนเขียนเอง</p>
          <div class="fields-list" id="fl"></div></div>
        <div class="sub">${chk('header.show.studentLine', '<b>บรรทัดให้นักเรียนเขียน</b>')}
          <label class="f" style="margin-top:8px">หัวข้อ (คั่นด้วยจุลภาค)<input class="in" id="stl" value="${esc(h.studentLabels.join(', '))}" maxlength="120" ${sh.studentLine ? '' : 'disabled'} placeholder="ชื่อ-สกุล, ชั้น, เลขที่"></label></div>
        <div class="sub">${chk('header.show.panel', '<b>กล่องคำชี้แจง</b> (ข้างช่องเลขประจำตัว)')}
          <div class="stack" style="gap:10px;margin-top:10px;${sh.panel ? '' : 'opacity:.5;pointer-events:none'}">
            ${chk('header.show.instructions', 'ข้อความคำชี้แจง')}
            <textarea class="in" data-bind="header.instructions" maxlength="400" rows="3" ${sh.instructions ? '' : 'disabled'} aria-label="คำชี้แจง">${esc(h.instructions)}</textarea>
            <div class="row" style="gap:18px">${chk('header.show.example', 'ตัวอย่างการฝน')}${chk('header.show.scoreBox', 'ตารางคะแนน')}${chk('header.show.grader', 'ช่องผู้ตรวจ')}</div>
          </div></div>
      </div>

      <div class="card pad stack">
        <h2>จัดรูปแบบ</h2>
        <div><div class="f" style="margin-bottom:6px">การจัดหัวกระดาษ</div><div class="seg" id="al">${[['center', 'กึ่งกลาง'], ['left', 'ชิดซ้าย']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${fm.align === v}">${t}</button>`).join('')}</div></div>
        <div class="grid3">${sizeSel('header.fmt.schoolSize', 'ขนาดชื่อโรงเรียน')}${sizeSel('header.fmt.titleSize', 'ขนาดหัวเรื่อง')}${sizeSel('header.fmt.fieldSize', 'ขนาดช่องรายละเอียด')}</div>
        <div class="grid2">
          <label class="f">ช่องรายละเอียดต่อแถว<select class="in" data-bind="header.fmt.perRow" data-num>${[1, 2, 3, 4].map((v) => `<option value="${v}" ${+fm.perRow === v ? 'selected' : ''}>${v} ช่อง</option>`).join('')}</select></label>
          <label class="f">หัวข้อส่วนปรนัย (ไม่บังคับ)<input class="in" data-bind="mcTitle" value="${esc(ex.mcTitle || '')}" maxlength="80" placeholder="เช่น ตอนที่ 1 ปรนัย 30 ข้อ"></label>
        </div>
      </div>

      <div class="card pad stack">
        <h2>รูปแบบการฝน (ปรนัย)</h2>
        <div class="grid2">
          <label class="f">จำนวนข้อ <span class="hint" id="mx">(ใส่ได้สูงสุด ${g.maxQ} ข้อ)</span><input class="in" type="number" min="1" max="${g.maxQ}" id="nq" value="${ex.n}" inputmode="numeric"></label>
          <label class="f">ตัวอักษรตัวเลือก<select class="in" id="lb">${Object.entries({ th: 'ก ข ค ง จ', en: 'A B C D E', num: '1 2 3 4 5' }).map(([k, v]) => `<option value="${k}" ${ex.labels === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        </div>
        <div><div class="f" style="margin-bottom:6px">การเรียงข้อปรนัย</div><div class="seg" id="ml">${[['horizontal', 'แนวนอน เต็มความกว้าง'], ['vertical', 'แนวตั้ง เต็มความสูง']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${(ex.mcLayout || 'vertical') === v}">${t}</button>`).join('')}</div>
          <p class="hint" style="margin:6px 0 0">${ex.mcLayout === 'horizontal' ? 'กระจายข้อเป็นแถวเต็มความกว้าง ใช้พื้นที่น้อย — พื้นที่ด้านล่างที่เหลือใช้เป็นส่วนข้อเขียนได้ (เปิด “ส่วนข้อเขียน” แบบท้ายหน้า บรรทัดจะขยายเต็มหน้าเอง)' : 'เรียงลงทีละคอลัมน์จนเต็มความสูงหน้า'}</p></div>
        <div><div class="f" style="margin-bottom:6px">จำนวนตัวเลือก</div><div class="seg" id="ch">${[4, 5].map((c) => `<button type="button" aria-pressed="${ex.choices === c}" data-v="${c}">${c} ตัวเลือก</button>`).join('')}</div></div>
        <div class="grid2">
          <label class="f">หลักของเลขประจำตัว<select class="in" id="idd">${Array.from({ length: 11 }, (_, i) => `<option value="${i}" ${ex.idDigits === i ? 'selected' : ''}>${i ? i + ' หลัก' : 'ไม่ใช้'}</option>`).join('')}</select></label>
          <label class="f">ชุดข้อสอบ (สลับชุด)<select class="in" id="sets">${[0, 2, 3, 4, 5].map((i) => `<option value="${i}" ${ex.sets === i ? 'selected' : ''}>${i ? i + ' ชุด' : 'ชุดเดียว'}</option>`).join('')}</select></label>
        </div>
        <div><div class="f" style="margin-bottom:6px">รูปแบบช่องเลขประจำตัว/ชุด</div><div class="seg" id="idl">${[['horizontal', 'แนวนอน (ประหยัดพื้นที่)'], ['vertical', 'แนวตั้ง']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${(ex.idLayout || 'vertical') === v}">${t}</button>`).join('')}</div></div>
        <p class="hint" style="margin:0">ระบบจับคู่ชื่อนักเรียนจากเลขประจำตัวได้ ถ้าใส่รายชื่อไว้ในแท็บ “คะแนน”</p>
      </div>

      <div class="card pad stack">
        <div class="row" style="justify-content:space-between"><h2>ส่วนข้อเขียน (อัตนัย)</h2>${chk('written.on', 'เพิ่มส่วนข้อเขียน')}</div>
        ${W.on ? `
        <label class="f">ชื่อตอน<input class="in" data-bind="written.title" value="${esc(W.title)}" maxlength="80"></label>
        <div class="row" style="gap:18px;align-items:end">
          <div><div class="f" style="margin-bottom:6px">ตำแหน่ง</div><div class="seg" id="wp">${[['bottom', ex.mcLayout === 'horizontal' ? 'หน้าเดียวกัน (เต็มพื้นที่ด้านล่าง)' : 'หน้าเดียวกัน (ท้ายหน้า)'], ['page2', 'หน้า 2 (แยกแผ่น/หลังกระดาษ)']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${W.place === v}">${t}</button>`).join('')}</div></div>
          ${chk('written.scoreTable', 'ตารางคะแนนข้อเขียน')}
        </div>
        <div class="w-items" id="wi">${W.items.map((it, i) => `<div class="w-item" data-i="${i}">
          <div class="w-top"><label class="f">ข้อ<input class="in" data-w="l" value="${esc(it.l)}" maxlength="8"></label>
            <label class="f">คะแนนเต็ม<input class="in" type="number" min="0" step="0.5" data-w="max" value="${esc(it.max)}"></label>
            <label class="f">${W.place === 'bottom' && ex.mcLayout === 'horizontal' ? 'บรรทัดขั้นต่ำ (ขยายเต็มหน้าเอง)' : 'บรรทัดเขียนตอบ'}<input class="in" type="number" min="0" max="40" data-w="lines" value="${esc(it.lines)}"></label>
            <span class="btns"><button class="btn ghost sm icon" data-wu="${i}" aria-label="เลื่อนขึ้น" ${i ? '' : 'disabled'}>${I.upA}</button><button class="btn ghost sm icon" data-wd="${i}" aria-label="เลื่อนลง" ${i < W.items.length - 1 ? '' : 'disabled'}>${I.dnA}</button><button class="btn ghost sm icon danger" data-wx="${i}" aria-label="ลบข้อ">${I.x}</button></span></div>
          <label class="f">คำถาม / โจทย์ (ไม่บังคับ — พิมพ์บนกระดาษ)<textarea class="in" data-w="q" rows="2" maxlength="600">${esc(it.q)}</textarea></label></div>`).join('')}</div>
        <div class="row"><button class="btn sm" id="wadd" ${W.items.length >= 20 ? 'disabled' : ''}>${I.plus} เพิ่มข้อเขียน</button><span class="hint">คะแนนเต็มข้อเขียน <b id="wt">${writtenTotal(ex)}</b> · กรอกคะแนนได้ที่แท็บ “คะแนน”</span></div>
        <div id="wwarn"></div>` : '<p class="hint" style="margin:0">เพิ่มข้อสอบเขียนตอบ พร้อมบรรทัดเขียนและตารางคะแนน คะแนนข้อเขียนรวมกับคะแนนปรนัยในหน้าผลคะแนนได้</p>'}
      </div>
    </div>
    <aside class="card preview" aria-label="ตัวอย่างกระดาษ"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h2>ตัวอย่าง</h2>
      <button class="btn sm primary" id="gp">${I.print} ไปหน้าพิมพ์</button></div><div class="sheet-box" id="pv"></div></aside>
  </div>`;
  const pv = () => {
    const p2 = renderWrittenPage(ex);
    $('#pv').innerHTML = renderSheet(ex) + (p2 ? '<div class="hint" style="margin:12px 0 6px;text-align:center">หน้า 2 — ส่วนข้อเขียน</div>' + p2 : '');
    const gg = geometry(ex), mx = $('#mx'); if (mx) mx.textContent = `(ใส่ได้สูงสุด ${gg.maxQ} ข้อ)`;
    $('#nq').max = gg.maxQ;
    const ww = $('#wwarn');
    if (ww) {
      const ov = writtenPageOverflow(ex), msg = [];
      if (ov) msg.push(`ส่วนข้อเขียนยาวเกินหน้า 2 ประมาณ ${Math.ceil(ov / 7.5)} บรรทัด — ลดจำนวนบรรทัดหรือข้อลง`);
      if (W.place === 'bottom' && gg.maxQ < ex.n) msg.push(`ท้ายหน้าเหลือที่ใส่ปรนัยได้ ${gg.maxQ} ข้อ — ลดบรรทัดข้อเขียน หรือย้ายไปหน้า 2`);
      ww.innerHTML = msg.map((m) => `<div class="badge warn" style="display:flex;border-radius:10px;padding:6px 10px;white-space:normal">${esc(m)}</div>`).join('');
    }
  };
  document.fonts.ready.then(pv); pv();
  const clampN = () => {
    const gg = geometry(ex);
    if (ex.n > gg.maxQ && gg.maxQ > 0) { toast(`พื้นที่ใส่ปรนัยได้สูงสุด ${gg.maxQ} ข้อ — ปรับจำนวนข้อเป็น ${gg.maxQ}`, 'bad'); ex.n = gg.maxQ; $('#nq').value = ex.n; }
  };
  const changed = () => { clampN(); pv(); save(); };
  const pane = $('#pane');
  // ผูกช่องทั่วไป
  pane.oninput = (e) => {
    const t = e.target, p = t.dataset.bind; if (!p) return;
    if (t.type === 'checkbox') return;
    setPath(ex, p, t.hasAttribute('data-num') ? +t.value : t.value); changed();
  };
  pane.onchange = (e) => {
    const t = e.target, p = t.dataset.bind; if (!p) return;
    if (t.type === 'checkbox') {
      setPath(ex, p, t.checked);
      if (p === 'written.on') {
        if (t.checked) {
          if (!(W.items || []).length) W.items = newWritten().items;
          W.place = 'bottom';
          // ข้อเขียนข้อแรกค่าเริ่มต้นเดิม (6 บรรทัด) → ลดเป็น 3 บรรทัดขั้นต่ำ ให้เหลือที่ปรนัย
          if (W.items.length === 1 && !W.items[0].q && +W.items[0].lines === 6) W.items[0].lines = 3;
        }
        changed(); return paneDesign();
      }
      if (/^header\.show\.(school|title|studentLine|instructions|panel)$/.test(p)) { changed(); return paneDesign(); }
      changed();
    } else if (t.tagName === 'SELECT') { setPath(ex, p, t.hasAttribute('data-num') ? +t.value : t.value); changed(); }
  };
  $('#stl').oninput = (e) => { h.studentLabels = e.target.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean).slice(0, 6); changed(); };
  $('#al').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; fm.align = b.dataset.v; $$('#al button').forEach((x) => x.setAttribute('aria-pressed', x === b)); changed(); };

  const drawFields = () => {
    $('#fl').innerHTML = h.fields.map((f, i) => `<div class="field-row f4">
      <input type="checkbox" class="cb" data-fo="${i}" ${f.on !== false ? 'checked' : ''} aria-label="แสดงช่องที่ ${i + 1}">
      <input class="in" data-fl="${i}" value="${esc(f.l)}" placeholder="หัวข้อ เช่น วิชา" aria-label="หัวข้อช่องที่ ${i + 1}" maxlength="30">
      <input class="in" data-fv="${i}" value="${esc(f.v)}" placeholder="ค่า (เว้นว่าง = ให้เขียน)" aria-label="ค่าช่องที่ ${i + 1}" maxlength="50">
      <span class="btns"><button class="btn ghost sm icon" data-fu="${i}" aria-label="เลื่อนขึ้น" ${i ? '' : 'disabled'}>${I.upA}</button><button class="btn ghost sm icon" data-fd="${i}" aria-label="เลื่อนลง" ${i < h.fields.length - 1 ? '' : 'disabled'}>${I.dnA}</button><button class="btn ghost sm icon danger" data-fx="${i}" aria-label="ลบช่อง">${I.x}</button></span></div>`).join('') || '<p class="hint">ไม่มีช่องรายละเอียด</p>';
    $('#fadd').disabled = h.fields.length >= 12;
    $('#fl').style.opacity = sh.fields ? '' : '.5';
  };
  drawFields();
  $('#fl').oninput = (e) => { const t = e.target; if (t.dataset.fl) h.fields[+t.dataset.fl].l = t.value; else if (t.dataset.fv) h.fields[+t.dataset.fv].v = t.value; else return; changed(); };
  $('#fl').onchange = (e) => { const t = e.target; if (t.dataset.fo == null) return; h.fields[+t.dataset.fo].on = t.checked; changed(); };
  $('#fl').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +(b.dataset.fu ?? b.dataset.fd ?? b.dataset.fx);
    if (b.dataset.fx != null) h.fields.splice(i, 1);
    else { const j = b.dataset.fu != null ? i - 1 : i + 1; [h.fields[i], h.fields[j]] = [h.fields[j], h.fields[i]]; }
    drawFields(); changed();
  };
  $('#fadd').onclick = () => { if (h.fields.length < 12) { h.fields.push({ l: '', v: '', on: true }); drawFields(); $(`[data-fl="${h.fields.length - 1}"]`).focus(); } };
  $('#lgf').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { h.logo = await shrinkImage(f, 220); sh.logo = true; save(); paneDesign(); } catch { toast('อ่านรูปไม่ได้', 'bad'); }
  };
  if ($('#lgx')) $('#lgx').onclick = () => { h.logo = ''; save(); paneDesign(); };
  $('#nq').onchange = (e) => { const mx = geometry(ex).maxQ; const v = Math.max(1, Math.min(mx, Math.round(+e.target.value || 1))); e.target.value = v; ex.n = v; changed(); };
  $('#lb').onchange = (e) => { ex.labels = e.target.value; changed(); };
  $('#ml').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; ex.mcLayout = b.dataset.v; changed(); paneDesign(); };
  $('#ch').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; ex.choices = +b.dataset.v; $$('#ch button').forEach((x) => x.setAttribute('aria-pressed', x === b)); ex.keys = ex.keys.map((k) => k.map((v) => (v === '*' ? v : (v || '').split('').filter((c) => +c < ex.choices).join('')))); changed(); };
  $('#idd').onchange = (e) => { ex.idDigits = +e.target.value; changed(); };
  $('#idl').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; ex.idLayout = b.dataset.v; $$('#idl button').forEach((x) => x.setAttribute('aria-pressed', x === b)); changed(); };
  $('#sets').onchange = (e) => { ex.sets = +e.target.value; while (ex.keys.length < setCount(ex)) ex.keys.push([]); S.keySet = 0; changed(); };
  // ข้อเขียน
  if (W.on) {
    $('#wp').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; W.place = b.dataset.v; changed(); paneDesign(); };
    const wi = $('#wi');
    wi.oninput = (e) => {
      const t = e.target, k = t.dataset.w; if (!k) return;
      const it = W.items[+t.closest('.w-item').dataset.i];
      it[k] = k === 'max' || k === 'lines' ? (t.value === '' ? '' : +t.value) : t.value;
      $('#wt').textContent = writtenTotal(ex); changed();
    };
    wi.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const i = +(b.dataset.wu ?? b.dataset.wd ?? b.dataset.wx);
      if (b.dataset.wx != null) W.items.splice(i, 1);
      else { const j = b.dataset.wu != null ? i - 1 : i + 1; [W.items[i], W.items[j]] = [W.items[j], W.items[i]]; }
      if (!W.items.length) W.on = false;
      changed(); paneDesign();
    };
    $('#wadd').onclick = () => { const last = W.items[W.items.length - 1]; W.items.push({ l: String(W.items.length + 1), q: '', max: last ? last.max : 5, lines: last ? last.lines : 6 }); changed(); paneDesign(); };
  }
  $('#gp').onclick = () => (location.hash = `#/exam/${ex.id}/print`);
}
function shrinkImage(file, max) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const png = c.toDataURL('image/png');
      res(png.length < 40000 ? png : c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = rej; img.src = url;
  });
}

/* ── 2) เฉลย ── */
function paneKey() {
  const ex = S.exam, L = labelsOf(ex), nS = setCount(ex);
  while (ex.keys.length < nS) ex.keys.push([]);
  const set = Math.min(S.keySet, nS - 1);
  const key = ex.keys[set];
  const usePts = ex.points.some((p) => p !== '' && p != null && +p !== 1) || S.showPts;
  const done = () => Array.from({ length: ex.n }, (_, q) => key[q]).filter(Boolean).length;
  $('#pane').innerHTML = `<div class="card pad">
    <div class="section-title"><div><h2>เฉลยคำตอบ</h2><p class="hint" style="margin:2px 0 0">แตะตัวเลือกที่ถูก · แก้เฉลยภายหลังได้ คะแนนทุกคนคำนวณใหม่อัตโนมัติ</p></div>
      ${nS > 1 ? `<div class="seg" id="ks" aria-label="เลือกชุด">${Array.from({ length: nS }, (_, i) => `<button aria-pressed="${i === set}" data-s="${i}">ชุด ${L[i]}</button>`).join('')}</div>` : ''}</div>
    <div class="key-tools">
      <div class="progress" aria-hidden="true"><i id="kpb"></i></div><span id="kp" class="hint"></span>
      <span class="grow"></span>
      <label class="switch"><input type="checkbox" id="multi" ${S.multiKey ? 'checked' : ''}> ถูกได้หลายตัวเลือก</label>
      <label class="switch"><input type="checkbox" id="pts" ${usePts ? 'checked' : ''}> คะแนนรายข้อ</label>
      <button class="btn sm" id="paste">วางเฉลยแบบข้อความ</button>
      ${nS > 1 && set > 0 ? '<button class="btn sm" id="cp0">คัดลอกจากชุด ' + L[0] + '</button>' : ''}
      <button class="btn sm ghost danger" id="clr">ล้าง</button>
    </div>
    <div class="key-grid" id="kg">${Array.from({ length: ex.n }, (_, q) => `<div class="key-row" data-q="${q}">
      <span class="q">${q + 1}</span>
      ${L.slice(0, ex.choices).map((l, c) => `<button class="chip" data-c="${c}" aria-label="ข้อ ${q + 1} ตัวเลือก ${l}" aria-pressed="false">${l}</button>`).join('')}
      <button class="all" data-all title="ยกเลิกข้อนี้ ให้คะแนนทุกคน" aria-pressed="false">ทุกคน</button>
      ${usePts ? `<input class="in pt" data-pt type="number" step="0.5" min="0" value="${pointOf(ex, q)}" aria-label="คะแนนข้อ ${q + 1}">` : ''}
    </div>`).join('')}</div>
    <p class="hint" style="margin:14px 0 0">คะแนนเต็ม <b id="tp">${totalPoints(ex)}</b> คะแนน</p></div>`;
  const paint = () => {
    $$('#kg .key-row').forEach((row) => {
      const q = +row.dataset.q, k = key[q] || '';
      $$('.chip', row).forEach((b) => b.setAttribute('aria-pressed', k !== '*' && k.includes(b.dataset.c)));
      $('.all', row).setAttribute('aria-pressed', k === '*');
    });
    const d = done(); $('#kp').textContent = `เฉลยแล้ว ${d}/${ex.n} ข้อ`; $('#kpb').style.width = (d / ex.n * 100) + '%';
    $('#tp').textContent = totalPoints(ex);
  };
  paint();
  $('#kg').onclick = (e) => {
    const row = e.target.closest('.key-row'); if (!row) return; const q = +row.dataset.q;
    const chip = e.target.closest('.chip'), all = e.target.closest('[data-all]');
    let k = key[q] || '';
    if (chip) {
      const c = chip.dataset.c; if (k === '*') k = '';
      if (S.multiKey) k = k.includes(c) ? k.replace(c, '') : [...k + c].sort().join('');
      else k = k === c ? '' : c;
    } else if (all) k = k === '*' ? '' : '*';
    else return;
    for (let i = key.length; i < q; i++) key[i] = key[i] || '';
    key[q] = k; paint(); save();
    if (chip && !S.multiKey && k) { const nx = $(`.key-row[data-q="${q + 1}"] .chip`); nx && nx.focus({ preventScroll: true }); }
  };
  $('#kg').oninput = (e) => { if (e.target.dataset.pt == null) return; const q = +e.target.closest('.key-row').dataset.q; ex.points[q] = e.target.value; $('#tp').textContent = totalPoints(ex); save(); };
  $('#kg').onkeydown = (e) => {
    const row = e.target.closest('.key-row'); if (!row || e.target.tagName === 'INPUT') return;
    const i = '1234512345กขคงจabcde'.indexOf(e.key.toLowerCase());
    if (i >= 0) { const c = i % 5; const b = $(`.chip[data-c="${c}"]`, row); if (b) { e.preventDefault(); b.click(); } }
  };
  if ($('#ks')) $('#ks').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { S.keySet = +b.dataset.s; paneKey(); } };
  $('#multi').onchange = (e) => { S.multiKey = e.target.checked; };
  $('#pts').onchange = (e) => { S.showPts = e.target.checked; if (!e.target.checked) { ex.points = []; save(); } paneKey(); };
  $('#clr').onclick = async () => { if (await confirmBox('ล้างเฉลยชุดนี้?', 'คำตอบที่เฉลยไว้ทั้งหมดของชุดนี้จะถูกลบ', 'ล้างเฉลย')) { ex.keys[set] = []; save(); paneKey(); } };
  if ($('#cp0')) $('#cp0').onclick = () => { ex.keys[set] = [...ex.keys[0]]; save(); paneKey(); };
  $('#paste').onclick = () => modal(`<h2>วางเฉลยแบบข้อความ</h2><p class="hint" style="margin:0">พิมพ์ตัวเลือกเรียงตามข้อ เช่น <b>กขคงก…</b> หรือ <b>1234…</b> หรือ <b>ABCD…</b> (เว้นวรรค/ขึ้นบรรทัด/เลขข้อได้)</p>
    <textarea class="in" id="pt" rows="5" style="margin-top:12px" placeholder="1.ก 2.ค 3.ข … หรือ กคขง…"></textarea><div class="err" id="pe"></div>
    <div class="modal-foot"><button class="btn" data-close="">ยกเลิก</button><button class="btn primary" id="pok">ใช้เฉลยนี้</button></div>`,
  { onOpen: (m, close) => { $('#pok', m).onclick = () => {
    let s = $('#pt', m).value.replace(/\d+\s*[.)]/g, ' ');
    const map = { ก: 0, ข: 1, ค: 2, ง: 3, จ: 4, a: 0, b: 1, c: 2, d: 3, e: 4, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 };
    const out = [...s.toLowerCase()].filter((ch) => ch in map).map((ch) => map[ch]);
    if (!out.length) return ($('#pe', m).textContent = 'ไม่พบตัวเลือกในข้อความ');
    if (out.some((v) => v >= ex.choices)) return ($('#pe', m).textContent = `มีตัวเลือกเกิน ${ex.choices} ตัวเลือก`);
    out.slice(0, ex.n).forEach((v, q) => (key[q] = String(v)));
    save(); close(); paneKey(); toast(`ใส่เฉลย ${Math.min(out.length, ex.n)} ข้อแล้ว`, 'ok');
  }; } });
}

/* ── 3) พิมพ์ ── */
function panePrint() {
  const ex = S.exam, L = labelsOf(ex), nS = setCount(ex);
  const fitQ = geometry(ex).maxQ, over = ex.n > fitQ;
  $('#pane').innerHTML = `<div class="split">
    <div class="stack">
      <div class="card pad stack">
        <h2>พิมพ์กระดาษคำตอบ</h2>
        ${over ? `<div class="badge bad" style="display:flex;white-space:normal;border-radius:10px;padding:8px 12px">กระดาษนี้มีที่ใส่ปรนัยได้ ${fitQ} ข้อ แต่ตั้งไว้ ${ex.n} ข้อ — ข้อ ${fitQ + 1}–${ex.n} จะไม่ถูกพิมพ์และนับเป็นผิด แก้ที่แท็บ “ออกแบบ” (ลดจำนวนข้อ หรือย้ายข้อเขียนไปหน้า 2)</div>` : ''}
        <p style="margin:0;color:var(--muted)">พิมพ์ขนาด <b>A4</b> ตั้งค่าเครื่องพิมพ์เป็น <b>ขนาดจริง (100%)</b> ไม่ย่อ/ขยาย ถ่ายเอกสารต่อได้ตามจำนวนนักเรียน</p>
        <label class="f">จำนวนแผ่นที่จะพิมพ์ครั้งนี้<input class="in" id="cp" type="number" min="1" max="200" value="1" inputmode="numeric" style="max-width:160px"></label>
        ${renderWrittenPage(ex) ? '<label class="switch"><input type="checkbox" id="p2" checked> พิมพ์หน้า 2 (ข้อเขียน) ต่อท้ายทุกแผ่น — เลือกพิมพ์ 2 หน้า (หน้า-หลัง) ที่เครื่องพิมพ์ได้</label>' : ''}
        <div class="row"><button class="btn primary" id="pr">${I.print} พิมพ์กระดาษคำตอบ</button></div>
      </div>
      <div class="card pad stack">
        <h2>ใบเฉลย (สำหรับครู)</h2>
        <p style="margin:0;color:var(--muted)">กระดาษที่ฝนเฉลยไว้แล้ว ใช้ทาบตรวจด้วยมือ หรือลองถ่ายทดสอบการตรวจด้วยกล้อง</p>
        <div class="row">${Array.from({ length: nS }, (_, i) => `<button class="btn" data-key="${i}">${I.key} ใบเฉลย${nS > 1 ? ' ชุด ' + L[i] : ''}</button>`).join('')}</div>
      </div>
      <div class="card pad stack">
        <h2>คำแนะนำเพื่อให้ตรวจได้แม่นยำ</h2>
        <ul style="margin:0;padding-left:20px;color:var(--muted);display:grid;gap:4px">
          <li>อย่าให้สี่เหลี่ยมดำ 4 มุมเลอะ ขาด หรือถูกเย็บกระดาษทับ</li>
          <li>นักเรียนฝนด้วยดินสอ 2B ให้เข้มเต็มวง ลบให้สะอาดเมื่อเปลี่ยนคำตอบ</li>
          <li>ถ่ายบนพื้นสีเข้มเรียบ แสงสว่างสม่ำเสมอ ไม่มีเงาบัง และเห็นครบทั้ง 4 มุม</li>
          <li>ถ้าสแกนด้วยเครื่อง ใช้ความละเอียด 150–300 dpi ไฟล์ JPG/PNG/PDF ได้</li>
        </ul>
      </div>
    </div>
    <aside class="card preview"><h2 style="margin-bottom:10px">ตัวอย่างก่อนพิมพ์</h2><div class="sheet-box" id="pv"></div></aside></div>`;
  const pv = () => { const p2 = renderWrittenPage(ex); $('#pv').innerHTML = renderSheet(ex) + (p2 ? '<div class="hint" style="margin:12px 0 6px;text-align:center">หน้า 2 — ส่วนข้อเขียน</div>' + p2 : ''); }; pv(); document.fonts.ready.then(pv);
  $('#pr').onclick = () => {
    const n = Math.max(1, Math.min(200, +$('#cp').value || 1)), p1 = renderSheet(ex), p2 = $('#p2') && $('#p2').checked ? renderWrittenPage(ex) : '';
    printSvgs(Array.from({ length: n }, () => [p1, p2].filter(Boolean)).flat());
  };
  $$('[data-key]').forEach((b) => (b.onclick = () => {
    const s = +b.dataset.key, k = ex.keys[s] || [];
    if (!Array.from({ length: ex.n }, (_, q) => k[q]).some(Boolean)) return toast('ยังไม่ได้ใส่เฉลยชุดนี้', 'bad');
    printSvgs([renderSheet(ex, { fill: { answers: Array.from({ length: ex.n }, (_, q) => (k[q] === '*' ? '' : k[q] || '')), sid: '0'.repeat(ex.idDigits), set: s }, footer: 'ใบเฉลย — ' + ex.title })]);
  }));
}
async function printSvgs(list) {
  await document.fonts.ready;
  $('#print-root').innerHTML = list.join('');
  setTimeout(() => { window.print(); }, 150);
}
window.addEventListener('afterprint', () => { $('#print-root').innerHTML = ''; });

/* ── 4) ตรวจ ── */
let cam = null;
function stopCamera() {
  if (!cam) return;
  cam.stop = true; clearTimeout(cam.t);
  cam.stream && cam.stream.getTracks().forEach((t) => t.stop());
  cam = null;
}
const nameOf = (sid) => { const r = S.exam.roster.find((x) => x.id === sid); return r ? r.name : ''; };
const keyOf = (set) => S.exam.keys[set] || S.exam.keys[0] || [];
const hasKey = () => S.exam.keys.some((k) => Array.from({ length: S.exam.n }, (_, q) => k[q]).some(Boolean));

function paneScan() {
  const ex = S.exam;
  syncRosterFromSheet().then((ch) => { if (ch && S.scanMode === 'file' && $('#ql')) drawQueue(); });
  S.scanMode = S.scanMode || 'camera';
  $('#pane').innerHTML = `
    ${hasKey() ? '' : `<div class="card pad" style="margin-bottom:16px;border-color:#f6c88a;background:var(--warn-50)"><b>ยังไม่ได้ใส่เฉลย</b> — ตรวจได้ แต่จะยังไม่มีคะแนน <a href="#/exam/${ex.id}/key">ไปใส่เฉลย</a></div>`}
    <div class="row" style="justify-content:space-between;margin-bottom:14px">
      <div class="seg" id="sm"><button aria-pressed="${S.scanMode === 'camera'}" data-m="camera">${I.cam} กล้อง</button><button aria-pressed="${S.scanMode === 'file'}" data-m="file">${I.up} ไฟล์ภาพ/สแกน</button></div>
      <label class="f" style="flex-direction:row;display:flex;align-items:center;gap:8px">ความไวการอ่าน
        <input type="range" min="0.18" max="0.5" step="0.02" value="${ex.threshold}" id="th" aria-label="เกณฑ์ความเข้มของการฝน" style="width:120px">
        <span class="hint" id="thv">${Math.round((0.5 - ex.threshold) / 0.32 * 100)}%</span></label>
    </div>
    <div id="scanBody"></div>`;
  $('#sm').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; stopCamera(); S.scanMode = b.dataset.m; paneScan(); };
  $('#th').oninput = (e) => { ex.threshold = +e.target.value; $('#thv').textContent = Math.round((0.5 - ex.threshold) / 0.32 * 100) + '%'; save(); };
  S.scanMode === 'camera' ? scanCamera() : scanFiles();
}

function resultSummary(res) {
  const sc = score(S.exam, res.answers, res.set);
  return { ...sc, name: nameOf(res.sid) };
}
// ใส่ผลลงรายการในเครื่องทันที (ก่อนเซิร์ฟเวอร์ตอบ) — แถวใหม่ได้ id ชั่วคราว tmp_
function upsertLocal(row) {
  let i = S.results.findIndex((y) => (row.id && y.id === row.id) || (row.sid && !String(row.sid).includes('?') && y.sid === row.sid));
  const cur = i >= 0 ? S.results[i] : null;
  const merged = { ...(cur || {}), ...row, id: (cur && cur.id) || row.id || 'tmp_' + Math.random().toString(36).slice(2, 9), w: row.w !== undefined ? row.w : cur ? cur.w : [] };
  if (i >= 0) S.results[i] = merged; else S.results.push(merged);
  return merged;
}
// รับผลจริงจากเซิร์ฟเวอร์ แทนที่แถวชั่วคราว
function mergeServer(list) {
  for (const x of list || []) {
    const i = S.results.findIndex((y) => y.id === x.id || (String(y.id).startsWith('tmp_') && y.sid === x.sid));
    if (i >= 0) S.results[i] = x; else S.results.push(x);
  }
  cacheExam();
}
const quietRefresh = () => { if (S.tab === 'results' && !$('.modal-bg') && $('#tb')) paneResults(); };
async function saveResult(res) {
  const sc = score(S.exam, res.answers, res.set);
  const row = { id: res.id, sid: res.sid, name: res.name ?? nameOf(res.sid), set: res.set, ans: res.answers, score: sc.score };
  const r = await call('saveResults', { examId: S.exam.id, rows: [row], ...sheetExtras([row]) });
  noteSheet(r);
  mergeServer(r.results);
  S.editSeq = (S.editSeq || 0) + 1;
  return r.results[0];
}

function scanCamera() {
  const ex = S.exam;
  $('#scanBody').innerHTML = `<div class="scan-wrap">
    <div class="cam" id="cam"><video id="vd" playsinline muted></video><canvas class="ov" id="ov"></canvas><div class="guide"></div><div class="cam-band" id="cband" hidden></div>
      <div class="cam-off" id="coff"><div><p style="margin:0 0 12px">วางกระดาษให้เห็นสี่เหลี่ยมดำครบ 4 มุม ระบบจะตรวจเองอัตโนมัติ</p><button class="btn primary" id="cst">${I.cam} เปิดกล้อง</button></div></div>
      <div class="status" id="cs" hidden><span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span><span id="cst2">กำลังหากระดาษ…</span></div></div>
    <div class="stack">
      <div class="card pad stack">
        <label class="switch"><input type="checkbox" id="snd" ${S.sound !== false ? 'checked' : ''}> เสียงและสั่นเมื่อสแกนเสร็จ</label>
        <label class="switch"><input type="checkbox" id="auto" ${S.autoSave !== false ? 'checked' : ''}> บันทึกอัตโนมัติเมื่ออ่านได้ครบ</label>
        <p class="hint" style="margin:0">เมื่อบันทึกแล้วให้เปลี่ยนกระดาษแผ่นถัดไปได้เลย · ถ้าอ่านเลขประจำตัวไม่ครบหรือฝนหลายข้อ ระบบจะให้ตรวจทานก่อน</p>
      </div>
      <div class="card pad" id="unsaved" hidden style="border-color:#f5c2c2;background:var(--bad-50)"></div>
      <div class="card last-card" id="last"><p class="hint" style="margin:0">ผลการตรวจล่าสุดจะแสดงที่นี่</p></div>
      <div class="card pad"><div class="row" style="justify-content:space-between"><b>ตรวจแล้วในชุดนี้</b><span class="badge pri" id="cnt">${S.results.length} แผ่น</span></div>
        <a href="#/exam/${ex.id}/results" class="btn sm" style="margin-top:10px">ดูผลคะแนน</a></div>
    </div></div>`;
  $('#auto').onchange = (e) => (S.autoSave = e.target.checked);
  $('#snd').onchange = (e) => (S.sound = e.target.checked);
  $('#cst').onclick = startCamera;
}
// วางชั้นวาดให้ตรงกับพื้นที่ที่ภาพวิดีโอแสดงจริง (วิดีโอแสดงแบบรักษาสัดส่วน มีขอบดำ)
function fitOverlay(v, ov) {
  const box = v.parentElement, cw = box.clientWidth, ch = box.clientHeight, vr = v.videoWidth / v.videoHeight;
  if (!cw || !ch || !vr) return;
  let w = cw, h = cw / vr;
  if (h > ch) { h = ch; w = ch * vr; }
  ov.style.inset = 'auto';
  Object.assign(ov.style, { left: (cw - w) / 2 + 'px', top: (ch - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
}
/* ───── เสียงแจ้งผลสแกน ───── */
let audioCtx = null;
function unlockAudio() { try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch {} }
function beep(kind) {
  if (S.sound === false) return;
  try { navigator.vibrate && navigator.vibrate(kind === 'ok' ? 60 : [60, 80, 60]); } catch {}
  if (!audioCtx) return;
  const tones = kind === 'ok' ? [[880, 0, 0.09], [1320, 0.1, 0.12]] : [[440, 0, 0.12], [330, 0.16, 0.16]];
  for (const [f, t, d] of tones) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + t;
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(audioCtx.destination); o.start(t0); o.stop(t0 + d + 0.02);
  }
}
// ค้างภาพที่อ่านแล้ว พร้อมวง ✓/✗ ทับบนกล้อง
function freezeMarks(v, res) {
  const ov = $('#ov'); if (!ov) return;
  const ctx = ov.getContext('2d');
  ctx.drawImage(v, 0, 0, ov.width, ov.height);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, 0, ov.width, ov.height);
  drawMarks(ctx, res.H.map((x, i) => (i < 6 ? x * (ov.width / res.w) : x)), res, S.exam, hasKey() ? keyOf(res.set) : null);
}
function camBanner(res, state) {
  const b = $('#cband'); if (!b) return;
  const sm = resultSummary(res), sc = hasKey() ? `${sm.score}<small>/${sm.total}</small>` : '—';
  const icon = state === 'saved' ? '✓' : state === 'review' ? '!' : '•';
  b.className = 'cam-band ' + (state === 'saved' ? 'ok' : state === 'review' ? 'warn' : ''); b.dataset.sid = String(res.sid);
  const stl = studentLine(res.sid);
  b.innerHTML = `<span class="ic">${icon}</span><span class="sc">${sc}</span><span class="who"><b>${esc(res.sid || 'ไม่มีเลขประจำตัว')}</b>${stl.text ? ' · ' + (stl.ok ? esc(stl.text) : `<span class="nf">${esc(stl.text)}</span>`) : ''}<br><small>${state === 'saved' ? 'บันทึกแล้ว' : state === 'review' ? 'ต้องตรวจทาน' : 'อ่านแล้ว · กำลังบันทึก'} · ถูก ${sm.right} ข้อ${res.flags && res.flags.multi ? ' · ฝนซ้ำ ' + res.flags.multi : ''}</small></span>`;
  b.hidden = false;
  clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true; }, 4000);
}
async function startCamera() {
  unlockAudio();
  stopCamera();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('เบราว์เซอร์นี้เปิดกล้องไม่ได้ ลองใช้โหมดไฟล์ภาพ', 'bad');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }); }
  catch (e) { return toast(e.name === 'NotAllowedError' ? 'ไม่ได้รับอนุญาตให้ใช้กล้อง — อนุญาตที่การตั้งค่าเบราว์เซอร์' : 'เปิดกล้องไม่ได้: ' + e.message, 'bad'); }
  const v = $('#vd'); if (!v) { stream.getTracks().forEach((t) => t.stop()); return; }
  v.srcObject = stream; await v.play().catch(() => {});
  $('#coff').hidden = true; $('#cs').hidden = false;
  cam = { stream, stable: 0, last: null, pause: 0, lastSid: '', lastAt: 0 };
  const me = cam;
  const tick = async () => {
    if (me.stop) return;
    if (document.hidden || !v.videoWidth || Date.now() < me.pause) { me.t = setTimeout(tick, 300); return; }
    const G = grayOf(v, 720), loc = locate(G), st = $('#cs'), tx = $('#cst2'), ov = $('#ov');
    if (!st) return stopCamera();
    fitOverlay(v, ov);
    ov.width = G.w; ov.height = G.h; const ctx = ov.getContext('2d'); ctx.clearRect(0, 0, G.w, G.h);
    if (loc) {
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3; ctx.beginPath(); loc.corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
      const c = loc.corners.flat(), moved = me.last ? Math.max(...c.map((x, i) => Math.abs(x - me.last[i]))) : 1e9;
      me.stable = moved < G.w * 0.015 ? me.stable + 1 : 1; me.last = c;
      st.className = 'status good'; tx.textContent = me.stable >= 2 ? 'กำลังอ่านคำตอบ…' : 'เจอกระดาษแล้ว ถือนิ่งๆ';
      if (me.stable >= 2) {
        me.stable = 0;
        const res = analyze(v, S.exam);
        if (res.ok) {
          const dup = res.sid === me.lastSid && Date.now() - me.lastAt < 8000;
          if (!dup) { me.lastSid = res.sid; me.lastAt = Date.now(); freezeMarks(v, res); tx.textContent = 'อ่านแล้ว'; await onCamResult(res, v); me.pause = Date.now() + 2000; tx.textContent = 'เปลี่ยนแผ่นถัดไปได้เลย'; }
          else { tx.textContent = 'ตรวจแผ่นนี้แล้ว — เปลี่ยนแผ่นถัดไป'; me.pause = Date.now() + 1200; }
        }
      }
    } else { me.stable = 0; me.last = null; st.className = 'status'; tx.textContent = 'กำลังหากระดาษ… ให้เห็นสี่เหลี่ยมดำครบ 4 มุม'; }
    me.t = setTimeout(tick, 220);
  };
  tick();
}
function snapshot(src) {
  const c = document.createElement('canvas'), sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
  const k = Math.min(1, 2200 / Math.max(sw, sh)); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
}
async function onCamResult(res, v) {
  const shot = snapshot(v);
  const needReview = res.flags.sid || res.setFlag || (S.exam.idDigits && !res.sid) || (res.unsure && res.unsure.length > 0);
  beep(needReview || res.flags.multi ? 'warn' : 'ok');
  camBanner(res, needReview ? 'review' : 'read');
  if (S.autoSave !== false && !needReview) {
    queueSave(res, shot); // ไม่ต้องรอเซิร์ฟเวอร์ สแกนแผ่นถัดไปได้เลย
  } else {
    if (cam) cam.pause = Date.now() + 1e9;
    const saved = await review(res, shot);
    if (cam) cam.pause = Date.now() + 1200;
    if (saved) showLast(saved, shot, true);
  }
  const c = $('#cnt'); if (c) c.textContent = S.results.length + ' แผ่น';
}
/* ───── คิวบันทึกผลสแกน (ทำงานเบื้องหลัง ลองซ้ำเองเมื่อเน็ตสะดุด) ───── */
let saveChain = Promise.resolve(), pendingSaves = 0;
S.unsaved = [];
function updPending() {
  const c = $('#cnt'); if (c) c.textContent = S.results.length + ' แผ่น' + (pendingSaves ? ` · กำลังบันทึก ${pendingSaves}` : '');
  const w = $('#unsaved');
  if (w) { w.hidden = !S.unsaved.length; w.innerHTML = S.unsaved.length ? `<b>บันทึกไม่สำเร็จ ${S.unsaved.length} แผ่น</b> (เน็ตขัดข้อง) <button class="btn sm" id="retryAll">ลองบันทึกอีกครั้ง</button>` : ''; const b = $('#retryAll'); if (b) b.onclick = () => { const list = S.unsaved.splice(0); list.forEach((x) => queueSave(x.res, x.shot)); updPending(); }; }
}
function queueSave(res, shot) {
  pendingSaves++; updPending();
  saveChain = saveChain.then(async () => {
    try { await saveResult(res); showLast(res, shot, true); if ($('#cband') && $('#cband').dataset.sid === String(res.sid)) camBanner(res, 'saved'); quietRefresh(); }
    catch (e) { if (e.auth) handle(e); S.unsaved.push({ res, shot }); showLast(res, shot, false); toast(`บันทึก ${res.sid || ''} ไม่สำเร็จ: ${e.message}`, 'bad'); }
    finally { pendingSaves--; updPending(); }
  });
}
window.addEventListener('beforeunload', (e) => { if (pendingSaves || (S.unsaved && S.unsaved.length)) { e.preventDefault(); e.returnValue = ''; } });
function showLast(res, shot, saved) {
  const el = $('#last'); if (!el) return;
  const sm = resultSummary(res);
  el.innerHTML = `<div class="row" style="justify-content:space-between"><b>ผลล่าสุด</b>${saved ? '<span class="badge ok">บันทึกแล้ว</span>' : '<span class="badge warn">ยังไม่บันทึก</span>'}</div>
    <div class="row" style="align-items:end;gap:14px"><div class="score-big">${hasKey() ? sm.score : '–'}<span style="font-size:16px;color:var(--soft)"> / ${sm.total}</span></div>
      <div><div><b>${esc(res.sid || 'ไม่มีเลขประจำตัว')}</b> ${esc(sm.name)}</div><div class="hint">ถูก ${sm.right} ข้อ · ว่าง ${res.flags ? res.flags.blank : 0} · ฝนซ้ำ ${res.flags ? res.flags.multi : 0}</div></div></div>
    <button class="btn sm" id="lrv">ตรวจทาน/แก้ไข</button>`;
  $('#lrv').onclick = async () => { if (cam) cam.pause = Date.now() + 1e9; const s = await review(res, shot); if (cam) cam.pause = Date.now() + 1000; if (s) showLast(s, shot, true); };
}

// หน้าตรวจทานผลการอ่าน → คืนผลที่บันทึกแล้ว หรือ null
function review(res, img) {
  const ex = S.exam, L = labelsOf(ex), nS = setCount(ex);
  const cur = { ...res, answers: res.answers, sid: res.sid, set: res.set, setFlag: res.setFlag || '', name: res.name ?? nameOf(res.sid) };
  const unsure = new Set(res.unsure || []);
  const existing = S.results.find((r) => r.sid === cur.sid && r.id !== cur.id && cur.sid && !cur.sid.includes('?'));
  return modal(`<div class="row" style="justify-content:space-between;margin-bottom:12px"><h2>ตรวจทานผลการอ่าน</h2><button class="btn ghost icon" data-close="" aria-label="ปิด">${I.x}</button></div>
    <div class="review">
      <div>${img ? '<canvas id="rvc"></canvas>' : '<div class="card pad hint">ไม่มีภาพ (แก้ไขจากข้อมูลที่บันทึกไว้)</div>'}
        <div class="legend"><span><i style="border-color:${MARK_COLORS.ok}"></i>ถูก</span><span><i style="border-color:${MARK_COLORS.bad}"></i>ผิด</span><span><i style="border-color:${MARK_COLORS.key}"></i>เฉลย</span><span><i style="border-color:${MARK_COLORS.warn}"></i>ไม่ได้ตอบ / อ่านไม่ชัด</span></div>
        ${img ? '<p class="hint tap-hint">แตะวงบนภาพเพื่อเลือกคำตอบ เติมเลขประจำตัว หรือเลือกชุดได้ทันที</p>' : ''}</div>
      <div class="stack" style="gap:12px">
        <div class="grid2">
          <label class="f">เลขประจำตัว<input class="in" id="rsid" value="${esc(cur.sid)}" maxlength="20" inputmode="numeric"></label>
          ${nS > 1 ? `<label class="f">ชุดข้อสอบ<select class="in" id="rset">${Array.from({ length: nS }, (_, i) => `<option value="${i}" ${cur.set === i ? 'selected' : ''}>ชุด ${L[i]}</option>`).join('')}</select></label>` : '<span></span>'}
        </div>
        <div id="rstu" class="stu-line"></div>
        <label class="f">ชื่อ-สกุล<input class="in" id="rname" value="${esc(cur.name)}" maxlength="80" placeholder="จับคู่จากรายชื่ออัตโนมัติ"></label>
        <div id="rwarn"></div>
        <div class="row" style="justify-content:space-between"><b>คำตอบ</b><span id="rsc" class="badge pri"></span></div>
        <div class="ans-grid" id="rag"></div>
      </div></div>
    <div class="modal-foot"><button class="btn" data-close="">ยกเลิก</button><button class="btn primary" id="rok">บันทึกผล</button></div>`,
  { wide: true, onOpen: (m, close) => {
    const canvas = $('#rvc', m);
    const redraw = () => { if (canvas) drawOverlay(canvas, img, { ...res, answers: cur.answers, sid: cur.sid, set: cur.set, setFlag: cur.setFlag, unsure: [...unsure] }, ex, hasKey() ? keyOf(cur.set) : null); };
    // แตะวงบนภาพ → แก้คำตอบ / เลขประจำตัว / ชุด
    if (canvas) canvas.onclick = (e) => {
      const rc = canvas.getBoundingClientRect(), px = (e.clientX - rc.left) * (canvas.width / rc.width), py = (e.clientY - rc.top) * (canvas.height / rc.height);
      const H = canvas._H, geo = geometry(ex); if (!H) return;
      let best = null;
      const near = (c, hit) => { const [u, v] = apply(H, c.x, c.y), d = Math.hypot(u - px, v - py); if (!best || d < best.d) best = { d, ...hit }; };
      geo.q.forEach((row, q) => row.forEach((c, i) => near(c, { t: 'q', q, i })));
      geo.id.forEach((col, dg) => col.forEach((c, i) => near(c, { t: 'id', dg, i })));
      geo.set.forEach((c, i) => near(c, { t: 'set', i }));
      if (!best || best.d > geo.rq * Math.hypot(H[0], H[3]) * 1.7) return;
      if (best.t === 'q') {
        const arr = [...cur.answers.padEnd(ex.n, '-')], c = String(best.i);
        arr[best.q] = arr[best.q] === c ? '-' : c; cur.answers = arr.join(''); unsure.delete(best.q);
      } else if (best.t === 'id') {
        const arr = [...String(cur.sid || '').padEnd(ex.idDigits, '?')].slice(0, ex.idDigits); arr[best.dg] = String(best.i);
        cur.sid = arr.join(''); $('#rsid', m).value = cur.sid; const n = nameOf(cur.sid); if (n) $('#rname', m).value = cur.name = n;
      } else { cur.set = best.i; cur.setFlag = ''; if ($('#rset', m)) $('#rset', m).value = String(best.i); }
      paint();
    };
    const paint = () => {
      const k = keyOf(cur.set);
      $('#rag', m).innerHTML = Array.from({ length: ex.n }, (_, q) => {
        const a = cur.answers[q] || '-', kk = k[q] || '';
        return `<div class="key-row ${a === '-' || a === '*' ? 'warnrow' : ''}" data-q="${q}"><span class="q">${q + 1}</span>${L.slice(0, ex.choices).map((l, c) => {
          const on = a === String(c), cls = !on || !kk ? '' : kk === '*' || kk.includes(String(c)) ? 'ok' : 'bad';
          return `<button class="chip ${cls} ${a === '*' ? 'multi' : ''}" data-c="${c}" aria-pressed="${on}" aria-label="ข้อ ${q + 1} ${l}">${l}</button>`;
        }).join('')}${a === '*' ? '<span class="badge warn">ซ้ำ</span>' : a === '-' ? (unsure.has(q) ? '<span class="badge warn">ไม่ชัด</span>' : '<span class="hint">ว่าง</span>') : ''}</div>`;
      }).join('');
      const stl = studentLine(cur.sid), stEl = $('#rstu', m);
      if (stEl) { stEl.className = 'stu-line ' + (stl.ok ? 'ok' : 'warn'); stEl.textContent = stl.text ? (stl.ok ? '👤 ' : '⚠️ ') + stl.text : ''; stEl.hidden = !stl.text; }
      const sc = score(ex, cur.answers, cur.set);
      $('#rsc', m).textContent = hasKey() ? `${sc.score} / ${sc.total} คะแนน (ถูก ${sc.right} ข้อ)` : 'ยังไม่มีเฉลย';
      const w = [];
      if (ex.idDigits && (!cur.sid || cur.sid.includes('?') || cur.sid.length !== ex.idDigits)) w.push('เลขประจำตัวอ่านได้ไม่ครบ (วงสีเหลือง) — แตะเลขบนภาพ หรือพิมพ์ในช่องด้านบน');
      if (cur.setFlag) w.push('อ่านชุดข้อสอบไม่ได้ — แตะวงชุดบนภาพ หรือเลือกในช่องด้านบน');
      const unclear = [...unsure].filter((q) => (cur.answers[q] || '-') === '-').map((q) => q + 1);
      if (unclear.length) w.push(`ฝนจาง/อ่านไม่ชัด ข้อ ${unclear.slice(0, 12).join(', ')}${unclear.length > 12 ? '…' : ''} — แตะวงบนภาพเพื่อเลือกคำตอบ`);
      const multi = [...cur.answers].filter((c) => c === '*').length; if (multi) w.push(`ฝนหลายตัวเลือก ${multi} ข้อ (นับเป็นผิด) — แตะเลือกคำตอบที่ถูกได้`);
      const dupe = S.results.find((r) => r.sid === cur.sid && r.id !== cur.id && cur.sid && !cur.sid.includes('?'));
      if (dupe) w.push(`เลขนี้ตรวจไปแล้ว (${dupe.score} คะแนน) — บันทึกแล้วจะแทนที่ผลเดิม`);
      $('#rwarn', m).innerHTML = w.map((x) => `<div class="badge warn" style="display:flex;border-radius:10px;padding:6px 10px;margin-bottom:4px">${esc(x)}</div>`).join('');
      redraw();
    };
    paint();
    // เลขนี้ยังไม่อยู่ในรายชื่อ → ลองดึงจาก Google Sheet อีกครั้ง (ครูอาจเพิ่งเพิ่มนักเรียน)
    if (ex.sheet && cur.sid && !String(cur.sid).includes('?') && !studentOf(cur.sid)) syncRosterFromSheet(true).then((ch) => { if (ch && document.body.contains(m)) { const n = nameOf(cur.sid); if (n && !$('#rname', m).value) $('#rname', m).value = cur.name = n; paint(); } });
    $('#rag', m).onclick = (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      const q = +b.closest('.key-row').dataset.q, c = b.dataset.c, arr = [...cur.answers.padEnd(ex.n, '-')];
      arr[q] = arr[q] === c ? '-' : c; cur.answers = arr.join(''); unsure.delete(q); paint();
    };
    $('#rsid', m).oninput = (e) => { cur.sid = e.target.value.trim(); const n = nameOf(cur.sid); if (n) $('#rname', m).value = cur.name = n; paint(); };
    $('#rname', m).oninput = (e) => (cur.name = e.target.value);
    if ($('#rset', m)) $('#rset', m).onchange = (e) => { cur.set = +e.target.value; cur.setFlag = ''; paint(); };
    $('#rok', m).onclick = () => {
      if (!existing && !cur.id) { const d = S.results.find((r) => r.sid === cur.sid && cur.sid); if (d) cur.id = d.id; }
      const local = upsertLocal({ id: cur.id, sid: cur.sid, name: cur.name ?? nameOf(cur.sid), set: cur.set, ans: cur.answers, score: score(ex, cur.answers, cur.set).score });
      if (!String(local.id).startsWith('tmp_')) cur.id = local.id;
      queueSave({ ...cur }, img); // บันทึกเบื้องหลัง (ลองซ้ำเองเมื่อเน็ตสะดุด)
      close({ ...cur, id: local.id, answers: cur.answers, flags: res.flags });
    };
  } }).then((v) => v || null);
}

function scanFiles() {
  S.queue = S.queue || [];
  $('#scanBody').innerHTML = `<div class="scan-wrap">
    <div class="stack">
      <label class="drop" id="drop" tabindex="0"><input type="file" id="ff" accept="image/*,application/pdf" multiple hidden>
        <div style="color:var(--primary)">${I.up.replace('<svg', '<svg width="40" height="40"')}</div>
        <h3 style="margin:8px 0 4px">ลากไฟล์มาวาง หรือแตะเพื่อเลือก</h3>
        <p class="hint" style="margin:0">ภาพถ่าย JPG/PNG หรือไฟล์สแกน PDF (หลายหน้า) เลือกได้หลายไฟล์พร้อมกัน</p></label>
      <div class="row"><button class="btn primary" id="saveAll" disabled>บันทึกทั้งหมด</button><button class="btn ghost" id="clrQ">ล้างรายการ</button><span class="hint" id="qinfo"></span></div>
    </div>
    <div class="card pad"><h2 style="margin-bottom:10px">รายการที่อ่านแล้ว</h2><div class="queue" id="ql"></div></div></div>`;
  const ff = $('#ff'), drop = $('#drop');
  ff.onchange = () => { addFiles([...ff.files]); ff.value = ''; };
  drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ff.click(); } };
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));
  $('#clrQ').onclick = () => { S.queue = []; drawQueue(); };
  $('#saveAll').onclick = async (e) => {
    const todo = S.queue.filter((q) => q.res && q.res.ok && !q.saved && !q.needReview);
    if (!todo.length) return;
    await busy(e.currentTarget, async () => {
      try {
        const rows = todo.map((q) => ({ sid: q.res.sid, name: nameOf(q.res.sid), set: q.res.set, ans: q.res.answers, score: score(S.exam, q.res.answers, q.res.set).score }));
        const r = await call('saveResults', { examId: S.exam.id, rows, ...sheetExtras(rows) }); noteSheet(r);
        for (const x of r.results) { const i = S.results.findIndex((y) => y.id === x.id); if (i >= 0) S.results[i] = x; else S.results.push(x); }
        todo.forEach((q) => (q.saved = true)); toast(`บันทึก ${todo.length} แผ่นแล้ว`, 'ok');
      } catch (x) { handle(x); }
    });
    drawQueue();
  };
  drawQueue();
}
async function addFiles(files) {
  for (const f of files) {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      try {
        const pages = await pdfPages(f);
        pages.forEach((c, i) => S.queue.push({ name: `${f.name} หน้า ${i + 1}`, img: c, thumb: c.toDataURL('image/jpeg', 0.5) }));
      } catch (e) { toast('เปิด PDF ไม่ได้: ' + e.message, 'bad'); }
    } else if (f.type.startsWith('image/')) {
      const img = await loadImg(f).catch(() => null);
      if (!img) { toast(`อ่านไฟล์ ${f.name} ไม่ได้`, 'bad'); continue; }
      S.queue.push({ name: f.name, img, thumb: img.src });
    }
  }
  drawQueue();
  for (const q of S.queue) {
    if (q.res) continue;
    await new Promise((r) => setTimeout(r, 20));
    try { q.res = analyze(q.img, S.exam); } catch (e) { q.res = { ok: false, error: e.message }; }
    if (q.res.ok) q.needReview = q.res.flags.sid || !!q.res.setFlag || (q.res.unsure && q.res.unsure.length > 0);
    drawQueue();
  }
}
function loadImg(f) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(f); }); }
let pdfjs = null;
async function pdfPages(file) {
  if (!pdfjs) {
    pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs';
  }
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
  for (let i = 1; i <= Math.min(doc.numPages, 200); i++) {
    const page = await doc.getPage(i), vp = page.getViewport({ scale: 1 });
    const scale = 2000 / Math.max(vp.width, vp.height), v2 = page.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = v2.width; c.height = v2.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: v2 }).promise; out.push(c);
  }
  return out;
}
function drawQueue() {
  const ql = $('#ql'); if (!ql) return;
  const Q = S.queue;
  ql.innerHTML = Q.length ? Q.map((q, i) => {
    let s = '<span class="badge"><span class="spinner" style="width:12px;height:12px"></span> กำลังอ่าน</span>', sub = '';
    if (q.res && !q.res.ok) { s = '<span class="badge bad">อ่านไม่ได้</span>'; sub = q.res.error; }
    else if (q.res) {
      const sm = resultSummary(q.res);
      s = q.saved ? '<span class="badge ok">บันทึกแล้ว</span>' : q.needReview ? '<span class="badge warn">ต้องตรวจทาน</span>' : '<span class="badge pri">พร้อมบันทึก</span>';
      sub = `${q.res.sid || '—'} ${sm.name ? '· ' + sm.name : ''} · ${hasKey() ? sm.score + '/' + sm.total + ' คะแนน' : 'ยังไม่มีเฉลย'}${q.res.flags.multi ? ' · ฝนซ้ำ ' + q.res.flags.multi : ''}`;
    }
    return `<button class="qitem" data-i="${i}"><img src="${q.thumb}" alt=""><div style="min-width:0"><div class="t" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(q.name)}</div><div class="s">${esc(sub)}</div></div>${s}</button>`;
  }).join('') : '<p class="hint" style="margin:0">ยังไม่มีไฟล์</p>';
  const ready = Q.filter((q) => q.res && q.res.ok && !q.saved && !q.needReview).length;
  $('#saveAll').disabled = !ready; $('#saveAll').textContent = ready ? `บันทึกทั้งหมด (${ready})` : 'บันทึกทั้งหมด';
  const rv = Q.filter((q) => q.needReview && !q.saved).length;
  $('#qinfo').textContent = rv ? `มี ${rv} แผ่นที่ต้องตรวจทานก่อน (แตะที่รายการ)` : '';
  ql.onclick = async (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return; const q = Q[+b.dataset.i];
    if (!q.res) return;
    if (!q.res.ok) return modal(`<h2>อ่านไม่ได้</h2><p style="color:var(--muted)">${esc(q.res.error)}</p><canvas id="bad" style="width:100%;border-radius:10px"></canvas><div class="modal-foot"><button class="btn" data-close="">ปิด</button></div>`, { onOpen: (m) => drawOverlay($('#bad', m), q.img, null, S.exam) });
    const saved = await review({ ...q.res, id: q.savedId }, q.img);
    if (saved) { q.res = { ...q.res, answers: saved.answers, sid: saved.sid, set: saved.set, setFlag: '' }; q.saved = true; q.savedId = saved.id; q.needReview = false; drawQueue(); }
  };
}

/* ── 5) คะแนน ── */
function paneResults() {
  cacheExam();
  const ex = S.exam, L = labelsOf(ex);
  S.sort = S.sort || { k: 'sid', d: 1 };
  const WR = ex.written && ex.written.on && ex.written.items.length;
  const hasNo = ex.roster.some((x) => x.no);
  const rowsAll = S.results.map((r) => { const sc = score(ex, r.ans, r.set), wt = WR ? sumW(r.w) : 0; return { ...r, cls: clsOf(r.sid), no: noOf(r.sid), name: r.name || nameOf(r.sid), mc: sc.score, wt, sc: +(sc.score + wt).toFixed(2), right: sc.right, per: sc.per }; });
  const rooms = roomsOf(ex), hasNone = rowsAll.some((r) => !r.cls) && rooms.length > 0;
  if (S.roomFor !== ex.id) { S.room = ''; S.roomFor = ex.id; }
  if (S.room && S.room !== '__none' && !rooms.includes(S.room)) S.room = '';
  const inRoom = (c) => !S.room || (S.room === '__none' ? !c : c === S.room);
  const rows = rowsAll.filter((r) => inRoom(r.cls)), rosterIn = ex.roster.filter((x) => inRoom(x.cls || ''));
  const showCls = rooms.length > 1 && !S.room;
  const total = +(totalPoints(ex) + (WR ? writtenTotal(ex) : 0)).toFixed(2), n = rows.length;
  const scores = rows.map((r) => r.sc), mean = n ? scores.reduce((a, b) => a + b, 0) / n : 0;
  const sd = n > 1 ? Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const f1 = (v) => (Math.round(v * 100) / 100).toLocaleString('th-TH');
  const bins = 10, hist = Array(bins).fill(0);
  scores.forEach((s) => hist[Math.min(bins - 1, Math.floor((s / (total || 1)) * bins))]++);
  const hmax = Math.max(1, ...hist);
  const notYet = rosterIn.filter((s) => !rows.some((r) => r.sid === s.id));
  $('#pane').innerHTML = `
    ${rooms.length ? `<div class="room-bar" role="group" aria-label="เลือกห้อง"><span class="hint">ห้อง:</span>
      <button class="chip-btn" data-room="" aria-pressed="${!S.room}">ทั้งหมด <b>${rowsAll.length}</b></button>
      ${rooms.map((c) => `<button class="chip-btn" data-room="${esc(c)}" aria-pressed="${S.room === c}">${esc(c)} <b>${rowsAll.filter((r) => r.cls === c).length}/${ex.roster.filter((x) => x.cls === c).length}</b></button>`).join('')}
      ${hasNone ? `<button class="chip-btn" data-room="__none" aria-pressed="${S.room === '__none'}">ไม่อยู่ในรายชื่อ <b>${rowsAll.filter((r) => !r.cls).length}</b></button>` : ''}</div>` : ''}
    <div class="stats">
      <div class="card stat"><b>${n}</b><span>ตรวจแล้ว${rosterIn.length ? ` / ${rosterIn.length} คน` : ' (แผ่น)'}${S.room && S.room !== '__none' ? ' · ' + esc(S.room) : ''}</span></div>
      <div class="card stat"><b>${f1(mean)}</b><span>คะแนนเฉลี่ย (เต็ม ${total})</span></div>
      <div class="card stat"><b>${n ? f1(Math.max(...scores)) : '–'}</b><span>สูงสุด</span></div>
      <div class="card stat"><b>${n ? f1(Math.min(...scores)) : '–'}</b><span>ต่ำสุด</span></div>
      <div class="card stat"><b>${f1(sd)}</b><span>ส่วนเบี่ยงเบนมาตรฐาน</span></div>
    </div>
    ${!hasKey() ? `<div class="card pad" style="margin-bottom:16px;border-color:#f6c88a;background:var(--warn-50)">ยังไม่มีเฉลย คะแนนจึงเป็น 0 — <a href="#/exam/${ex.id}/key">ใส่เฉลย</a> แล้วคะแนนจะคำนวณใหม่ทันที</div>` : ''}
    <div class="split res-split">
      <div class="card pad">
        <div class="section-title"><h2>ผลคะแนนรายคน</h2>
          <div class="row"><input class="in" id="rq" type="search" placeholder="ค้นหาเลข/ชื่อ" style="max-width:180px;min-height:36px" aria-label="ค้นหา">
          ${WR ? `<button class="btn sm primary" id="wsc">${I.edit} กรอกคะแนนข้อเขียน</button>` : ''}<button class="btn sm" id="csv" ${n ? '' : 'disabled'}>${I.dl} ส่งออก Excel (CSV)</button></div></div>
        <div class="table-wrap"><table class="t"><thead><tr>
          ${[...(showCls ? [['cls', 'ห้อง']] : []), ...(hasNo ? [['no', 'เลขที่']] : []), ['sid', 'เลขประจำตัว'], ['name', 'ชื่อ-สกุล'], ...(setCount(ex) > 1 ? [['set', 'ชุด']] : []), ...(WR ? [['mc', 'ปรนัย'], ['wt', 'ข้อเขียน'], ['sc', 'รวม']] : [['sc', 'คะแนน']]), ['pct', '%']].map(([k, l]) => `<th${['sc', 'pct', 'mc', 'wt'].includes(k) ? ' class="num"' : ''}><button data-sort="${k}">${l}${S.sort.k === k ? (S.sort.d > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}
          <th><span class="sr">จัดการ</span></th></tr></thead><tbody id="tb"></tbody></table></div>
      </div>
      <div class="stack">
        <div class="card pad"><h2>การกระจายคะแนน</h2><div class="hist" role="img" aria-label="ฮิสโตแกรมคะแนน">${hist.map((c) => `<div style="height:${(c / hmax) * 100}%"><span>${c || ''}</span></div>`).join('')}</div>
          <div class="hist-x">${hist.map((_, i) => `<span>${Math.round((i * total) / bins)}</span>`).join('')}</div></div>
        ${sheetCard()}
        <div class="card pad"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h2>รายชื่อนักเรียน</h2><button class="btn sm" id="ros">${ex.roster.length ? 'แก้ไข' : 'นำเข้า'}รายชื่อ</button></div>
          <p class="hint" style="margin:0">${ex.roster.length ? `${ex.roster.length} คน · ยังไม่ได้ตรวจ ${notYet.length} คน` : 'วางรายชื่อจาก Excel เพื่อจับคู่ชื่อจากเลขประจำตัวอัตโนมัติ'}</p>
          ${notYet.length ? `<details style="margin-top:8px"><summary style="cursor:pointer;color:var(--primary)">ดูคนที่ยังไม่ได้ตรวจ</summary><ul style="margin:6px 0 0;padding-left:20px;color:var(--muted);max-height:200px;overflow:auto">${notYet.map((s) => `<li>${esc(s.id)} ${esc(s.name)}</li>`).join('')}</ul></details>` : ''}
        </div>
      </div>
    </div>
    <div class="card pad" style="margin-top:18px"><div class="section-title"><div><h2>วิเคราะห์รายข้อ</h2><p class="hint" style="margin:2px 0 0">p = สัดส่วนคนตอบถูก (ยาก &lt; 0.2 · ง่าย &gt; 0.8) · r = อำนาจจำแนก (กลุ่มสูง−ต่ำ 27%)</p></div></div>
      <div class="table-wrap" style="max-height:520px"><table class="t"><thead><tr><th>ข้อ</th><th>เฉลย</th><th>ตอบถูก (p)</th><th class="num">r</th>${L.slice(0, ex.choices).map((l) => `<th class="num">${l}</th>`).join('')}<th class="num">ว่าง</th><th class="num">ซ้ำ</th><th>สรุป</th></tr></thead><tbody id="ia"></tbody></table></div></div>`;

  const draw = () => {
    const q = ($('#rq').value || '').toLowerCase();
    const list = rows.filter((r) => !q || (r.sid + ' ' + r.name).toLowerCase().includes(q)).map((r) => ({ ...r, pct: total ? r.sc / total : 0 }));
    const { k, d } = S.sort;
    list.sort((a, b) => (typeof a[k] === 'number' ? a[k] - b[k] : String(a[k] || '').localeCompare(String(b[k] || ''), 'th', { numeric: true })) * d);
    $('#tb').innerHTML = list.length ? list.map((r) => `<tr>${showCls ? `<td>${esc(r.cls || '—')}</td>` : ''}${hasNo ? `<td>${esc(r.no)}</td>` : ''}<td><b>${esc(r.sid || '—')}</b></td><td>${esc(r.name || '')}</td>${setCount(ex) > 1 ? `<td>${L[r.set] || ''}</td>` : ''}
      ${WR ? `<td class="num">${f1(r.mc)}</td><td class="num">${Array.isArray(r.w) && r.w.some((v) => v !== '' && v != null) ? f1(r.wt) : '<span class="hint">–</span>'}</td>` : ''}<td class="num"><b>${f1(r.sc)}</b></td><td class="num"><div class="bar-cell"><div class="bar"><i style="width:${r.pct * 100}%;background:${r.pct >= 0.5 ? 'var(--ok)' : 'var(--bad)'}"></i></div>${Math.round(r.pct * 100)}</div></td>
      <td style="text-align:right"><button class="btn ghost sm icon" data-ed="${esc(r.id)}" aria-label="แก้ไข ${esc(r.sid)}">${I.edit}</button><button class="btn ghost sm icon danger" data-rm="${esc(r.id)}" aria-label="ลบ ${esc(r.sid)}">${I.trash}</button></td></tr>`).join('')
      : `<tr><td colspan="10" class="hint" style="text-align:center;padding:28px">${n ? 'ไม่พบรายการที่ค้นหา' : `ยังไม่มีผลคะแนน — <a href="#/exam/${ex.id}/scan">เริ่มตรวจ</a>`}</td></tr>`;
  };
  draw();
  $('#rq').oninput = draw;
  $$('.room-bar [data-room]').forEach((b) => (b.onclick = () => { S.room = b.dataset.room; if (S.room) S.sort = { k: hasNo ? 'no' : 'sid', d: 1 }; paneResults(); }));
  $$('[data-sort]').forEach((b) => (b.onclick = () => { const k = b.dataset.sort; S.sort = { k, d: S.sort.k === k ? -S.sort.d : ['sc', 'pct', 'mc', 'wt'].includes(k) ? -1 : 1 }; paneResults(); }));
  $('#tb').onclick = async (e) => {
    const ed = e.target.closest('[data-ed]'), rm = e.target.closest('[data-rm]');
    if (rm) {
      const r = S.results.find((x) => x.id === rm.dataset.rm);
      if (!(await confirmBox('ลบผลคะแนน?', `ผลของ ${esc(r.sid || '')} ${esc(r.name || '')} จะถูกลบถาวร`, 'ลบ'))) return;
      S.results = S.results.filter((x) => x !== r); cacheExam(); paneResults(); toast('ลบแล้ว');
      if (String(r.id).startsWith('tmp_')) return;
      call('deleteResults', { examId: ex.id, ids: [r.id] }).catch((x) => { S.results.push(r); cacheExam(); quietRefresh(); handle(x); toast('ลบไม่สำเร็จ — คืนรายการแล้ว', 'bad'); });
    } else if (ed) {
      const r = S.results.find((x) => x.id === ed.dataset.ed);
      const s = await review({ ok: true, id: r.id, answers: String(r.ans).padEnd(ex.n, '-'), sid: r.sid, set: r.set, name: r.name, setFlag: '', flags: {} }, null);
      if (s) paneResults();
    }
  };
  $('#csv').onclick = () => {
    const wItems = WR ? ex.written.items : [];
    const head = ['ห้อง', 'เลขที่', 'เลขประจำตัว', 'ชื่อ-สกุล', ...(setCount(ex) > 1 ? ['ชุด'] : []), ...(WR ? ['ปรนัย', ...wItems.map((it) => `ข้อเขียน ${it.l} (${it.max})`), 'ข้อเขียนรวม'] : []), WR ? 'รวม' : 'คะแนน', 'คะแนนเต็ม', 'ร้อยละ', 'ถูก(ข้อ)', ...Array.from({ length: ex.n }, (_, q) => `ข้อ${q + 1}`)];
    const lines = [head, ...rows.sort((a, b) => String(a.cls).localeCompare(String(b.cls), 'th', { numeric: true }) || (+a.no || 999) - (+b.no || 999) || String(a.sid).localeCompare(String(b.sid), 'th', { numeric: true })).map((r) => [
      r.cls, r.no, r.sid, r.name, ...(setCount(ex) > 1 ? [L[r.set]] : []), ...(WR ? [r.mc, ...wItems.map((_, i) => (Array.isArray(r.w) ? r.w[i] ?? '' : '')), r.wt] : []), r.sc, total, total ? Math.round((r.sc / total) * 10000) / 100 : 0, r.right,
      ...Array.from({ length: ex.n }, (_, q) => { const a = (r.ans || '')[q] || '-'; return a === '-' ? '' : a === '*' ? 'ซ้ำ' : L[+a]; })])];
    const csv = '﻿' + lines.map((l) => l.map((v) => { const s = String(v ?? ''); return /^[0-9]+$/.test(s) && s.startsWith('0') ? `="${s}"` : /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${ex.title}${S.room && S.room !== '__none' ? ' ' + S.room : ''} - คะแนน.csv`.replace(/[\\/:*?"<>|]/g, '_'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#ros').onclick = rosterDialog;
  bindSheetCard();
  if ($('#wsc')) $('#wsc').onclick = writtenDialog;

  // วิเคราะห์รายข้อ
  // วิเคราะห์เฉพาะคนที่ตรวจปรนัยแล้ว (ไม่นับคนที่มีแต่คะแนนข้อเขียน)
  const ia = rows.filter((r) => r.ans), ni = ia.length;
  const sorted = [...ia].sort((a, b) => b.mc - a.mc), g = Math.max(1, Math.round(ni * 0.27));
  const hi = sorted.slice(0, g), lo = sorted.slice(-g);
  $('#ia').innerHTML = ni ? Array.from({ length: ex.n }, (_, q) => {
    const cnt = Array(ex.choices).fill(0); let blank = 0, multi = 0, right = 0;
    ia.forEach((r) => { const a = (r.ans || '')[q] || '-'; if (a === '-') blank++; else if (a === '*') multi++; else cnt[+a]++; if (r.per[q]) right++; });
    const p = right / ni, rr = ni >= 4 ? hi.filter((r) => r.per[q]).length / g - lo.filter((r) => r.per[q]).length / g : null;
    const kk = keyOf(0)[q] || '';
    const tag = !kk ? '<span class="hint">ไม่มีเฉลย</span>' : kk === '*' ? '<span class="badge">ยกเลิกข้อ</span>' : p < 0.2 ? '<span class="badge bad">ยากมาก</span>' : p > 0.8 ? '<span class="badge ok">ง่าย</span>' : rr != null && rr < 0.2 ? '<span class="badge warn">ควรปรับปรุง</span>' : '<span class="badge pri">ดี</span>';
    return `<tr><td><b>${q + 1}</b></td><td>${kk === '*' ? 'ทุกข้อ' : [...kk].map((c) => L[+c]).join(',')}</td>
      <td><div class="bar-cell"><div class="bar"><i style="width:${p * 100}%;background:${p < 0.2 ? 'var(--bad)' : p > 0.8 ? 'var(--ok)' : 'var(--primary)'}"></i></div>${p.toFixed(2)}</div></td>
      <td class="num">${rr == null ? '–' : rr.toFixed(2)}</td>${cnt.map((c, i) => `<td class="num" style="${kk.includes(String(i)) ? 'color:var(--ok);font-weight:700' : ''}">${c}</td>`).join('')}<td class="num">${blank}</td><td class="num">${multi}</td><td>${tag}</td></tr>`;
  }).join('') : `<tr><td colspan="${ex.choices + 7}" class="hint" style="text-align:center;padding:24px">ยังไม่มีข้อมูล</td></tr>`;
  if (setCount(ex) > 1 && n) $('#ia').insertAdjacentHTML('beforebegin', '');
}

// กรอกคะแนนข้อเขียนทั้งห้อง
function writtenDialog() {
  const ex = S.exam, items = ex.written.items;
  const list = S.results.map((r) => ({ id: r.id, sid: r.sid, name: r.name || nameOf(r.sid), w: Array.isArray(r.w) ? [...r.w] : [] }));
  ex.roster.forEach((s) => { if (!list.some((x) => x.sid === s.id)) list.push({ id: '', sid: s.id, name: s.name, w: [], fresh: true }); });
  list.sort((a, b) => String(a.sid).localeCompare(String(b.sid), 'th', { numeric: true }));
  modal(`<div class="row" style="justify-content:space-between;margin-bottom:6px"><h2>กรอกคะแนนข้อเขียน</h2><button class="btn ghost icon" data-close="" aria-label="ปิด">${I.x}</button></div>
    <p class="hint" style="margin:0 0 12px">กด Enter เพื่อไปช่องถัดไป · ${ex.roster.length ? 'แสดงนักเรียนตามรายชื่อด้วย แม้ยังไม่ได้ตรวจปรนัย' : 'ใส่รายชื่อนักเรียนในหน้าคะแนน เพื่อกรอกได้ครบทุกคน'}</p>
    ${list.length ? `<div class="table-wrap" style="max-height:60vh"><table class="t"><thead><tr><th>เลขประจำตัว</th><th>ชื่อ-สกุล</th>${items.map((it) => `<th class="num">ข้อ ${esc(it.l)}<br><span class="hint">เต็ม ${esc(it.max)}</span></th>`).join('')}<th class="num">รวม</th></tr></thead>
    <tbody id="wtb">${list.map((r, i) => `<tr data-i="${i}"><td><b>${esc(r.sid)}</b>${r.fresh ? ' <span class="badge">ยังไม่ตรวจปรนัย</span>' : ''}</td><td>${esc(r.name)}</td>
      ${items.map((it, j) => `<td class="num"><input class="in wcell" type="number" min="0" max="${+it.max || ''}" step="0.5" inputmode="decimal" data-j="${j}" value="${r.w[j] ?? ''}" aria-label="${esc(r.sid)} ข้อ ${esc(it.l)}"></td>`).join('')}
      <td class="num"><b data-sum>${sumW(r.w)}</b></td></tr>`).join('')}</tbody></table></div>` : '<div class="card empty"><h3>ยังไม่มีนักเรียน</h3><p>ตรวจกระดาษปรนัยก่อน หรือใส่รายชื่อนักเรียน</p></div>'}
    <div class="err" id="we"></div>
    <div class="modal-foot"><button class="btn" data-close="">ยกเลิก</button><button class="btn primary" id="wok" ${list.length ? '' : 'disabled'}>บันทึกคะแนน</button></div>`,
  { wide: true, onOpen: (m, close) => {
    const tb = $('#wtb', m); if (!tb) return;
    const dirty = new Set();
    tb.oninput = (e) => {
      const t = e.target; if (t.dataset.j == null) return;
      const tr = t.closest('tr'), r = list[+tr.dataset.i], j = +t.dataset.j, max = +items[j].max;
      r.w[j] = t.value === '' ? '' : +t.value;
      t.setAttribute('aria-invalid', t.value !== '' && (+t.value < 0 || (max && +t.value > max)) ? 'true' : 'false');
      $('[data-sum]', tr).textContent = sumW(r.w); dirty.add(r);
    };
    tb.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.target.dataset.j == null) return;
      e.preventDefault(); const all = $$('input', tb), i = all.indexOf(e.target); if (all[i + 1]) { all[i + 1].focus(); all[i + 1].select(); }
    };
    $('#wok', m).onclick = async () => {
      if ($$('[aria-invalid="true"]', tb).length) return ($('#we', m).textContent = 'มีคะแนนเกินคะแนนเต็มหรือติดลบ (ช่องสีแดง)');
      const rowsOut = [...dirty].map((r) => {
        const old = S.results.find((x) => x.id === r.id);
        const w = items.map((_, j) => (r.w[j] === '' || r.w[j] == null ? '' : +r.w[j]));
        return old ? { id: old.id, sid: old.sid, name: old.name, set: old.set, ans: old.ans, score: old.score, w } : { sid: r.sid, name: r.name, set: 0, ans: '', score: 0, w };
      });
      if (!rowsOut.length) return close();
      const extras = sheetExtras(rowsOut);
      rowsOut.forEach((r) => upsertLocal(r));
      cacheExam(); close(); paneResults();
      const tid = toast(`กำลังบันทึกคะแนนข้อเขียน ${rowsOut.length} คน…`);
      call('saveResults', { examId: ex.id, rows: rowsOut, ...extras })
        .then((res) => { noteSheet(res); mergeServer(res.results); quietRefresh(); toast(`บันทึกคะแนนข้อเขียน ${rowsOut.length} คนแล้ว`, 'ok'); })
        .catch((x) => { handle(x); toast('บันทึกคะแนนข้อเขียนไม่สำเร็จ — โหลดข้อมูลล่าสุดใหม่', 'bad'); S.rosterSyncAt = {}; refreshExam(ex.id); });
    };
  } });
}

/* ───── Google Sheet ของชุดข้อสอบ ───── */
const noOf = (sid) => { const r = S.exam.roster.find((x) => x.id === sid); return r ? r.no || '' : ''; };
const clsOf = (sid) => { const r = S.exam.roster.find((x) => x.id === sid); return r ? r.cls || '' : ''; };
const studentOf = (sid) => (sid ? S.exam.roster.find((x) => x.id === sid) : null) || null;
// ข้อความข้อมูลนักเรียน เช่น "ด.ช.สมชาย · ม.5/1 เลขที่ 3" หรือเตือนเมื่อไม่พบในรายชื่อ
function studentLine(sid) {
  const st = studentOf(sid);
  if (st) return { ok: true, text: [st.name, [st.cls, st.no ? 'เลขที่ ' + st.no : ''].filter(Boolean).join(' ')].filter(Boolean).join(' · ') };
  if (!S.exam.roster.length) return { ok: true, text: '' };
  return { ok: false, text: sid && !String(sid).includes('?') ? `ไม่พบเลข ${sid} ในรายชื่อ` : 'ยังอ่านเลขประจำตัวไม่ครบ' };
}
// ดึงรายชื่อจาก Google Sheet อัตโนมัติ (เบื้องหลัง ไม่เกินทุก 2 นาที)
S.rosterSyncAt = {};
async function syncRosterFromSheet(force) {
  const ex = S.exam;
  if (!ex || !ex.sheet) return false;
  if (!force && Date.now() - (S.rosterSyncAt[ex.id] || 0) < 120000) return false;
  S.rosterSyncAt[ex.id] = Date.now();
  let r;
  try { r = await call('sheetPullRoster', { examId: ex.id }); } catch (e) { if (e.auth) handle(e); return false; }
  if (S.exam !== ex || !r.roster || !r.roster.length) return false;
  const map = new Map(ex.roster.map((x) => [x.id, { ...x }]));
  let added = 0, changed = 0;
  for (const st of r.roster) {
    const cur = map.get(st.id);
    if (!cur) { map.set(st.id, { cls: st.cls || '', no: st.no || '', id: st.id, name: st.name || '' }); added++; }
    else for (const k of ['cls', 'no', 'name']) if (st[k] && st[k] !== cur[k]) { cur[k] = st[k]; changed++; }
  }
  if (!added && !changed) return false;
  ex.roster = [...map.values()].slice(0, 500);
  await save(true); cacheExam();
  toast(`อัปเดตรายชื่อจาก Google Sheet${added ? ` (เพิ่ม ${added} คน)` : ''}`, 'ok');
  return true;
}
const roomsOf = (ex) => Array.from(new Set(ex.roster.map((x) => x.cls).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));
function sheetHeader(ex) {
  const WR = ex.written && ex.written.on && ex.written.items.length;
  const total = +(totalPoints(ex) + (WR ? writtenTotal(ex) : 0)).toFixed(2);
  return ['เลขที่', 'เลขประจำตัว', 'ชื่อ-สกุล', ...(setCount(ex) > 1 ? ['ชุด'] : []), `ปรนัย (${totalPoints(ex)})`,
    ...(WR ? [...ex.written.items.map((it) => `ข้อเขียน ข้อ ${it.l} (${it.max})`), `ข้อเขียนรวม (${writtenTotal(ex)})`] : []),
    `รวม (${total})`, 'ร้อยละ', 'บันทึกล่าสุด'];
}
// r: { sid, name, set, ans, w }
function sheetRow(ex, r) {
  const WR = ex.written && ex.written.on && ex.written.items.length, L = labelsOf(ex);
  const sc = score(ex, r.ans, r.set), w = Array.isArray(r.w) ? r.w : [], wt = WR ? sumW(w) : 0;
  const total = +(totalPoints(ex) + (WR ? writtenTotal(ex) : 0)).toFixed(2), sum = +(sc.score + wt).toFixed(2);
  const scanned = !!String(r.ans || '').replace(/-/g, '');
  const vals = [...(setCount(ex) > 1 ? [scanned ? L[r.set] || '' : ''] : []), scanned ? sc.score : '',
    ...(WR ? [...ex.written.items.map((_, i) => (w[i] === '' || w[i] == null ? '' : +w[i])), w.some((v) => v !== '' && v != null) ? wt : ''] : []),
    sum, total ? Math.round((sum / total) * 10000) / 100 : 0, new Date().toLocaleString('th-TH')];
  return { sid: r.sid, name: r.name || nameOf(r.sid), no: noOf(r.sid), cls: clsOf(r.sid), values: vals };
}
// แนบข้อมูลลงชีตไปกับการบันทึกผล (ถ้าเชื่อมชีตไว้)
function sheetExtras(rows) {
  const ex = S.exam;
  if (!ex.sheet) return {};
  const full = rows.map((row) => { const old = S.results.find((x) => (row.id && x.id === row.id) || (row.sid && x.sid === row.sid)) || {}; return { ...old, ...row, w: row.w !== undefined ? row.w : old.w }; });
  return { sheetHeader: sheetHeader(ex), sheetRows: full.map((r) => sheetRow(ex, r)) };
}
function noteSheet(r) { if (r && r.sheetError) toast(r.sheetError, 'bad'); }

function sheetCard() {
  const sh = S.exam.sheet;
  return `<div class="card pad" id="shc"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 class="row" style="gap:8px">${I.sheet} Google Sheet</h2>
    ${sh ? '<span class="badge ok">เชื่อมแล้ว</span>' : ''}</div>
    ${sh ? `<p style="margin:0 0 10px"><a href="${esc(sh.url)}" target="_blank" rel="noopener">${esc(sh.name || 'เปิดชีต')} ↗</a></p>
      <p class="hint" style="margin:0 0 10px">สแกนแล้วคะแนนลงแถวของนักเรียนตามเลขประจำตัวอัตโนมัติ · ชีตนี้เห็นเฉพาะคุณ (และผู้ดูแลระบบ)</p>
      <div class="row"><button class="btn sm" id="shPull">ดึงรายชื่อจากชีต</button><button class="btn sm" id="shSync">ส่งคะแนนทั้งหมดไปชีต</button><button class="btn sm ghost danger" id="shOff">ยกเลิกการเชื่อม</button></div>`
    : `<p class="hint" style="margin:0 0 10px">สร้างตารางคะแนนใน Google Drive ของคุณ (เลขที่ · เลขประจำตัว · ชื่อ-สกุล · คะแนน) แล้วระบบบันทึกคะแนนลงให้ทุกครั้งที่สแกน</p>
      <button class="btn sm primary" id="shOn">เชื่อม Google Sheet</button>`}</div>`;
}
function bindSheetCard() {
  const ex = S.exam;
  if ($('#shOn')) $('#shOn').onclick = sheetDialog;
  if ($('#shPull')) $('#shPull').onclick = async (e) => {
    try {
      const r = await busy(e.currentTarget, () => call('sheetPullRoster', { examId: ex.id }));
      if (!r.roster.length) return toast('ในชีตยังไม่มีรายชื่อ (คอลัมน์ B เลขประจำตัว)', 'bad');
      ex.roster = r.roster.slice(0, 500); await save(true); toast(`ดึงรายชื่อ ${ex.roster.length} คนจากชีตแล้ว`, 'ok'); paneResults();
    } catch (x) { handle(x); }
  };
  if ($('#shSync')) $('#shSync').onclick = async (e) => {
    try {
      const rows = S.results.map((r) => sheetRow(ex, r));
      const r = await busy(e.currentTarget, () => call('sheetSync', { examId: ex.id, sheetHeader: sheetHeader(ex), sheetRows: rows, roster: ex.roster }));
      toast(`ส่งคะแนน ${r.written} คนไปชีตแล้ว`, 'ok');
    } catch (x) { handle(x); }
  };
  if ($('#shOff')) $('#shOff').onclick = async () => {
    if (!(await confirmBox('ยกเลิกการเชื่อมชีต?', 'ชีตเดิมใน Google Drive ยังอยู่ครบ เพียงแต่ระบบจะไม่บันทึกคะแนนลงไปอีก', 'ยกเลิกการเชื่อม'))) return;
    try { await call('sheetUnlink', { examId: ex.id }); delete ex.sheet; toast('ยกเลิกการเชื่อมแล้ว'); paneResults(); } catch (x) { handle(x); }
  };
}
async function sheetDialog() {
  const ex = S.exam;
  let email = '';
  try { email = (await call('sheetInfo')).serviceEmail; } catch (x) { return handle(x); }
  let mode = 'new';
  modal(`<h2>เชื่อม Google Sheet</h2>
    <div class="seg" id="shm" style="margin:12px 0"><button type="button" data-v="new" aria-pressed="true">สร้างชีตใหม่</button><button type="button" data-v="old" aria-pressed="false">ใช้ชีตที่มีอยู่</button></div>
    <div id="shNew">
      <label class="f">ลิงก์โฟลเดอร์ Google Drive ที่จะเก็บชีต (ไม่บังคับ)<input class="in" id="shFolder" placeholder="https://drive.google.com/drive/folders/..." autocomplete="off"></label>
      <ol class="hint" style="margin:10px 0 0;padding-left:18px;display:grid;gap:4px">
        <li>เปิดโฟลเดอร์ใน Google Drive → กด “แชร์” → เพิ่ม <b class="copyable">${esc(email)}</b> เป็น <b>ผู้แก้ไข</b></li>
        <li>คัดลอกลิงก์โฟลเดอร์มาวางด้านบน แล้วกด “สร้างชีต”</li>
        <li>ถ้าเว้นว่าง ระบบสร้างชีตในไดรฟ์ของระบบแล้วแชร์ให้ ${/@/.test(S.user.username) ? `<b>${esc(S.user.username)}</b> คนเดียว` : 'บัญชีของคุณไม่ได้ใช้อีเมล จึงแนะนำให้ใช้ลิงก์โฟลเดอร์'}</li>
      </ol></div>
    <div id="shOld" hidden>
      <label class="f">ลิงก์ Google Sheet<input class="in" id="shUrl" placeholder="https://docs.google.com/spreadsheets/d/..." autocomplete="off"></label>
      <p class="hint" style="margin:10px 0 0">แชร์ชีตให้ <b>${esc(email)}</b> เป็น <b>ผู้แก้ไข</b> ก่อน · ระบบใช้แท็บชื่อ “คะแนน” (สร้างให้ถ้ายังไม่มี) คอลัมน์ A เลขที่ · B เลขประจำตัว · C ชื่อ-สกุล</p></div>
    <p class="hint" style="margin:12px 0 0">ชีตเป็นส่วนตัว — คนอื่นเปิดไม่ได้ ยกเว้นคุณแชร์เอง ${ex.roster.length ? `· รายชื่อ ${ex.roster.length} คนจะถูกใส่ลงชีตให้` : ''}</p>
    <div class="err" id="she"></div>
    <div class="modal-foot"><button class="btn" data-close="">ยกเลิก</button><button class="btn primary" id="shGo">สร้างชีต</button></div>`,
  { onOpen: (m, close) => {
    $('#shm', m).onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; mode = b.dataset.v; $$('#shm button', m).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#shNew', m).hidden = mode !== 'new'; $('#shOld', m).hidden = mode !== 'old'; $('#shGo', m).textContent = mode === 'new' ? 'สร้างชีต' : 'เชื่อมชีตนี้'; };
    $('#shGo', m).onclick = async () => {
      const url = mode === 'new' ? $('#shFolder', m).value.trim() : $('#shUrl', m).value.trim();
      if (mode === 'old' && !/\/spreadsheets\/d\//.test(url)) return ($('#she', m).textContent = 'วางลิงก์ Google Sheet ที่ขึ้นต้นด้วย docs.google.com/spreadsheets/d/…');
      if (mode === 'new' && url && !/\/folders\/|[?&]id=/.test(url)) return ($('#she', m).textContent = 'ลิงก์โฟลเดอร์ไม่ถูกต้อง (ต้องมี /folders/…)');
      try {
        const r = await busy($('#shGo', m), () => call('sheetLink', { examId: ex.id, url, sheetHeader: sheetHeader(ex), roster: ex.roster }));
        ex.sheet = r.sheet; close();
        if (r.note) toast(r.note, 'bad'); else toast('เชื่อม Google Sheet แล้ว', 'ok');
        if (S.results.length) { try { await call('sheetSync', { examId: ex.id, sheetHeader: sheetHeader(ex), sheetRows: S.results.map((x) => sheetRow(ex, x)) }); } catch (x) { toast('ส่งคะแนนเดิมไปชีตไม่สำเร็จ: ' + x.message, 'bad'); } }
        paneResults();
      } catch (x) { $('#she', m).textContent = x.message; }
    };
  } });
}

async function rosterDialog() {
  const ex = S.exam;
  let others = [];
  try { others = (await call('listExams')).exams.filter((x) => x.id !== ex.id); } catch {}
  const toText = (list) => list.map((x) => [x.cls || '', x.no || '', x.id, x.name].join('\t')).join('\n');
  const summary = (list) => {
    const g = {}; list.forEach((x) => (g[x.cls || '(ไม่ระบุห้อง)'] = (g[x.cls || '(ไม่ระบุห้อง)'] || 0) + 1));
    return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true })).map(([k, v]) => `<span class="badge">${esc(k)} · ${v} คน</span>`).join(' ') || '<span class="hint">ยังไม่มีรายชื่อ</span>';
  };
  modal(`<h2>รายชื่อนักเรียน</h2>
    <p class="hint" style="margin:0">หนึ่งคนต่อบรรทัด คั่นด้วย Tab (คัดลอกจาก Excel ได้เลย): <b>ห้อง · เลขที่ · เลขประจำตัว · ชื่อ-สกุล</b>
      — หรือวางแค่ <b>เลขที่ · เลขประจำตัว · ชื่อ</b> แล้วใส่ชื่อห้องในช่องด้านล่าง${ex.sheet ? ' · บันทึกแล้วอัปเดตลง Google Sheet (แยกแท็บตามห้อง)' : ''}</p>
    <div class="grid2" style="margin-top:12px">
      <label class="f">ห้องสำหรับบรรทัดที่ไม่ได้ระบุห้อง<input class="in" id="rcls" placeholder="เช่น ม.5/1" maxlength="30"></label>
      <label class="f">คัดลอกรายชื่อจากชุดข้อสอบอื่น<select class="in" id="rcopy"><option value="">— เลือกชุด —</option>${others.map((o) => `<option value="${esc(o.id)}">${esc(o.title)}${o.rooms && o.rooms.length ? ' (' + esc(o.rooms.join(', ')) + ')' : ''}</option>`).join('')}</select></label>
    </div>
    <textarea class="in" id="rt" rows="12" style="margin-top:12px;font-family:ui-monospace,monospace;font-size:14px" placeholder="ม.5/1	1	12345	ด.ช.สมชาย ใจดี&#10;ม.5/1	2	12346	ด.ญ.สมหญิง รักเรียน&#10;ม.5/2	1	12401	ด.ช.มานะ ขยันเรียน">${esc(toText(ex.roster))}</textarea>
    <div id="rsum" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"></div>
    <div class="err" id="re"></div>
    <div class="modal-foot"><button class="btn" data-close="">ยกเลิก</button><button class="btn primary" id="rok">บันทึกรายชื่อ</button></div>`,
  { wide: true, onOpen: (m, close) => {
    const parse = () => {
      const list = [], seen = new Set(), def = $('#rcls', m).value.trim();
      for (const line of $('#rt', m).value.split(/\r?\n/)) {
        const t = line.trim(); if (!t) continue;
        const f = (t.includes('\t') ? t.split('\t') : t.split(/\s*[,;]\s*|\s{2,}/)).map((x) => x.trim());
        let cls = def, no = '', id, name;
        const num = (x) => /^\d+$/.test(x || '');
        if (f.length >= 4 && !num(f[0]) && num(f[2])) { cls = f[0]; no = f[1]; id = f[2]; name = f.slice(3).join(' '); }
        else if (f.length >= 4 && f[0] === '' && num(f[2])) { no = f[1]; id = f[2]; name = f.slice(3).join(' '); }
        else if (f.length >= 3 && num(f[0]) && num(f[1]) && f[0].length <= 3) { no = f[0]; id = f[1]; name = f.slice(2).join(' '); }
        else if (num(f[0])) { id = f[0]; name = f.slice(1).join(' '); }
        else { const sp = t.split(/\s+/); if (sp.length >= 3 && num(sp[0]) && num(sp[1]) && sp[0].length <= 3) { no = sp[0]; id = sp[1]; name = sp.slice(2).join(' '); } else if (num(sp[0])) { id = sp[0]; name = sp.slice(1).join(' '); } else return { err: `บรรทัดนี้ไม่ถูกต้อง: “${t.slice(0, 40)}”` }; }
        if (!name) return { err: `ไม่มีชื่อ: “${t.slice(0, 40)}”` };
        if (seen.has(id)) return { err: `เลขประจำตัว ${id} ซ้ำ` };
        seen.add(id); list.push({ cls: cls.slice(0, 30), no, id, name: name.replace(/\s+/g, ' ').trim().slice(0, 80) });
      }
      return { list };
    };
    const upd = () => { const r = parse(); $('#rsum', m).innerHTML = r.err ? '' : summary(r.list); $('#re', m).textContent = r.err || ''; };
    $('#rt', m).oninput = upd; $('#rcls', m).oninput = upd; upd();
    $('#rcopy', m).onchange = async (e) => {
      const id = e.target.value; if (!id) return;
      try {
        const o = (await call('getExam', { id })).exam;
        const cur = parse().list || [], add = (o.roster || []).filter((x) => !cur.some((c) => c.id === x.id));
        $('#rt', m).value = toText([...cur, ...add]); upd(); toast(`เพิ่มรายชื่อ ${add.length} คนจาก “${o.title}”`, 'ok');
      } catch (x) { handle(x); }
      e.target.value = '';
    };
    $('#rok', m).onclick = async () => {
      const r = parse(); if (r.err) return ($('#re', m).textContent = r.err);
      if (r.list.length > 500) return ($('#re', m).textContent = 'รายชื่อได้สูงสุด 500 คนต่อชุด (แยกชุดข้อสอบตามระดับชั้นได้)');
      ex.roster = r.list; save(true); cacheExam(); close(); toast(`บันทึกรายชื่อ ${r.list.length} คน`, 'ok'); paneResults();
      if (ex.sheet) { try { await call('sheetSync', { examId: ex.id, roster: r.list, sheetHeader: sheetHeader(ex), sheetRows: [] }); toast('อัปเดตรายชื่อลง Google Sheet แล้ว', 'ok'); } catch (x) { toast('อัปเดตรายชื่อลงชีตไม่สำเร็จ: ' + x.message, 'bad'); } }
    };
  } });
}

route();
