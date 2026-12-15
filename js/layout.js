// ตรวจไว — ตำแหน่งทุกอย่างบนกระดาษคำตอบ (หน่วย มม. บน A4) ใช้ร่วมกันทั้งตอนพิมพ์และตอนตรวจ
// หมายเหตุ: ตำแหน่งวงกลมคำนวณจากการตั้งค่าของชุดนั้น — ถ้าแก้การตั้งค่าหลังพิมพ์ กระดาษที่พิมพ์ไปแล้วจะตรวจไม่ตรง
export const PAGE = { w: 210, h: 297 };
export const MARK = {
  size: 7,
  pts: [[11, 11], [199, 11], [199, 286], [11, 286]], // TL TR BR BL
  orient: [21, 11], orientSize: 3.6,                  // จุดบอกทิศ (ชิดมุมบนซ้าย)
  blank: [[45, 11], [165, 11]],                        // จุดกระดาษขาวไว้เทียบ
};
export const LABELS = {
  th: ['ก', 'ข', 'ค', 'ง', 'จ'],
  en: ['A', 'B', 'C', 'D', 'E'],
  num: ['1', '2', '3', '4', '5'],
};
export const MAX_ROWS = 30, COLS = 4, MAXQ = MAX_ROWS * COLS, ROW_H = 6.1;

export const DEFAULT_SHOW = { school: true, title: true, logo: true, fields: true, studentLine: true, panel: true, instructions: true, example: true, scoreBox: true, grader: true };
export const DEFAULT_FMT = { align: 'center', schoolSize: 5, titleSize: 4.3, fieldSize: 3.5, perRow: 4 };

export function newExam(o = {}) {
  return {
    title: o.title || 'แบบทดสอบ',
    header: {
      school: o.school || 'โรงเรียน........................................',
      title: o.title || 'กระดาษคำตอบ',
      logo: '',
      fields: [
        { l: 'วิชา', v: '', on: true }, { l: 'รหัสวิชา', v: '', on: true }, { l: 'ชั้น', v: '', on: true }, { l: 'ภาคเรียนที่', v: '', on: true },
        { l: 'ปีการศึกษา', v: '', on: true }, { l: 'เวลา', v: '', on: true }, { l: 'คะแนนเต็ม', v: '', on: true }, { l: 'วันที่สอบ', v: '', on: true },
      ],
      studentLabels: ['ชื่อ-สกุล', 'ชั้น', 'เลขที่'],
      instructions: 'ใช้ดินสอ 2B ขึ้นไป ฝนให้เต็มวงและเข้ม\nหากต้องการเปลี่ยนคำตอบ ให้ลบให้สะอาด\nฝนเลขประจำตัวให้ครบทุกหลัก',
      show: { ...DEFAULT_SHOW },
      fmt: { ...DEFAULT_FMT },
    },
    mcTitle: '',
    mcLayout: 'horizontal',
    idLayout: 'horizontal',
    n: Math.min(MAXQ, Math.max(1, +o.n || 20)),
    choices: +o.choices === 5 ? 5 : 4,
    labels: 'th',
    idDigits: 5,
    sets: 0,
    keys: [[]],
    points: [],
    roster: [],
    threshold: 0.3,
    written: newWritten(),
  };
}
export function newWritten() {
  return { on: false, place: 'bottom', title: 'ตอนที่ 2 อัตนัย (ข้อเขียน)', scoreTable: true, items: [{ l: '1', q: '', max: 5, lines: 3 }] };
}
// เติมค่าที่ขาดให้ชุดเก่า
// แก้ในอ็อบเจกต์เดิม (ไม่สร้างใหม่) เพื่อให้ตัวแปรที่อ้างถึงอยู่ยังใช้ได้
export function normalizeHeader(h) {
  h.show ||= {}; for (const k in DEFAULT_SHOW) if (h.show[k] === undefined) h.show[k] = DEFAULT_SHOW[k];
  if (h.studentLine === false) { h.show.studentLine = false; delete h.studentLine; } else delete h.studentLine;
  h.fmt ||= {}; for (const k in DEFAULT_FMT) if (h.fmt[k] === undefined) h.fmt[k] = DEFAULT_FMT[k];
  h.fields ||= []; for (const f of h.fields) { f.l ??= ''; f.v ??= ''; if (f.on === undefined) f.on = true; }
  if (!Array.isArray(h.studentLabels) || !h.studentLabels.length) h.studentLabels = ['ชื่อ-สกุล', 'ชั้น', 'เลขที่'];
  return h;
}

export const labelsOf = (ex) => LABELS[ex.labels] || LABELS.th;
export const setCount = (ex) => (ex.sets >= 2 ? ex.sets : 1);
const wOn = (ex) => !!(ex.written && ex.written.on && ex.written.items && ex.written.items.length);
export const writtenTotal = (ex) => (wOn(ex) ? +ex.written.items.reduce((s, it) => s + (+it.max || 0), 0).toFixed(2) : 0);

/* ───────── วัดขนาดข้อความ ───────── */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let mctx;
function textW(s, size, weight = 400) {
  if (typeof document === 'undefined') return s.length * size * 0.5;
  mctx = mctx || document.createElement('canvas').getContext('2d');
  mctx.font = `${weight} ${size * 10}px Sarabun, sans-serif`;
  return mctx.measureText(s).width / 10;
}
function wrap(text, size, maxW, weight = 400) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    const segs = typeof Intl !== 'undefined' && Intl.Segmenter
      ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(para)].map((s) => s.segment)
      : para.split(/(\s+)/);
    let line = '';
    for (const s of segs) {
      if (line && textW(line + s, size, weight) > maxW) { out.push(line.trim()); line = s.trimStart(); }
      else line += s;
    }
    out.push(line.trim());
  }
  return out;
}

/* ───────── ส่วนข้อเขียน (ความสูง) ───────── */
const LINE_H = 7.5;
function writtenItemsLayout(ex, width, y0, extra) {
  const w = ex.written, out = [];
  let y = y0;
  for (const [i, it] of w.items.entries()) {
    const head = `ข้อ ${it.l || ''}`.trim() + (it.max ? ` (${it.max} คะแนน)` : '');
    const qLines = it.q ? wrap(it.q, 3.3, width - 4) : [];
    const lines = Math.max(0, Math.min(40, Math.round(+it.lines || 0))) + ((extra && extra[i]) || 0);
    const h = 5.5 + qLines.length * 4.4 + lines * LINE_H + 2.5;
    out.push({ it, head, qLines, lines, y, h });
    y += h;
  }
  return { items: out, h: y - y0 };
}
const SCORE_TABLE_H = 13;

// เนื้อหาในกรอบคำชี้แจง เรียงจากบนลงล่างแบบชิดกัน (ไม่เว้นพื้นที่ว่าง)
function panelContent(ex, w) {
  const h = ex.header, sh = h.show, items = [];
  let y = 1.3;
  if (sh.instructions) {
    y += 3.5; items.push({ t: 'title', y });
    wrap(h.instructions, 2.9, w - 6).filter(Boolean).slice(0, 6).forEach((ln) => { y += 3.7; items.push({ t: 'line', y, ln }); });
  }
  if (sh.example) { y += 5; items.push({ t: 'ex', y }); }
  const sbH = 11.4; // ตารางคะแนน: หัว 4.4 + ช่องเขียน 7
  if (sh.scoreBox || sh.grader) { y += 2.4; items.push({ t: 'score', y, h: sbH }); y += sbH; }
  return { items, h: +(y + 1.8).toFixed(2), sbH };
}

/* ───────── คำนวณตำแหน่งทั้งหน้า ───────── */
export function geometry(ex) {
  const h = normalizeHeader(ex.header || {}), sh = h.show, fm = h.fmt;
  const g = { id: [], set: [], q: [], rq: 2.3, rid: 1.9, cols: [], hd: {} };
  // ส่วนหัว
  const hasLogo = sh.logo && h.logo;
  let cur = 17.2;
  const hd = g.hd;
  hd.tx = fm.align === 'left' ? (hasLogo ? 39 : 16) : 105;
  hd.anchor = fm.align === 'left' ? 'start' : 'middle';
  if (sh.school && h.school) { hd.schoolY = cur + fm.schoolSize * 0.95; cur = hd.schoolY + 2; }
  if (sh.title && h.title) { hd.titleY = cur + fm.titleSize * 0.95; cur = hd.titleY + 2; }
  const fields = sh.fields ? (h.fields || []).filter((f) => f.on !== false && (f.l || f.v)) : [];
  const studentLine = sh.studentLine && h.studentLabels.some((x) => x);
  if (hasLogo && (fields.length || studentLine)) cur = Math.max(cur, 37);
  hd.fields = [];
  const per = Math.max(1, Math.min(4, +fm.perRow || 4));
  fields.forEach((f, i) => {
    const r = Math.floor(i / per), c = i % per;
    hd.fields.push({ f, x: 16 + c * (178 / per), w: 178 / per, y: cur + fm.fieldSize + 0.9 + r * (fm.fieldSize + 2.5) });
  });
  if (fields.length) cur = hd.fields[hd.fields.length - 1].y + 1.6;
  if (studentLine) { hd.studentY = cur + 4.6; cur = hd.studentY + 1.8; }
  if (hasLogo) cur = Math.max(cur, 36.5);
  hd.sepY = cur + 1.6;
  let top = hd.sepY + 3;

  // กล่องเลขประจำตัว / ชุด / คำชี้แจง
  const panel = sh.panel && (sh.instructions || sh.example || sh.scoreBox || sh.grader);
  const hz = ex.idLayout === 'horizontal';
  g.hz = hz;
  let idEnd;
  if (hz) {
    // แนวนอน: หนึ่งหลักต่อแถว เลข 0–9 เรียงไปทางขวา (ประหยัดความสูง)
    const bx0 = 16.8, fx = bx0 + 9.5, pitch = 4.6, rowH = 4.4, y0 = top + 8.4;
    for (let d = 0; d < ex.idDigits; d++) g.id.push(Array.from({ length: 10 }, (_, k) => ({ x: fx + k * pitch, y: y0 + d * rowH })));
    let bottom = ex.idDigits ? y0 + (ex.idDigits - 1) * rowH + 2.9 : top;
    if (ex.sets >= 2) {
      const sy = ex.idDigits ? bottom + 3.6 : y0;
      g.set = Array.from({ length: ex.sets }, (_, k) => ({ x: fx + k * pitch, y: sy }));
      g.setRowY = sy; bottom = sy + 2.9;
    }
    g.idBox = { x0: bx0, x1: fx + 9 * pitch + 3.2 };
    g.idContentH = ex.idDigits || ex.sets >= 2 ? bottom - top + 1.6 : 0;
    idEnd = g.idBox.x1;
  } else {
    const idX0 = 18, idPX = 5.6, idPY = 4.55, idY0 = top + 15.5;
    for (let d = 0; d < ex.idDigits; d++) {
      const x = idX0 + d * idPX + 2.8;
      g.id.push(Array.from({ length: 10 }, (_, k) => ({ x, y: idY0 + k * idPY })));
    }
    idEnd = ex.idDigits ? idX0 + ex.idDigits * idPX : 14;
    g.idBox = { x0: idX0, x1: idEnd };
    if (ex.sets >= 2) {
      const sx = idEnd + (ex.idDigits ? 7 : 4) + 2.8;
      g.set = Array.from({ length: ex.sets }, (_, k) => ({ x: sx, y: idY0 + k * idPY }));
      g.setBox = { x0: sx - 4.2, x1: sx + 4.2 };
    }
  }
  const hasIdBox = ex.idDigits || ex.sets >= 2;
  g.panel = panel ? { x0: hasIdBox ? (g.setBox ? g.setBox.x1 : idEnd) + (hz ? 4 : 6) : 16 } : null;
  if (g.panel) g.panel.content = panelContent(ex, 194 - g.panel.x0);
  if (hasIdBox || panel) {
    const hh = hz ? Math.max(g.idContentH || 0, g.panel ? g.panel.content.h : 0, 14) : 59;
    g.block = { top, h: +hh.toFixed(2) };
    top = g.block.top + g.block.h + 4;
  } else g.block = null;
  if (ex.mcTitle) { g.mcTitleY = top + 3.2; top += 5; }

  // ส่วนข้อเขียนท้ายหน้า (ความสูงขั้นต่ำตามจำนวนบรรทัดที่ตั้งไว้)
  let bottom = 281, wMin = 0;
  const wBottom = wOn(ex) && ex.written.place === 'bottom';
  if (wBottom) {
    wMin = 8 + (ex.written.scoreTable ? SCORE_TABLE_H : 0) + writtenItemsLayout(ex, 172, 0).h + 1;
    bottom = 281 - wMin - 3;
  }

  // ปรนัย — vertical: เติมแถวให้เต็มความสูง · horizontal: กระจายเต็มความกว้าง แถวน้อยที่สุด
  const horiz = ex.mcLayout === 'horizontal';
  const maxCols = horiz && ex.choices === 4 ? 5 : COLS;
  const colW = horiz ? 178 / maxCols : 44.5;
  const px = ex.choices === 5 ? 6.4 : maxCols === 5 ? 6.5 : 7.2, numW = maxCols === 5 ? 8 : 9;
  const first = top + 6.6;
  const rowsAvail = Math.max(0, Math.min(MAX_ROWS, Math.floor((bottom - 3.6 - first) / ROW_H) + 1));
  g.maxQ = Math.min(MAXQ, rowsAvail * maxCols);
  g.mcTop = top;
  const n = Math.min(ex.n, g.maxQ);
  g.n = n;
  g.rows = horiz ? Math.min(rowsAvail, Math.max(1, Math.ceil(n / maxCols))) : rowsAvail;
  const ncol = Math.max(1, Math.ceil(n / Math.max(1, g.rows)));
  const x0 = 16 + (178 - ncol * colW) / 2;
  for (let c = 0; c < ncol && g.rows; c++) g.cols.push({ x: x0 + c * colW, w: colW, from: c * g.rows, to: Math.min(n, (c + 1) * g.rows) });
  for (let q = 0; q < n; q++) {
    const col = Math.floor(q / g.rows), row = q % g.rows, y = first + row * ROW_H;
    const cx = x0 + col * colW + numW + 3.2;
    g.q.push(Array.from({ length: ex.choices }, (_, c) => ({ x: cx + c * px, y })));
  }
  g.first = first;
  g.numX = (q) => x0 + Math.floor(q / g.rows) * colW + numW;
  const mcBottom = n ? first + (g.rows - 1) * ROW_H + 3.6 : top;

  // ข้อเขียน: แนวนอน → เริ่มต่อจากปรนัย แล้วเพิ่มบรรทัดให้เต็มถึงท้ายหน้า
  g.written = null;
  if (wBottom) {
    const wTop = horiz ? Math.min(mcBottom + 5, 281 - wMin) : 281 - wMin;
    const free = 281 - wTop - wMin, items = ex.written.items;
    let extraLines = horiz ? Math.max(0, Math.floor(free / LINE_H)) : 0;
    const extra = items.map(() => 0);
    if (extraLines && items.length) {
      const wts = items.map((it) => Math.max(1, +it.lines || 0) * Math.max(1, +it.max || 1)), sum = wts.reduce((s, v) => s + v, 0);
      items.forEach((_, i) => (extra[i] = Math.floor((extraLines * wts[i]) / sum)));
      let left = extraLines - extra.reduce((s, v) => s + v, 0);
      for (let i = 0; left > 0; i = (i + 1) % items.length, left--) extra[i]++;
    }
    g.written = { top: wTop, h: 281 - wTop, extra };
  }
  return g;
}

/* ───────── วาด SVG ───────── */
function T(x, y, s, size, { anchor = 'start', weight = 400, max = 0, fill = '#111' } = {}) {
  if (!s) return '';
  const w = textW(s, size, weight);
  const fit = max && w > max ? ` textLength="${max.toFixed(2)}" lengthAdjust="spacingAndGlyphs"` : '';
  return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}"${fit}>${esc(s)}</text>`;
}
const dots = (x1, x2, y) => `<line x1="${x1.toFixed(2)}" y1="${y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#777" stroke-width="0.22" stroke-dasharray="0.5 0.7"/>`;
const svgOpen = () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" font-family="Sarabun, \'TH Sarabun New\', sans-serif" class="sheet-svg"><rect width="210" height="297" fill="#fff"/>';

function studentLineSvg(labels, y, x0 = 16, x1 = 194) {
  const L = labels.filter((x) => x);
  if (!L.length) return '';
  const total = x1 - x0, fr = L.length >= 4 ? 0.34 : 0.52, ws = L.length === 1 ? [total] : [total * fr, ...Array(L.length - 1).fill((total * (1 - fr)) / (L.length - 1))];
  let x = x0, out = '';
  L.forEach((lab, i) => {
    const lw = textW(lab, 3.6, 600);
    out += T(x, y, lab, 3.6, { weight: 600, max: ws[i] - 6 }) + dots(x + Math.min(lw, ws[i] - 6) + 1, x + ws[i] - 3, y + 0.6);
    x += ws[i];
  });
  return out;
}
function scoreTableSvg(ex, y) {
  const items = ex.written.items, n = items.length + 1, w = Math.min(24, 178 / n), x0 = 16 + (178 - w * n) / 2;
  let s = '';
  items.forEach((it, i) => {
    const x = x0 + i * w;
    s += `<rect x="${x}" y="${y}" width="${w}" height="5" fill="#f2f3f5" stroke="#444" stroke-width="0.25"/><rect x="${x}" y="${y + 5}" width="${w}" height="7" fill="#fff" stroke="#444" stroke-width="0.25"/>`;
    s += T(x + w / 2, y + 3.7, `ข้อ ${it.l}${it.max ? ' (' + it.max + ')' : ''}`, 2.7, { anchor: 'middle', weight: 600, max: w - 1 });
  });
  const x = x0 + items.length * w;
  s += `<rect x="${x}" y="${y}" width="${w}" height="5" fill="#e6e8ee" stroke="#444" stroke-width="0.25"/><rect x="${x}" y="${y + 5}" width="${w}" height="7" fill="#fff" stroke="#444" stroke-width="0.35"/>`;
  s += T(x + w / 2, y + 3.7, `รวม (${writtenTotal(ex)})`, 2.7, { anchor: 'middle', weight: 700, max: w - 1 });
  return s;
}
function writtenItemsSvg(ex, x0, width, y0, extra) {
  const lay = writtenItemsLayout(ex, width, y0, extra);
  let s = '';
  for (const it of lay.items) {
    let y = it.y + 4;
    s += T(x0, y, it.head, 3.4, { weight: 700 });
    it.qLines.forEach((ln) => { y += 4.4; s += T(x0 + 2, y, ln, 3.3, { max: width - 2 }); });
    for (let k = 0; k < it.lines; k++) { y += LINE_H; s += dots(x0 + 2, x0 + width, y); }
  }
  return s;
}

// fill: { answers:'0123-', sid:'12345', set:0 } ใช้วาดใบเฉลย
export function renderSheet(ex, opt = {}) {
  const g = geometry(ex), L = labelsOf(ex), h = ex.header, sh = h.show, fm = h.fmt;
  const fill = opt.fill || null;
  const p = [svgOpen()];
  for (const [x, y] of MARK.pts) p.push(`<rect x="${x - MARK.size / 2}" y="${y - MARK.size / 2}" width="${MARK.size}" height="${MARK.size}" fill="#000"/>`);
  const o = MARK.orientSize;
  p.push(`<rect x="${MARK.orient[0] - o / 2}" y="${MARK.orient[1] - o / 2}" width="${o}" height="${o}" fill="#000"/>`);

  // ส่วนหัว
  const hd = g.hd, tmax = fm.align === 'left' ? 194 - hd.tx : 130;
  if (sh.logo && h.logo) p.push(`<image href="${esc(h.logo)}" x="16" y="16.5" width="19" height="19" preserveAspectRatio="xMidYMid meet"/>`);
  if (hd.schoolY) p.push(T(hd.tx, hd.schoolY, h.school, fm.schoolSize, { anchor: hd.anchor, weight: 700, max: tmax }));
  if (hd.titleY) p.push(T(hd.tx, hd.titleY, h.title, fm.titleSize, { anchor: hd.anchor, weight: 600, max: tmax }));
  for (const { f, x, w, y } of hd.fields) {
    const lab = f.l ? f.l + ' ' : '', fs = fm.fieldSize;
    const lw = Math.min(textW(lab, fs, 600), w - 6);
    p.push(T(x, y, lab, fs, { weight: 600, max: w - 6 }));
    if (f.v) p.push(T(x + lw + 0.5, y, f.v, fs, { max: Math.max(4, w - lw - 2) }));
    else p.push(dots(x + lw + 0.5, x + w - 2.5, y + 0.6));
  }
  if (hd.studentY) p.push(studentLineSvg(h.studentLabels, hd.studentY));
  p.push(`<line x1="16" y1="${hd.sepY.toFixed(2)}" x2="194" y2="${hd.sepY.toFixed(2)}" stroke="#222" stroke-width="0.35"/>`);

  const bub = (c, r, label, fs, filled) =>
    `<circle cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${r}" fill="${filled ? '#111' : '#fff'}" stroke="#444" stroke-width="0.25"/>` +
    (filled ? '' : `<text x="${c.x.toFixed(2)}" y="${(c.y + fs * 0.36).toFixed(2)}" font-size="${fs}" text-anchor="middle" fill="#8f8f8f">${label}</text>`);
  if (g.block) {
    const bt = g.block.top, bh = g.block.h;
    if (g.hz && (ex.idDigits || ex.sets >= 2)) {
      const { x0, x1 } = g.idBox;
      p.push(`<rect x="${(x0 - 0.8).toFixed(2)}" y="${bt}" width="${(x1 - x0 + 0.8).toFixed(2)}" height="${bh}" rx="1.5" fill="none" stroke="#222" stroke-width="0.3"/>`);
      p.push(T(x0 + 0.8, bt + 4, ex.idDigits ? 'เลขประจำตัวนักเรียน (เขียนในช่อง แล้วฝนให้ตรง)' : 'ชุดข้อสอบ', 2.8, { weight: 700, max: x1 - x0 - 1.6 }));
      g.id.forEach((row, d) => {
        const y = row[0].y;
        p.push(`<rect x="${(x0 + 0.6).toFixed(2)}" y="${(y - 1.95).toFixed(2)}" width="5.2" height="3.9" fill="#fff" stroke="#444" stroke-width="0.25"/>`);
        if (fill && fill.sid) p.push(T(x0 + 3.2, y + 1.15, fill.sid[d] || '', 3.1, { anchor: 'middle', weight: 600 }));
        row.forEach((c, k) => p.push(bub(c, g.rid, k, 2.2, fill && fill.sid && +fill.sid[d] === k)));
      });
      if (ex.sets >= 2) {
        p.push(T(x0 + 3.2, g.setRowY + 1, 'ชุด', 2.7, { anchor: 'middle', weight: 700 }));
        g.set.forEach((c, k) => p.push(bub(c, g.rid, L[k], 2.2, fill && fill.set === k)));
      }
    } else if (!g.hz) {
      if (ex.idDigits) {
        const { x0, x1 } = g.idBox;
        p.push(`<rect x="${x0 - 1.2}" y="${bt}" width="${x1 - x0 + 2.4}" height="${bh}" rx="1.5" fill="none" stroke="#222" stroke-width="0.3"/>`);
        p.push(T((x0 + x1) / 2, bt + 3.9, 'เลขประจำตัวนักเรียน', 3, { anchor: 'middle', weight: 700, max: x1 - x0 }));
        g.id.forEach((col, d) => {
          const x = col[0].x;
          p.push(`<rect x="${x - 2.5}" y="${bt + 5.5}" width="5" height="5.6" fill="#fff" stroke="#444" stroke-width="0.25"/>`);
          if (fill && fill.sid) p.push(T(x, bt + 9.8, fill.sid[d] || '', 3.8, { anchor: 'middle', weight: 600 }));
          col.forEach((c, k) => p.push(bub(c, g.rid, k, 2.2, fill && fill.sid && +fill.sid[d] === k)));
        });
      }
      if (ex.sets >= 2) {
        const { x0, x1 } = g.setBox;
        p.push(`<rect x="${x0}" y="${bt}" width="${x1 - x0}" height="${bh}" rx="1.5" fill="none" stroke="#222" stroke-width="0.3"/>`);
        p.push(T((x0 + x1) / 2, bt + 3.9, 'ชุด', 3, { anchor: 'middle', weight: 700 }));
        g.set.forEach((c, k) => p.push(bub(c, g.rid, L[k], 2.2, fill && fill.set === k)));
      }
    }
    if (g.panel) {
      const x0 = g.panel.x0, w = 194 - x0, pc = g.panel.content;
      p.push(`<rect x="${x0}" y="${bt}" width="${w}" height="${bh}" rx="1.5" fill="#fafafa" stroke="#222" stroke-width="0.3"/>`);
      for (const it of pc.items) {
        if (it.t === 'title') p.push(T(x0 + 3, bt + it.y, 'คำชี้แจง', 3.1, { weight: 700 }));
        else if (it.t === 'line') p.push(T(x0 + 3, bt + it.y, it.ln, 2.9, { max: w - 6 }));
        else if (it.t === 'ex') {
          const ey = bt + it.y, c = (cx, inner) => `<circle cx="${cx}" cy="${ey - 1}" r="1.8" fill="#fff" stroke="#444" stroke-width="0.25"/>${inner}`;
          p.push(T(x0 + 3, ey, 'ตัวอย่างการฝน', 2.8, { weight: 600 }));
          p.push(T(x0 + 22, ey, 'ถูก', 2.8, { fill: '#0a7a3d', weight: 600 }), `<circle cx="${x0 + 28}" cy="${ey - 1}" r="1.8" fill="#111"/>`);
          p.push(T(x0 + 33, ey, 'ผิด', 2.8, { fill: '#b42318', weight: 600 }));
          p.push(c(x0 + 39.5, `<path d="M${x0 + 38.4} ${ey - 1} l0.8 1 l1.8 -2.2" stroke="#111" stroke-width="0.45" fill="none"/>`));
          p.push(c(x0 + 44.5, `<path d="M${x0 + 43.4} ${ey - 2.1} l2.2 2.2 M${x0 + 45.6} ${ey - 2.1} l-2.2 2.2" stroke="#111" stroke-width="0.45"/>`));
          p.push(c(x0 + 49.5, `<path d="M${x0 + 48.2} ${ey - 1} a1.3 1.3 0 0 1 2.6 0 z" fill="#111"/>`));
        } else if (it.t === 'score') {
          // ตารางคะแนน (ปรนัย | ข้อเขียน | รวม | ผู้ตรวจ) — ช่องล่างเว้นไว้ให้ครูเขียน
          const by = pc.h < bh - 2 ? bt + bh - 1.8 - it.h : bt + it.y, mc = totalPoints(ex), wt = writtenTotal(ex);
          const cols = [];
          if (sh.scoreBox) {
            if (wt) cols.push({ l: 'ปรนัย', s: 'เต็ม ' + mc }, { l: 'ข้อเขียน', s: 'เต็ม ' + wt }, { l: 'รวม', s: 'เต็ม ' + +(mc + wt).toFixed(2), b: true });
            else cols.push({ l: 'คะแนนที่ได้', s: 'เต็ม ' + mc, b: true });
          }
          if (sh.grader) cols.push({ l: 'ผู้ตรวจ', s: 'ลงชื่อ', g: true });
          const tx = x0 + 3, tw = w - 6, nScore = cols.filter((c) => !c.g).length;
          const scoreW = sh.grader ? Math.min(19, (tw * 0.62) / Math.max(1, nScore)) : tw / Math.max(1, nScore);
          const gW = tw - scoreW * nScore, hh = 4.4;
          let cx = tx;
          for (const c of cols) {
            const cw = c.g ? gW : scoreW;
            p.push(`<rect x="${cx.toFixed(2)}" y="${by.toFixed(2)}" width="${cw.toFixed(2)}" height="${hh}" fill="#eef0f3" stroke="#444" stroke-width="0.25"/>`);
            p.push(`<rect x="${cx.toFixed(2)}" y="${(by + hh).toFixed(2)}" width="${cw.toFixed(2)}" height="${(it.h - hh).toFixed(2)}" fill="#fff" stroke="#444" stroke-width="${c.b ? 0.4 : 0.25}"/>`);
            p.push(T(cx + cw / 2, by + 3.05, c.l + (c.s ? ' (' + c.s.replace('เต็ม ', '') + ')' : ''), 2.5, { anchor: 'middle', weight: 700, max: cw - 1 }));
            if (c.g) p.push(dots(cx + 2, cx + cw - 2, by + it.h - 1.6));
            cx += cw;
          }
        }
      }
    }
  }
  // ปรนัย
  if (ex.mcTitle) p.push(T(16, g.mcTitleY, ex.mcTitle, 3.4, { weight: 700, max: 178 }));
  g.cols.forEach((col) => {
    for (let q = col.from; q < col.to; q += 10) {
      const y0 = g.first + (q % g.rows) * ROW_H - ROW_H / 2, rows = Math.min(5, col.to - q);
      p.push(`<rect x="${col.x + 1}" y="${y0.toFixed(2)}" width="${col.w - 3}" height="${(rows * ROW_H).toFixed(2)}" fill="#f2f3f5"/>`);
    }
    p.push(`<rect x="${col.x + 1}" y="${(g.mcTop + 0.4).toFixed(2)}" width="${col.w - 3}" height="${((col.to - col.from) * ROW_H + 3.6).toFixed(2)}" fill="none" stroke="#222" stroke-width="0.3" rx="1"/>`);
  });
  g.q.forEach((row, q) => {
    p.push(T(g.numX(q), row[0].y + 1.15, String(q + 1), 3.3, { anchor: 'end', weight: 700 }));
    const a = fill && fill.answers ? fill.answers[q] : null;
    row.forEach((c, k) => p.push(bub(c, g.rq, L[k], 2.6, a != null && a.includes(String(k)))));
  });
  // ข้อเขียนท้ายหน้า
  if (g.written) {
    const t = g.written.top;
    p.push(`<rect x="16" y="${t.toFixed(2)}" width="178" height="${g.written.h.toFixed(2)}" rx="1.5" fill="none" stroke="#222" stroke-width="0.3"/>`);
    p.push(T(19, t + 5.5, ex.written.title, 3.6, { weight: 700, max: 172 }));
    let y = t + 8;
    if (ex.written.scoreTable) { p.push(scoreTableSvg(ex, y)); y += SCORE_TABLE_H; }
    p.push(writtenItemsSvg(ex, 19, 172, y, g.written.extra));
  }
  p.push(T(105, 293.4, opt.footer || 'สร้างด้วย ตรวจไว · อย่าพับหรือขีดเขียนบริเวณสี่เหลี่ยมดำทั้งสี่มุม', 2.4, { anchor: 'middle', fill: '#888' }));
  p.push('</svg>');
  return p.join('');
}

// หน้า 2: ข้อเขียน (ไม่ต้องตรวจด้วยกล้อง)
export function renderWrittenPage(ex) {
  if (!wOn(ex) || ex.written.place !== 'page2') return '';
  const h = ex.header, p = [svgOpen()];
  let y = 18;
  if (h.show.school && h.school) { p.push(T(105, y + 3, h.school, 4.2, { anchor: 'middle', weight: 700, max: 170 })); y += 7; }
  p.push(T(105, y + 3, ex.written.title, 4.2, { anchor: 'middle', weight: 600, max: 170 })); y += 9;
  const labs = [...h.studentLabels.filter((x) => x)];
  if (ex.idDigits) labs.push('เลขประจำตัว');
  p.push(studentLineSvg(labs, y)); y += 4;
  p.push(`<line x1="16" y1="${y}" x2="194" y2="${y}" stroke="#222" stroke-width="0.35"/>`); y += 3;
  if (ex.written.scoreTable) { p.push(scoreTableSvg(ex, y)); y += SCORE_TABLE_H + 1; }
  p.push(writtenItemsSvg(ex, 16, 178, y));
  p.push(T(105, 290, ex.title + ' · ส่วนข้อเขียน', 2.4, { anchor: 'middle', fill: '#888' }));
  p.push('</svg>');
  return p.join('');
}
// ความสูงที่ใช้ในหน้า 2 (มม.) ไว้เตือนเมื่อเกินหน้า
export function writtenPageOverflow(ex) {
  if (!wOn(ex) || ex.written.place !== 'page2') return 0;
  let y = 18 + (ex.header.show.school ? 7 : 0) + 9 + 7 + (ex.written.scoreTable ? SCORE_TABLE_H + 1 : 0);
  y += writtenItemsLayout(ex, 178, 0).h;
  return Math.max(0, y - 285);
}

export function totalPoints(ex) {
  let t = 0;
  for (let q = 0; q < ex.n; q++) t += pointOf(ex, q);
  return +t.toFixed(2);
}
export const pointOf = (ex, q) => { const v = ex.points && ex.points[q]; return v === '' || v == null || isNaN(+v) ? 1 : +v; };

// ตรวจคะแนนจากสตริงคำตอบ ('0'..'4' = เลือก, '-' = ว่าง, '*' = ฝนหลายข้อ)
export function score(ex, ans, set = 0) {
  const key = (ex.keys && (ex.keys[set] || ex.keys[0])) || [];
  let s = 0, right = 0;
  const per = [];
  for (let q = 0; q < ex.n; q++) {
    const k = key[q] || '', a = (ans || '')[q] || '-';
    const ok = k === '*' ? true : !!k && a !== '-' && a !== '*' && k.includes(a);
    if (ok) { s += pointOf(ex, q); right++; }
    per.push(ok);
  }
  return { score: +s.toFixed(2), right, total: totalPoints(ex), per };
}
export const sumW = (w) => +(Array.isArray(w) ? w.reduce((s, v) => s + (+v || 0), 0) : 0).toFixed(2);
