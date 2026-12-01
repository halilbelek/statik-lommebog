// ===== SKITSER: input- og samlingsskitser som SVG (kun tal fra beregningen, ingen fremmed tekst) =====
const SVG = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" style="max-height:${h}px" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="none" stroke="currentColor" stroke-width="1.5">${body}</svg>`;
const sl = (x1, y1, x2, y2, e = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" ${e}/>`;
const st = (x, y, s, a = 'start', e = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" ${/fill=/.test(e) ? '' : 'fill="currentColor"'} stroke="none" ${e}>${String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</text>`;
const sr = (x, y, w, h, e = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(w, 0.5).toFixed(1)}" height="${Math.max(h, 0.5).toFixed(1)}" ${e}/>`;
const sc = (x, y, r, e = '') => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" ${e}/>`;
function sp(x1, y1, x2, y2, farve = 'currentColor') { // pil fra (x1,y1) til (x2,y2)
  const a = Math.atan2(y2 - y1, x2 - x1), k = 8;
  const p = [[x2, y2], [x2 - k * Math.cos(a - 0.4), y2 - k * Math.sin(a - 0.4)], [x2 - k * Math.cos(a + 0.4), y2 - k * Math.sin(a + 0.4)]];
  return sl(x1, y1, x2, y2, `stroke="${farve}"`) + `<polygon points="${p.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${farve}" stroke="none"/>`;
}
function sdh(x1, x2, y, s) { return sl(x1, y, x2, y, 'stroke-width="1"') + sl(x1, y - 5, x1, y + 5, 'stroke-width="1"') + sl(x2, y - 5, x2, y + 5, 'stroke-width="1"') + st((x1 + x2) / 2, y - 6, s, 'middle', 'font-size="12"'); }
function sdv(x, y1, y2, s, side = 1) { return sl(x, y1, x, y2, 'stroke-width="1"') + sl(x - 5, y1, x + 5, y1, 'stroke-width="1"') + sl(x - 5, y2, x + 5, y2, 'stroke-width="1"') + st(x + side * 8, (y1 + y2) / 2 + 4, s, side > 0 ? 'start' : 'end', 'font-size="12"'); }
const LAST = '#c0561a', HATCH = 'stroke-width="1"';
function understoet(x, y, t) {
  if (t === 'p') return `<polygon points="${x},${y} ${x - 9},${y + 15} ${x + 9},${y + 15}" />` + sl(x - 13, y + 15, x + 13, y + 15);
  if (t === 'r') return `<polygon points="${x},${y} ${x - 9},${y + 15} ${x + 9},${y + 15}" />` + sl(x - 13, y + 20, x + 13, y + 20);
  if (t === 'f' || t === 'fr') { const s = t === 'f' ? -1 : 1; let h = sl(x, y - 22, x, y + 22, 'stroke-width="2.5"'); for (let k = -20; k <= 20; k += 8) h += sl(x, y + k, x + s * 8, y + k + 8, HATCH); return h; }
  return '';
}

// ---------- Tværsnit ----------
function tvSnit(kind, d, x0, y0, box) {
  if (kind === 'I') {
    const s = box / Math.max(d.h, d.b), h = d.h * s, b = d.b * s, tf = Math.max(d.tf * s, 2), tw = Math.max(d.tw * s, 1.5), cx = x0 + box / 2, y = y0 + (box - h) / 2;
    return `<path d="M${cx - b / 2} ${y}h${b}v${tf}h${-(b - tw) / 2}v${h - 2 * tf}h${(b - tw) / 2}v${tf}h${-b}v${-tf}h${(b - tw) / 2}v${-(h - 2 * tf)}h${-(b - tw) / 2}z" fill="currentColor" fill-opacity=".12"/>` + st(cx, y0 + box + 18, d.navn, 'middle');
  }
  const s = box / Math.max(d.h, d.b), h = d.h * s, b = d.b * s, x = x0 + (box - b) / 2, y = y0 + (box - h) / 2;
  let g = sr(x, y, b, h, `fill="currentColor" fill-opacity="${kind === 'træ' ? '.08' : '.12'}"`);
  if (kind === 'træ') for (let k = 1; k < 4; k++) g += `<path d="M${x + 3} ${y + k * h / 4} q${b / 2} ${-h / 12} ${b - 6} 0" ${HATCH} opacity=".5"/>`;
  if (kind === 'beton') {
    const c = Math.max((d.c || 30) * s, 4), r = Math.max((d.dia || 16) * s / 2, 2.2);
    g += sr(x + c, y + c, b - 2 * c, h - 2 * c, 'stroke-width="1" stroke-dasharray="3 2"');
    const raek = (n, yy, rr) => { for (let k = 0; k < n; k++) g += sc(n === 1 ? x + b / 2 : x + c + rr + k * (b - 2 * c - 2 * rr) / (n - 1), yy, rr, 'fill="currentColor" stroke="none"'); };
    if (d.n) raek(d.n, y + h - c - r, r);
    if (d.nT) raek(d.nT, y + c + Math.max((d.diaT || 16) * s / 2, 2.2), Math.max((d.diaT || 16) * s / 2, 2.2));
    if (d.sider) { raek(d.sider, y + c + r, r); }
  }
  return g + st(x0 + box / 2, y0 + box + 18, d.navn, 'middle');
}

// ---------- Bjælke med statisk model ----------
function skitseBjaelke(i, snitTegning, lastTekst) {
  const geo = modelGeo(i.model || 'simpel', i.L), X0 = 50, X1 = 560, Y = 130, s = (X1 - X0) / (geo.fag * i.L);
  let g = sl(X0, Y, X1, Y, 'stroke-width="4"');
  const sup = geo.s.map((t, j) => (t === 'p' ? (j === 0 ? 'p' : 'r') : t === 'f' ? (j === 0 ? 'f' : 'fr') : ''));
  sup.forEach((t, j) => (g += understoet(X0 + j * i.L * s, Y, t)));
  for (let x = X0; x <= X1 + 0.1; x += (X1 - X0) / 16) g += sp(x, Y - 48, x, Y - 4, LAST);
  g += sl(X0, Y - 48, X1, Y - 48, `stroke="${LAST}"`) + st(X0, Y - 56, lastTekst, 'start', `fill="${LAST}"`);
  if (i.PG || i.PQ) { const xp = X0 + Math.min(i.xP, geo.fag * i.L) * s; g += sp(xp, Y - 100, xp, Y - 6, LAST) + st(xp + 6, Y - 88, `P = ${f(i.PG || 0)} + ${f(i.PQ || 0)} kN`, 'start', `fill="${LAST}"`); }
  for (let j = 0; j < geo.fag; j++) g += sdh(X0 + j * i.L * s, X0 + (j + 1) * i.L * s, Y + 48, `L = ${f(i.L, 2)} m`);
  return SVG(800, 230, g + snitTegning(610, 40, 150));
}
function linjeTekst(i) { const kat = KAT.find(k => k.id === i.kat); return `g = ${f(i.g, 2)} kN/m² · ${kat ? kat.navn.split(' ')[0] : ''} q = ${f(kat ? kat.q : 0, 1)} kN/m²${i.s ? ` · s = ${f(i.s, 2)} kN/m²` : ''} · opland ${f(i.opl, 2)} m`; }

// ---------- Søjle ----------
function skitseSoejle(i, N, snitTegning) {
  const x = 140, y1 = 50, y2 = 210;
  let g = sl(x, y1, x, y2, 'stroke-width="5"') + understoet(x, y2, 'p') + `<polygon points="${x},${y1} ${x - 9},${y1 - 14} ${x + 9},${y1 - 14}" />`;
  g += sp(x, 2, x, y1 - 16, LAST) + st(x + 12, 16, `N_Ed = ${f(N)} kN`, 'start', `fill="${LAST}"`);
  g += sdv(x - 70, y1, y2, `L = ${f(i.L, 2)} m`, -1);
  if (i.Ly != null) g += st(x + 30, 110, `L_cr,y = ${f(i.Ly, 2)} m`) + st(x + 30, 128, `L_cr,z = ${f(i.Lz, 2)} m`);
  if (i.l0 != null) g += st(x + 30, 110, `l0 = ${f(i.l0, 2)} m`) + st(x + 30, 128, `φ_ef = ${f(i.phi, 1)}${i.M0 ? ', M0 = ' + f(i.M0) + ' kNm' : ''}`);
  return SVG(800, 240, g + snitTegning(560, 40, 150));
}

// ---------- Væg ----------
function skitseVaeg(i, r) {
  const t = Math.max(i.t / 4, 22), x = 300, y1 = 70, y2 = 220;
  let g = sr(x, y1, t, y2 - y1, 'fill="currentColor" fill-opacity=".12"');
  if (i.ensidig) {
    const a = Math.min(i.a, i.t) / 4;
    g += sr(x - 220, y1 - 22, 220 + a, 22, 'fill="currentColor" fill-opacity=".06"') + st(x - 210, y1 - 28, 'dæk');
    const e = Math.max(i.t / 2 - i.a / 3, 0) / 4;
    g += sp(x + t / 2 - e, y1 - 60, x + t / 2 - e, y1 - 24, LAST) + sdh(x + t / 2 - e, x + t / 2, y1 + 18, `e = ${f(Math.max(i.t / 2 - i.a / 3, 0), 0)} mm`) + sdh(x, x + a, y1 - 30, `a = ${f(i.a, 0)}`);
  } else g += sp(x + t / 2, y1 - 50, x + t / 2, y1 - 4, LAST);
  g += sdv(x + t + 30, y1, y2, `h = ${f(i.h, 2)} m (β = ${f(i.beta, 2)})`) + sdh(x, x + t, y2 + 22, `t = ${f(i.t, 0)} mm`);
  g += st(x + t + 30, y1 - 40, i.armeret ? `Armeret, Ø${i.dn}/${i.sn} begge sider` : 'Uarmeret', 'start') + st(x + t + 30, y1 - 20, i.bet);
  return SVG(800, 260, g);
}

// ---------- Fundament ----------
function skitseFund(i) {
  const s = Math.min(240 / Math.max(i.B, 0.3), 140 / Math.max(i.D, 0.3)), B = i.B * s, D = i.D * s, cx = 300, yT = 90, x = cx - B / 2;
  let g = sl(60, yT, 560, yT, 'stroke-width="1"') + st(64, yT - 6, 'terræn', 'start', 'font-size="12"');
  g += sr(x, yT, B, D, 'fill="currentColor" fill-opacity=".12"') + sr(cx - 18, yT - 50, 36, 50 + 0.0001, 'fill="currentColor" fill-opacity=".06"');
  g += sp(cx, 6, cx, yT - 52, LAST) + st(cx + 10, 20, `G = ${f(i.G)}, Q = ${f(i.Q)}`, 'start', `fill="${LAST}"`);
  if (i.HG || i.HQ) g += sp(cx - 110, yT + 6, cx - 22, yT + 6, LAST) + st(cx - 112, yT - 4, `H = ${f(i.HG)} + ${f(i.HQ)}`, 'end', `fill="${LAST}"`);
  if (i.MG || i.MQ) g += `<path d="M${cx + 30} ${yT - 40} a24 24 0 1 1 0 30" stroke="${LAST}"/>` + st(cx + 60, yT - 30, `M = ${f(i.MG)} + ${f(i.MQ)}`, 'start', `fill="${LAST}"`);
  g += sdh(x, x + B, yT + D + 26, `B = ${f(i.B, 2)} m`) + sdv(x + B + 24, yT, yT + D, `D = ${f(i.D, 2)} m`);
  if (i.gv) g += sl(60, yT + D, 560, yT + D, 'stroke-dasharray="6 4" stroke="#2e6f8e"') + st(560, yT + D - 6, 'GV', 'end', 'fill="#2e6f8e"');
  const jord = [i.phi > 0 ? `φ'k = ${f(i.phi, 0)}°` : '', i.c > 0 ? `c'k = ${f(i.c, 0)} kPa` : '', i.cu > 0 ? `cu,k = ${f(i.cu, 0)} kPa` : '', `γ = ${f(i.gam, 0)} kN/m³`].filter(Boolean).join(' · ');
  g += st(600, yT + 40, jord, 'start') + st(600, yT + 60, i.form === 'stribe' ? 'Stribefundament (pr. m)' : `Punktfundament ${f(i.B, 2)} × ${f(i.Lf > 0 ? i.Lf : i.B, 2)} m`, 'start');
  return SVG(800, Math.max(200, yT + D + 50), g);
}

// ---------- Samlinger ----------
function skitseBolte(i) {
  const b = BOLT[i.str], cols = Math.ceil(i.n / i.raekker), p2 = Math.max(2.4 * b.d0, 60);
  const W = 2 * i.e1 + (i.raekker - 1) * i.p1, H = 2 * i.e2 + (cols - 1) * p2, s = Math.min(380 / W, 180 / H, 3);
  const x0 = 160, y0 = 30;
  let g = sr(x0, y0, W * s, H * s, 'fill="currentColor" fill-opacity=".08"'), k = 0;
  for (let c = 0; c < cols; c++) for (let r = 0; r < i.raekker && k < i.n; r++, k++) g += sc(x0 + (i.e1 + r * i.p1) * s, y0 + (i.e2 + c * p2) * s, Math.max(b.d0 * s / 2, 3), 'fill="currentColor" fill-opacity=".5"');
  g += sp(x0 + W * s + 70, y0 + H * s / 2, x0 + W * s + 10, y0 + H * s / 2, LAST) + st(x0 + W * s + 74, y0 + H * s / 2 + 4, `V = ${f(i.V)} kN`, 'start', `fill="${LAST}"`);
  if (i.N > 0) g += st(x0 + W * s + 74, y0 + H * s / 2 + 22, `N_t = ${f(i.N)} kN`, 'start', `fill="${LAST}"`);
  g += sdh(x0, x0 + i.e1 * s, y0 + H * s + 22, `e1 ${i.e1}`);
  if (i.raekker > 1) g += sdh(x0 + i.e1 * s, x0 + (i.e1 + i.p1) * s, y0 + H * s + 22, `p1 ${i.p1}`);
  g += sdv(x0 - 20, y0, y0 + i.e2 * s, `e2 ${i.e2}`, -1);
  g += st(x0, y0 + H * s + 52, `${i.n} × ${i.str} ${i.kl}, ${i.snit} snit · plade t = ${i.t} mm ${i.pl} · huldiameter d0 = ${b.d0} mm`);
  return SVG(800, Math.max(140, y0 + H * s + 64), g);
}
function skitseSvejs(i) {
  const a = Math.max(i.a * 3, 8), x = 180, y = 150;
  let g = sr(x - 120, y, 240, 18, 'fill="currentColor" fill-opacity=".1"') + sr(x - 7, y - 110, 14, 110, 'fill="currentColor" fill-opacity=".1"');
  g += `<polygon points="${x - 7},${y} ${x - 7 - a},${y} ${x - 7},${y - a}" fill="currentColor"/>`;
  if (i.n >= 2) g += `<polygon points="${x + 7},${y} ${x + 7 + a},${y} ${x + 7},${y - a}" fill="currentColor"/>`;
  g += st(x + 20 + a, y - a / 2, `a${i.a}`, 'start') + sp(x - 70, y - 60, x - 12, y - 60, LAST) + st(x - 74, y - 56, `F⊥ = ${f(i.Fp)} kN`, 'end', `fill="${LAST}"`);
  const X = 460, Lp = Math.min(260, i.L * 1.4);
  g += sr(X, 60, Lp + 40, 60, 'fill="currentColor" fill-opacity=".08"') + sl(X + 20, 90, X + 20 + Lp, 90, 'stroke-width="5" stroke-dasharray="2 3"');
  g += sp(X + 20, 136, X + 20 + Lp, 136, LAST) + st(X + 20 + Lp / 2, 156, `F∥ = ${f(i.Fl)} kN`, 'middle', `fill="${LAST}"`) + sdh(X + 20, X + 20 + Lp, 50, `L = ${i.L} mm`);
  g += st(60, 205, `${i.n} kantsøm a${i.a}, ${i.kval}${i.endeafslut ? ' (fuld længde)' : ' (L_eff = L − 2a)'}`);
  return SVG(800, 215, g);
}
function skitseAnkerBeton(i) {
  const c1 = i.c1 > 0 ? i.c1 : 150, c2 = i.c2 > 0 ? i.c2 : 150;
  const s = Math.min(1.1, 130 / (c1 + (i.nx - 1) * i.sx), 260 / ((i.ny - 1) * i.sy + c2)), ox = 60 + Math.min(c2 * s, 120), base = 205;
  let g = '';
  if (i.c1 > 0) g += sl(40, base, 420, base, 'stroke-width="2.5"') + st(424, base + 4, 'kant');
  if (i.c2 > 0) g += sl(ox - c2 * s, 20, ox - c2 * s, base, 'stroke-width="2.5"');
  for (let a = 0; a < i.nx; a++) for (let b = 0; b < i.ny; b++) g += sc(ox + b * i.sy * s, base - (c1 + a * i.sx) * s, 6, 'fill="currentColor"');
  if (i.c1 > 0) g += sdv(ox - 24, base - c1 * s, base, `c1 ${i.c1}`, -1);
  if (i.c2 > 0) g += sdh(ox - c2 * s, ox, base - c1 * s - 16, `c2 ${i.c2}`);
  if (i.ny > 1) g += sdh(ox, ox + i.sy * s, base + 22, `s_y ${i.sy}`);
  if (i.nx > 1) g += sdv(ox + (i.ny - 1) * i.sy * s + 26, base - (c1 + i.sx) * s, base - c1 * s, `s_x ${i.sx}`);
  if (i.V > 0) g += sp(ox + (i.ny - 1) * i.sy * s + 120, base - c1 * s - 40, ox + (i.ny - 1) * i.sy * s + 120, base - c1 * s, LAST) + st(ox + (i.ny - 1) * i.sy * s + 128, base - c1 * s - 30, `V = ${f(i.V)} kN`, 'start', `fill="${LAST}"`);
  const X = 560, h = 130, hef = Math.min(i.hef / Math.max(i.h, 1), 0.95) * h;
  g += sr(X, 60, 200, h, 'fill="currentColor" fill-opacity=".1"') + sl(X + 100, 60, X + 100, 60 + hef, 'stroke-width="4"') + sp(X + 100, 56, X + 100, 14, LAST) + st(X + 108, 24, `N = ${f(i.N)} kN`, 'start', `fill="${LAST}"`);
  g += sdv(X + 130, 60, 60 + hef, `h_ef ${i.hef}`) + sdv(X - 14, 60, 60 + h, `h ${i.h}`, -1);
  g += st(560, 214, `${i.type === 'klaebe' ? 'Klæbeanker ' + i.stang + ' ' + i.skl : 'Betonskrue d ' + i.d} · ${i.bet} ${i.revnet ? 'revnet' : 'urevnet'}`);
  return SVG(800, 225, g);
}
function skitseAnkerMur(i) {
  let g = '';
  for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) g += sr(60 + k * 66 - (r % 2) * 33, 30 + r * 30, 62, 26, 'stroke-width="1" fill="currentColor" fill-opacity=".05"');
  for (let k = 0; k < Math.min(i.n, 6); k++) g += sc(110 + k * 60, 105, 6, 'fill="currentColor"');
  g += sp(560, 105, 500, 105, LAST) + st(566, 100, `N = ${f(i.N, 2)} kN`, 'start', `fill="${LAST}"`) + sp(520, 60, 520, 96, LAST) + st(530, 60, `V = ${f(i.V, 2)} kN`, 'start', `fill="${LAST}"`);
  g += st(60, 205, `${i.n} ankre i ${i.sten}${i.proeve ? ' – bæreevne fra prøvning' : ' – N_Rk = ' + f(i.NRk, 2) + ' kN (ETA)'}`);
  return SVG(800, 215, g);
}
function skitseTraeSamling(i) {
  const s = 1.2, t1 = i.t1 * s, t2 = i.t2 * s, x = 60, y = 60;
  let g = sr(x, y, 300, t1, 'fill="currentColor" fill-opacity=".1"') + sr(x + 60, y + t1, 300, t2 + 20, 'fill="currentColor" fill-opacity=".05"');
  for (let k = 0; k < Math.min(i.n, 6); k++) g += sl(x + 90 + k * 36, y - 6, x + 90 + k * 36, y + t1 + t2, 'stroke-width="3"');
  g += sp(x + 300, y + t1 / 2, x + 360, y + t1 / 2, LAST) + sp(x + 60, y + t1 + t2 / 2, x + 10, y + t1 + t2 / 2, LAST) + st(x + 364, y + t1 / 2 + 4, `F = ${f(i.F)} kN`, 'start', `fill="${LAST}"`);
  g += sdv(x - 12, y, y + t1, `t1 ${i.t1}`, -1) + sdv(x + 380, y + t1, y + t1 + t2, `t2 ${i.t2}`);
  if (i.n > 1) g += sdh(x + 90, x + 126, y - 14, `a1 ${i.a1}`);
  g += st(x, y + t1 + t2 + 50, `${i.raekker} rækker × ${i.n} ${i.type === 'bolt' ? 'bolte M' + i.d : (i.type === 'skrue' ? 'skruer d_ef ' : 'søm d ') + i.d + ' mm'} · ${i.mat} · ${i.varig}`);
  return SVG(800, Math.max(200, y + t1 + t2 + 62), g);
}

// ---------- Fordeler ----------
function skitse(key, i, r) {
  try {
    if (r && r.svg) return r.svg;
    switch (key) {
      case 'stal-bjaelke': { const p = snit(i.serie, i.prof); return skitseBjaelke(i, (x, y, b) => tvSnit('I', { ...p, navn: p.navn + ' ' + i.kval }, x, y, b), linjeTekst(i)); }
      case 'trae-bjaelke': return skitseBjaelke(i, (x, y, b) => tvSnit('træ', { b: i.b, h: i.h, navn: `${i.b}×${i.h} ${i.mat}` }, x, y, b), linjeTekst(i));
      case 'beton-bjaelke': return skitseBjaelke(i, (x, y, b) => tvSnit('beton', { b: i.b, h: i.h, c: i.c, n: i.n, dia: +i.dia, nT: i.model === 'simpel' ? 0 : i.nT, diaT: +i.diaT, navn: `${i.b}×${i.h} ${i.bet}` }, x, y, b), linjeTekst(i));
      case 'praefab': { const p = pfListe(i.serie)[i.prof], spc = i.serie.startsWith('Spæncom'); return skitseBjaelke({ ...i, model: 'simpel' }, (x, y, b) => tvSnit('beton', { b: spc ? p[2] * 10 : p[2], h: spc ? p[1] * 10 : p[1], navn: p[0] }, x, y, b), linjeTekst(i)); }
      case 'stal-soejle': { const p = snit(i.serie, i.prof); return skitseSoejle(i, r.N, (x, y, b) => tvSnit('I', { ...p, navn: p.navn + ' ' + i.kval }, x, y, b)); }
      case 'trae-soejle': return skitseSoejle(i, r.N, (x, y, b) => tvSnit('træ', { b: i.b, h: i.h, navn: `${i.b}×${i.h} ${i.mat}` }, x, y, b));
      case 'beton-soejle': return skitseSoejle(i, r.N, (x, y, b) => tvSnit('beton', { b: i.b, h: i.h, c: i.c, dia: +i.dia, n: i.npr, nT: i.npr, diaT: +i.dia, navn: `${i.b}×${i.h} ${i.bet}, ${2 * i.npr}Ø${i.dia}` }, x, y, b));
      case 'beton-vaeg': return skitseVaeg(i, r);
      case 'fund': return skitseFund(i);
      case 'stal-bolte': return skitseBolte({ ...i, snit: +i.snit });
      case 'svejs': return skitseSvejs(i);
      case 'anker-beton': return skitseAnkerBeton(i);
      case 'anker-mur': return skitseAnkerMur(i);
      case 'trae-samling': return skitseTraeSamling(i);
    }
  } catch (e) { return ''; }
  return '';
}
