// ตรวจไว — อ่านกระดาษคำตอบจากภาพถ่าย/สแกน (ทำงานในเบราว์เซอร์ทั้งหมด ไม่ส่งภาพออกไปไหน)
import { MARK, geometry } from './layout.js?v=17';

/* ───── ภาพ → ค่าความเทา ───── */
export function grayOf(src, maxDim) {
  const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
  const k = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return { g, w, h, canvas: c };
}

/* ───── homography (มม. → พิกเซล) ───── */
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}
export function apply(H, x, y) {
  const w = H[6] * x + H[7] * y + 1;
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
function sample(G, H, mx, my, r) {
  let s = 0, n = 0;
  const st = r / 3;
  for (let dy = -r; dy <= r + 1e-9; dy += st)
    for (let dx = -r; dx <= r + 1e-9; dx += st) {
      if (dx * dx + dy * dy > r * r) continue;
      const [u, v] = apply(H, mx + dx, my + dy);
      const xi = Math.round(u), yi = Math.round(v);
      if (xi < 0 || yi < 0 || xi >= G.w || yi >= G.h) return -1;
      s += G.g[yi * G.w + xi]; n++;
    }
  return n ? s / n : -1;
}

/* ───── หา 4 มุม ───── */
function blobs(G) {
  const { g, w, h } = G, N = w * h;
  const I = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; }
  }
  const R = Math.max(8, Math.round(Math.max(w, h) / 22));
  const dark = new Uint8Array(N);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1);
      const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      dark[y * w + x] = g[y * w + x] < mean * 0.72 && g[y * w + x] < 170 ? 1 : 0;
    }
  }
  const lab = new Int32Array(N), stack = new Int32Array(N), out = [];
  let id = 0;
  const maxA = N * 0.02;
  for (let i = 0; i < N; i++) {
    if (!dark[i] || lab[i]) continue;
    id++;
    let sp = 0; stack[sp++] = i; lab[i] = id;
    let area = 0, sx = 0, sy = 0, mnx = w, mxx = 0, mny = h, mxy = 0, a1 = 1e9, a2 = -1e9, b1 = 1e9, b2 = -1e9;
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p - x) / w;
      area++; sx += x; sy += y;
      if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y;
      const s = x + y, d = x - y;
      if (s < a1) a1 = s; if (s > a2) a2 = s; if (d < b1) b1 = d; if (d > b2) b2 = d;
      if (x > 0 && dark[p - 1] && !lab[p - 1]) { lab[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && dark[p + 1] && !lab[p + 1]) { lab[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && dark[p - w] && !lab[p - w]) { lab[p - w] = id; stack[sp++] = p - w; }
      if (y < h - 1 && dark[p + w] && !lab[p + w]) { lab[p + w] = id; stack[sp++] = p + w; }
    }
    if (area < 20 || area > maxA) continue;
    const bw = mxx - mnx + 1, bh = mxy - mny + 1;
    if (bw < 4 || bh < 4 || bw / bh > 2.2 || bh / bw > 2.2) continue;
    const cut = (t) => { t = Math.max(0, Math.min(t, Math.min(bw, bh))); return t * t / 2; };
    const oct = bw * bh - cut(a1 - (mnx + mny)) - cut((mxx - mny) - b2) - cut((mxx + mxy) - a2) - cut(b1 - (mnx - mxy));
    const sol = area / Math.max(1, oct);
    if (sol < 0.62) continue;
    out.push({ x: sx / area + 0.5, y: sy / area + 0.5, area });
  }
  return out;
}

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

// คืน { H (มม.→พิกเซลของ G), corners } หรือ null
export function locate(G) {
  const cand = blobs(G).sort((a, b) => b.area - a.area).slice(0, 14);
  if (cand.length < 4) return null;
  let best = null;
  const n = cand.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) {
    const q = [cand[i], cand[j], cand[k], cand[l]];
    const amin = Math.min(...q.map((c) => c.area)), amax = Math.max(...q.map((c) => c.area));
    if (amax / amin > 3.5) continue;
    const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
    q.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    let convex = true;
    for (let t = 0; t < 4; t++) if (cross(q[t], q[(t + 1) % 4], q[(t + 2) % 4]) <= 0) { convex = false; break; }
    if (!convex) continue;
    const area = Math.abs(cross(q[0], q[1], q[2]) + cross(q[0], q[2], q[3])) / 2;
    // มาร์กเกอร์ควรเล็กมากเมื่อเทียบกับกระดาษ (7×7 มม. บน 188×275)
    if (amax / area > 0.004 || amin / area < 0.00025) continue;
    if (best && area <= best.area) continue;
    // หาว่ามุมไหนคือบนซ้าย ด้วยจุดบอกทิศ
    let pick = null;
    for (let s = 0; s < 4; s++) {
      const dst = [0, 1, 2, 3].map((t) => [q[(t + s) % 4].x, q[(t + s) % 4].y]);
      const H = homography(MARK.pts, dst);
      if (!H) continue;
      const dk = sample(G, H, MARK.orient[0], MARK.orient[1], 1.1);
      const wh = Math.max(sample(G, H, MARK.blank[0][0], MARK.blank[0][1], 1.5), sample(G, H, MARK.blank[1][0], MARK.blank[1][1], 1.5));
      if (dk < 0 || wh < 0) continue;
      const c = wh - dk;
      if (!(c > wh * 0.3 && (!pick || c > pick.c))) continue;
      // ขนาดมาร์กเกอร์แต่ละมุมต้องสมกับมาตราส่วนของภาพตรงนั้น
      let sizeOk = true;
      for (let t = 0; t < 4 && sizeOk; t++) {
        const [mx, my] = MARK.pts[t], a = apply(H, mx - 0.5, my - 0.5), b = apply(H, mx + 0.5, my - 0.5), d = apply(H, mx - 0.5, my + 0.5);
        const jac = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]));
        const r = q[(t + s) % 4].area / (jac * MARK.size * MARK.size);
        if (r < 0.45 || r > 1.9) sizeOk = false;
      }
      // มุมอื่นต้องไม่มีจุดบอกทิศ
      for (const [ox, oy, nx] of [[189, 11, 175], [21, 286, 35], [189, 286, 175]]) if (sample(G, H, ox, oy, 1.1) < sample(G, H, nx, oy, 1.5) * 0.7) sizeOk = false;
      if (sizeOk) pick = { H, c, dst };
    }
    if (pick) best = { area, H: pick.H, corners: pick.dst };
  }
  return best;
}

/* ───── อ่านคำตอบ ───── */
function decide(d, th) {
  const idx = d.map((v, i) => i).sort((a, b) => d[b] - d[a]);
  const d1 = d[idx[0]], d2 = d[idx[1]] ?? 0;
  const base = Math.min(...d);
  if (d1 < th || d1 - base < 0.12) return '-';
  if (d2 >= th && d2 >= d1 * 0.62) return '*';
  return String(idx[0]);
}

// src: HTMLImageElement / canvas / video
export function analyze(src, ex) {
  const det = grayOf(src, 1100);
  const loc = locate(det);
  if (!loc) return { ok: false, error: 'หามุมกระดาษไม่เจอ — ให้เห็นสี่เหลี่ยมดำครบ 4 มุม แสงพอ ไม่เอียงมาก' };
  const full = grayOf(src, 2200);
  const k = full.w / det.w, H = loc.H.map((v, i) => (i < 6 ? v * k : v));
  const geo = geometry(ex), th = +ex.threshold || 0.3;

  const qs = geo.q.map((row) => row.map((c) => sample(full, H, c.x, c.y, geo.rq * 0.7)));
  const ids = geo.id.map((col) => col.map((c) => sample(full, H, c.x, c.y, geo.rid * 0.7)));
  const st = geo.set.map((c) => sample(full, H, c.x, c.y, geo.rid * 0.7));
  const all = [...qs.flat(), ...ids.flat(), ...st].filter((v) => v >= 0).sort((a, b) => a - b);
  if (!all.length) return { ok: false, error: 'ภาพตัดขอบกระดาษ — ถ่ายให้เห็นทั้งแผ่น' };
  const paper = all[Math.floor(all.length * 0.85)];
  const norm = (row) => { const W = Math.max(...row, paper * 0.85); return row.map((v) => (v < 0 ? 0 : Math.max(0, 1 - v / W))); };

  const dq = qs.map(norm), di = ids.map(norm), ds = st.length ? norm(st) : [];
  const answers = dq.map((d) => decide(d, th)).join('');
  const sidRaw = di.map((d) => decide(d, th));
  const sid = sidRaw.map((c) => (c === '-' || c === '*' ? '?' : c)).join('');
  let set = 0, setFlag = '';
  if (ds.length) { const r = decide(ds, th); if (r === '-' || r === '*') setFlag = r; else set = +r; }
  // ข้อที่อ่านไม่ชัด: ฝนหลายตัวเลือก หรือฝนจาง (มีรอยแต่ไม่ถึงเกณฑ์)
  const unsure = [];
  dq.forEach((d, q) => {
    const a = answers[q];
    if (a === '*') unsure.push(q);
    else if (a === '-') { const mx = Math.max(...d), mn = Math.min(...d); if (mx >= th * 0.55 && mx - mn >= 0.08) unsure.push(q); }
  });
  return {
    ok: true, answers, sid, set, setFlag, unsure, th,
    flags: { blank: [...answers].filter((c) => c === '-').length, multi: [...answers].filter((c) => c === '*').length, sid: sid.includes('?'), unsure: unsure.length },
    H, w: full.w, h: full.h, dq,
  };
}

// วาดผลทับภาพ (ใช้แสดงให้ครูตรวจทาน)
export function drawOverlay(canvas, src, res, ex, key) {
  const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
  const ctx = canvas.getContext('2d');
  if (!res || !res.ok) {
    const k = Math.min(1, 1400 / Math.max(sw, sh));
    canvas.width = Math.round(sw * k); canvas.height = Math.round(sh * k);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height); canvas._H = null; return;
  }
  // ตัดเฉพาะแผ่นกระดาษ (ให้ภาพใหญ่ แตะง่ายบนมือถือ)
  const pts = [[0, 0], [210, 0], [210, 297], [0, 297]].map(([x, y]) => apply(res.H, x, y));
  const m = 0.02 * res.w;
  const bx = Math.max(0, Math.min(...pts.map((q) => q[0])) - m), by = Math.max(0, Math.min(...pts.map((q) => q[1])) - m);
  const bx2 = Math.min(res.w, Math.max(...pts.map((q) => q[0])) + m), by2 = Math.min(res.h, Math.max(...pts.map((q) => q[1])) + m);
  const bw = bx2 - bx, bh = by2 - by, k = Math.min(1.6, 1400 / Math.max(bw, bh)), f = sw / res.w;
  canvas.width = Math.round(bw * k); canvas.height = Math.round(bh * k);
  ctx.drawImage(src, bx * f, by * f, bw * f, bh * f, 0, 0, canvas.width, canvas.height);
  const h = res.H;
  const H = [(h[0] - bx * h[6]) * k, (h[1] - bx * h[7]) * k, (h[2] - bx) * k, (h[3] - by * h[6]) * k, (h[4] - by * h[7]) * k, (h[5] - by) * k, h[6], h[7]];
  canvas._H = H;
  drawMarks(ctx, H, res, ex, key);
}

export const MARK_COLORS = { ok: '#16a34a', bad: '#dc2626', key: '#2563eb', warn: '#eab308' };
// วาดผลบนภาพ (H = มม. → พิกเซลของ ctx)
// เขียว = ตอบถูก · แดง = ตอบผิด · ฟ้า = เฉลย · เหลือง = ไม่ได้ตอบ / ฝนซ้ำ / ฝนจาง อ่านไม่ชัด
export function drawMarks(ctx, H, res, ex, key) {
  const { ok: GREEN, bad: RED, key: BLUE, warn: YELLOW } = MARK_COLORS;
  const geo = geometry(ex), px = Math.hypot(H[0], H[3]), r = (geo.rq + 0.6) * px;
  const unsure = new Set(res.unsure || []), th = res.th || ex.threshold || 0.3;
  const ring = (c, color, { dash = false, rr = r, w = 0.28 } = {}) => {
    const [u, v] = apply(H, c.x, c.y);
    ctx.beginPath(); ctx.setLineDash(dash ? [4, 3] : []); ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, rr * w);
    ctx.arc(u, v, rr, 0, Math.PI * 2); ctx.stroke();
  };
  const path = (pts, color) => {
    ctx.setLineDash([]); ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = Math.max(2.2, 0.45 * px); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    pts.forEach(([x, y], i) => { const [u, v] = apply(H, x, y); if (i) ctx.lineTo(u, v); else ctx.moveTo(u, v); });
    ctx.stroke();
  };
  const tick = (x, y) => path([[x - 1.1, y], [x - 0.35, y + 0.95], [x + 1.25, y - 1.15]], GREEN);
  const cross = (x, y) => { path([[x - 0.95, y - 0.95], [x + 0.95, y + 0.95]], RED); path([[x + 0.95, y - 0.95], [x - 0.95, y + 0.95]], RED); };
  const qmark = (x, y) => { const [u, v] = apply(H, x, y); ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(u, v, 1.25 * px, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = `700 ${Math.max(9, 1.9 * px)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', u, v + 0.1 * px); };
  geo.q.forEach((row, q) => {
    const a = res.answers[q] || '-', kk = key ? key[q] || '' : '';
    const answered = a !== '-' && a !== '*';
    const ok = kk === '*' || (!!kk && answered && kk.includes(a));
    if (answered) ring(row[+a], !kk ? '#6366f1' : ok ? GREEN : RED);
    else {
      // ไม่ได้ตอบ/อ่านไม่ชัด → เหลือง (วงที่มีรอยดินสอเน้นหนา)
      const d = res.dq && res.dq[q];
      row.forEach((c, i) => { const marked = d && d[i] >= th * 0.55; ring(c, YELLOW, { w: marked ? 0.34 : 0.16, rr: marked ? r : r * 0.92 }); });
    }
    if (kk && kk !== '*' && !ok) for (const ch of kk) if (row[+ch]) ring(row[+ch], BLUE, { rr: r * 0.78, w: 0.3 });
    const col = geo.cols[Math.floor(q / geo.rows)] || geo.cols[0], sx = col.x + col.w - 0.4, y = row[0].y;
    if (!answered) qmark(sx, y);
    else if (kk) ok ? tick(sx, y) : cross(sx, y);
  });
  const ri = (geo.rid + 0.5) * px;
  geo.id.forEach((col, d) => {
    const c = (res.sid || '')[d];
    if (c && /\d/.test(c)) ring(col[+c], GREEN, { rr: ri });
    else col.forEach((b) => ring(b, YELLOW, { rr: ri * 0.92, w: 0.2 }));
  });
  if (geo.set.length) { if (res.setFlag) geo.set.forEach((b) => ring(b, YELLOW, { rr: ri * 0.92, w: 0.2 })); else ring(geo.set[res.set], GREEN, { rr: ri }); }
  ctx.setLineDash([]);
}
