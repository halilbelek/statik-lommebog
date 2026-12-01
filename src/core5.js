// ===== KERNE DEL 5: bjælker med statiske modeller (FEM) og taggitre i stål =====

// ---------- Lineær løser (Gauss med pivotering) ----------
function loes(K, F) {
  const n = F.length, A = K.map((r, i) => [...r, F[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) throw new Error('singulær');
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = c + 1; r < n; r++) { const k = A[r][c] / A[c][c]; if (k) for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = A[r][n]; for (let j = r + 1; j < n; j++) s -= A[r][j] * x[j]; x[r] = s / A[r][r]; }
  return x;
}

// ---------- Statiske modeller ----------
const MODELLER = [
  ['simpel', 'Simpelt understøttet'], ['fastsimpel', 'Indspændt – simpelt'], ['indsp', 'Indspændt i begge ender'],
  ['konsol', 'Udkraget (konsol)'], ['kont2', 'Kontinuert, 2 lige fag'], ['kont3', 'Kontinuert, 3 lige fag'],
];
function modelGeo(model, L) {
  const fag = model === 'kont2' ? 2 : model === 'kont3' ? 3 : 1;
  // understøtning pr. fagknude: 'p' simpel, 'f' indspændt, 'o' fri
  const s = { simpel: ['p', 'p'], fastsimpel: ['f', 'p'], indsp: ['f', 'f'], konsol: ['f', 'o'], kont2: ['p', 'p', 'p'], kont3: ['p', 'p', 'p', 'p'] }[model];
  return { fag, L, s };
}

// Analyse af én lastsituation: q[fag] kN/m (nedad), P kN i x (m fra venstre ende); EI i kNm²
function bjaelkeFEM(model, L, q, P, xP, EI) {
  const g = modelGeo(model, L), ne = 24, nE = g.fag * ne, nN = nE + 1, le = L / ne;
  const K = Array.from({ length: 2 * nN }, () => new Array(2 * nN).fill(0)), F = new Array(2 * nN).fill(0);
  const k = EI / le ** 3, ke = [[12, 6 * le, -12, 6 * le], [6 * le, 4 * le * le, -6 * le, 2 * le * le], [-12, -6 * le, 12, -6 * le], [6 * le, 2 * le * le, -6 * le, 4 * le * le]].map(r => r.map(v => v * k));
  for (let e = 0; e < nE; e++) {
    const d = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3], qe = q[Math.floor(e / ne)];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K[d[i]][d[j]] += ke[i][j];
    const fe = [qe * le / 2, qe * le * le / 12, qe * le / 2, -qe * le * le / 12];
    for (let i = 0; i < 4; i++) F[d[i]] += fe[i];
  }
  const nP = Math.min(nN - 1, Math.max(0, Math.round(xP / le)));
  if (P) F[2 * nP] += P;
  const fast = new Set();
  g.s.forEach((t, j) => { const n = j * ne; if (t !== 'o') fast.add(2 * n); if (t === 'f') fast.add(2 * n + 1); });
  const fri = [...Array(2 * nN).keys()].filter(i => !fast.has(i));
  const u = new Array(2 * nN).fill(0), x = loes(fri.map(i => fri.map(j => K[i][j])), fri.map(i => F[i]));
  fri.forEach((i, k2) => (u[i] = x[k2]));
  let Mp = 0, Mn = 0, V = 0;
  const w = [];
  for (let e = 0; e < nE; e++) {
    const d = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3], qe = q[Math.floor(e / ne)];
    const fe = [qe * le / 2, qe * le * le / 12, qe * le / 2, -qe * le * le / 12];
    const Fe = ke.map((r, i) => r.reduce((s, v, j) => s + v * u[d[j]], 0) - fe[i]);
    const M1 = Fe[1], M2 = -Fe[3], Mm = (M1 + M2) / 2 + qe * le * le / 8;
    for (const m of [M1, M2, Mm]) { Mp = Math.max(Mp, m); Mn = Math.min(Mn, m); }
    V = Math.max(V, Math.abs(Fe[0]), Math.abs(Fe[2]));
  }
  for (let j = 0; j < g.fag; j++) { let m = 0; for (let n = j * ne; n <= (j + 1) * ne; n++) m = Math.max(m, Math.abs(u[2 * n])); w.push(m); }
  return { Mp, Mn, V, w }; // w i m (EI i kNm², laster kN)
}

// Kombinationer og mønsterbelastning; returnerer liste af lastsituationer
function bjaelkeLaster(inp, egen) {
  const kfi = KFI[inp.cc], ll = linjelast(inp, egen), kat = ll.kat;
  const fag = modelGeo(inp.model, inp.L).fag;
  const psiS = kat.id === 'E' ? 0.6 : 0.3, kQ = kat.id === 'E' ? 0.7 : 0.8;
  const komb = [{ navn: 'K1', fG: 1.2 * kfi, fQ: 0, fS: 0, kmod: 0.6 }];
  if (ll.qk > 0 || ll.sk > 0 || inp.PQ > 0) komb.push({ navn: 'K2 nyttelast dom.', fG: kfi, fQ: 1.5 * kfi, fS: 1.5 * psiS * kfi, kmod: ll.sk > 0 ? 0.9 : kQ });
  if (ll.sk > 0) komb.push({ navn: 'K2 sne dom.', fG: kfi, fQ: 1.5 * kat.psi0 * kfi, fS: 1.5 * kfi, kmod: 0.9 });
  const mønstre = [];
  for (let m = 1; m < 1 << fag; m++) mønstre.push([...Array(fag).keys()].map(j => !!(m >> j & 1)));
  const fagP = Math.min(fag - 1, Math.floor(inp.xP / inp.L));
  const sit = [];
  for (const k of komb) for (const mo of (k.fQ || k.fS ? mønstre : [mønstre[mønstre.length - 1]])) {
    sit.push({ ...k, mo, q: mo.map(b => k.fG * ll.gk + (b ? k.fQ * ll.qk + k.fS * ll.sk : 0)), P: k.fG * inp.PG + (mo[fagP] ? k.fQ * inp.PQ : 0) });
  }
  return { ll, sit, fag, xP: inp.xP };
}
function bjaelkeEnvelope(inp, egen, EI) {
  const B = bjaelkeLaster(inp, egen), res = [];
  for (const s of B.sit) res.push({ ...s, ...bjaelkeFEM(inp.model, inp.L, s.q, s.P, inp.xP, EI) });
  // anvendelse: karakteristisk variabel last, værste mønster; samt egenlast
  let wV = new Array(B.fag).fill(0);
  for (let m = 1; m < 1 << B.fag; m++) {
    const mo = [...Array(B.fag).keys()].map(j => !!(m >> j & 1));
    const qv = mo.map(b => (b ? (inp.tag ? B.ll.sk : B.ll.qk) : 0));
    const r = bjaelkeFEM(inp.model, inp.L, qv, mo[Math.min(B.fag - 1, Math.floor(inp.xP / inp.L))] ? inp.PQ : 0, inp.xP, EI);
    wV = wV.map((v, j) => Math.max(v, r.w[j]));
  }
  const wG = bjaelkeFEM(inp.model, inp.L, new Array(B.fag).fill(B.ll.gk), inp.PG, inp.xP, EI).w;
  const grL = inp.model === 'konsol' ? 2 * inp.L : inp.L; // udkragning: 2L/400 osv.
  return { B, res, wV, wG, grL, Mmax: Math.max(...res.map(r => Math.max(r.Mp, -r.Mn))), Mp: Math.max(...res.map(r => r.Mp)), Mn: Math.min(...res.map(r => r.Mn)), V: Math.max(...res.map(r => r.V)) };
}
const modelNavn = m => MODELLER.find(x => x[0] === m)[1].toLowerCase();

// ---------- STÅLBJÆLKE med statisk model ----------
function staalbjaelke(inp) {
  const p = snit(inp.serie, inp.prof);
  const fy = fyOf(inp.kval, p.tf), kl = klasse(p, fy, false);
  const W = kl <= 2 ? p.Wpl : p.Wel;
  const EI = E * p.Iy / 1e9;
  const env = bjaelkeEnvelope(inp, p.m * 9.81e-3, EI);
  const M = env.Mmax, V = env.V;
  const McRd = W * fy / GM.M0 / 1e6, VplRd = p.Av * fy / Math.sqrt(3) / GM.M0 / 1e3;
  const res = [
    { navn: 'Bøjning', u: M / McRd, tekst: `M_Ed = ${f(env.Mp)} / ${f(env.Mn)} kNm (felt/støtte) ≤ M_c,Rd = ${f(McRd)} kNm`, ref: 'EC3 6.2.5' },
    { navn: 'Forskydning', u: V / VplRd, tekst: `V_Ed = ${f(V)} kN ≤ V_pl,Rd = ${f(VplRd)} kN` + (V > 0.5 * VplRd ? ' — over 50 %: M–V samspil skal eftervises' : ''), ref: 'EC3 6.2.6' },
  ];
  if (!inp.fastholdt) {
    const simpel = inp.model === 'simpel';
    const Lc = (inp.Lk > 0 ? inp.Lk : inp.model === 'konsol' ? 2 * inp.L : inp.L) * 1000;
    const C1 = simpel ? 1.13 : 1.0, C2 = 0.454, zg = inp.overflange ? p.h / 2 : 0;
    const Mcr = C1 * Math.PI ** 2 * E * p.Iz / Lc ** 2 * (Math.sqrt(p.Iw / p.Iz + Lc ** 2 * G * p.It / (Math.PI ** 2 * E * p.Iz) + (C2 * zg) ** 2) - C2 * zg) / 1e6;
    const lam = Math.sqrt(W * fy / 1e6 / Mcr), c = chi(lam, p.h / p.b <= 2 ? 0.34 : 0.49, 0.4, 0.75);
    const MbRd = c * W * fy / GM.M1 / 1e6;
    res.push({ navn: 'Kipning', u: M / MbRd, tekst: `L_cr = ${f(Lc / 1000, 2)} m, C1 = ${f(C1, 2)}${simpel ? '' : ' (konservativt)'}, M_cr = ${f(Mcr)} kNm, χ_LT = ${f(c, 2)} → M_b,Rd = ${f(MbRd)} kNm`, ref: 'EC3 6.3.2.3' });
  }
  const gr = env.grL * 1000 / (inp.tag ? 200 : 400), wv = Math.max(...env.wV) * 1000;
  res.push({ navn: 'Nedbøjning', u: wv / gr, tekst: `w (variabel) = ${f(wv, 1)} mm ≤ ${inp.model === 'konsol' ? '2L' : 'L'}/${inp.tag ? 200 : 400} = ${f(gr, 1)} mm; w (egenlast) = ${f(Math.max(...env.wG) * 1000, 1)} mm`, ref: 'EC3 7.2 DK NA' });
  if (kl === 4) res.push({ navn: 'Tværsnitsklasse 4', u: 9, tekst: 'Klasse 4 er ikke dækket', ref: 'EC3 5.5' });
  return { res, adv: punktAdv(inp), u: Math.max(...res.map(r => r.u)), what: `${p.navn} ${inp.kval}, ${modelNavn(inp.model)}, L = ${f(inp.L, 2)} m`,
    mel: [['Statisk model', modelNavn(inp.model) + (env.B.fag > 1 ? `, ${env.B.fag} × ${f(inp.L, 2)} m med mønsterbelastning` : '')], ['M_Ed felt / støtte', `${f(env.Mp)} / ${f(env.Mn)} kNm`], ['V_Ed', f(V) + ' kN'], ['g_k / q_k / s_k', `${f(env.B.ll.gk, 2)} / ${f(env.B.ll.qk, 2)} / ${f(env.B.ll.sk, 2)} kN/m (inkl. profil)`], ['Klasse / f_y', `${kl} / ${fy} MPa`], ['W_pl,y / I_y', `${f(p.Wpl / 1e3, 0)} cm³ / ${f(p.Iy / 1e4, 0)} cm⁴`]] };
}
function punktAdv(inp) {
  const a = [];
  if (inp.PG || inp.PQ) a.push(`punktlast placeret i nærmeste beregningsknude (fagspænd/24)`);
  if (inp.xP > modelGeo(inp.model, inp.L).fag * inp.L) a.push('punktlastens placering ligger uden for bjælken');
  return a;
}

// ---------- TRÆBJÆLKE med statisk model ----------
function traebjaelke2(inp) {
  const m = TRAE[inp.mat], gM = gMtrae(m), b = inp.b, h = inp.h;
  const EI = m.E0 * b * h ** 3 / 12 / 1e9;
  const env = bjaelkeEnvelope(inp, b * h * 1e-6 * (m.lim ? 4.5 : 4.2), EI);
  const W = b * h * h / 6;
  const kh = m.lim ? Math.min(Math.max((600 / h) ** 0.1, 1), 1.1) : Math.min(Math.max((150 / h) ** 0.2, 1), 1.3);
  let kcrit = 1;
  if (!inp.fastholdt) {
    const lef = (inp.Lk > 0 ? inp.Lk : inp.model === 'konsol' ? 2 * inp.L : inp.L) * 900 + (inp.overflange ? 2 * h : 0);
    const lr = Math.sqrt(m.fm / (0.78 * b * b * m.E05 / (h * lef)));
    kcrit = lr <= 0.75 ? 1 : lr <= 1.4 ? 1.56 - 0.75 * lr : 1 / lr ** 2;
  }
  const st = env.res.reduce((a, c) => (Math.max(c.Mp, -c.Mn) / c.kmod > Math.max(a.Mp, -a.Mn) / a.kmod ? c : a));
  const sv = env.res.reduce((a, c) => (c.V / c.kmod > a.V / a.kmod ? c : a));
  const Ms = Math.max(st.Mp, -st.Mn), sig = Ms * 1e6 / W, fmd = kh * st.kmod * m.fm / gM;
  const tau = 1.5 * sv.V * 1e3 / (b * h), fvd = sv.kmod * m.fv / gM;
  const kdef = KDEF[inp.ak], psi2 = PSI2[env.B.ll.kat.id];
  const gr = env.grL * 1000 / 400;
  const wG = Math.max(...env.wG) * 1000 * (1 + kdef), wQ = Math.max(...env.wV) * 1000 * (inp.tag ? 1 : 1 + psi2 * kdef);
  const res = [
    { navn: inp.fastholdt ? 'Bøjning' : 'Bøjning + kipning', u: sig / (kcrit * fmd), tekst: `σ_m = ${f(sig, 2)} MPa ≤ ${kcrit < 1 ? 'k_crit·' : ''}f_m,d = ${f(kcrit * fmd, 2)} MPa (${st.navn}, k_mod = ${f(st.kmod, 2)})`, ref: 'EC5 6.1.6 / 6.3.3' },
    { navn: 'Forskydning', u: tau / fvd, tekst: `τ = ${f(tau, 2)} MPa ≤ f_v,d = ${f(fvd, 2)} MPa`, ref: 'EC5 6.1.7' },
    { navn: 'Nedbøjning, egenlast', u: wG / gr, tekst: `w_fin,G = ${f(wG, 1)} mm ≤ ${f(gr, 1)} mm`, ref: 'EC5 7.2 DK NA' },
    { navn: inp.tag ? 'Nedbøjning, sne' : 'Nedbøjning, nyttelast', u: wQ / gr, tekst: `w = ${f(wQ, 1)} mm ≤ ${f(gr, 1)} mm`, ref: 'EC5 7.2 DK NA' },
  ];
  return { res, adv: punktAdv(inp), u: Math.max(...res.map(r => r.u)), what: `${b}×${h} ${inp.mat}, ${modelNavn(inp.model)}, L = ${f(inp.L, 2)} m`,
    mel: [['M_Ed felt / støtte', `${f(env.Mp)} / ${f(env.Mn)} kNm`], ['V_Ed', f(env.V) + ' kN'], ['Styrende for bøjning', st.navn], ['k_h / k_crit', `${f(kh, 2)} / ${f(kcrit, 2)}`], ['γ_M', f(gM, 2)]] };
}

// ---------- BETONBJÆLKE med statisk model ----------
function betonbjaelke2(inp) {
  const kfi = KFI[inp.cc], fck = FCK[inp.bet], fcd = fck / GC, fyd = inp.fyk / GS;
  const b = inp.b, h = inp.h;
  const dB = h - inp.c - inp.dbo - inp.dia / 2, dT = h - inp.c - inp.dbo - inp.diaT / 2;
  const EI = 30000 * b * h ** 3 / 12 / 1e9 * 0.5; // skønnet revnet stivhed, kun til fordeling
  const env = bjaelkeEnvelope(inp, 25 * b * h * 1e-6, EI);
  const mrd = (n, dia, d) => { const As = n * Math.PI * dia * dia / 4, x = As * fyd / (0.8 * b * fcd); return { As, x, M: As * fyd * (d - 0.4 * x) / 1e6 }; };
  const Bt = mrd(inp.n, inp.dia, dB), Tp = mrd(inp.nT, inp.diaT, dT);
  const res = [{ navn: 'Bøjning, felt (bund)', u: env.Mp / Bt.M, tekst: `M_Ed = ${f(env.Mp)} kNm ≤ M_Rd = ${f(Bt.M)} kNm (${inp.n}Ø${inp.dia})`, ref: 'EC2 6.1' }];
  if (env.Mn < -1e-6) res.push({ navn: 'Bøjning, støtte (top)', u: Tp.M > 0 ? -env.Mn / Tp.M : 9, tekst: `M_Ed = ${f(-env.Mn)} kNm ≤ M_Rd = ${f(Tp.M)} kNm (${inp.nT}Ø${inp.diaT})`, ref: 'EC2 6.1' });
  const d = Math.min(dB, dT), rho = Math.min(Math.min(Bt.As, Tp.As || Bt.As) / (b * d), 0.02);
  const kk = Math.min(1 + Math.sqrt(200 / d), 2);
  const VRdc = Math.max(0.18 / GC * kk * (100 * rho * fck) ** (1 / 3), 0.051 / GC * kk ** 1.5 * Math.sqrt(fck)) * b * d / 1e3;
  const z = 0.9 * d, fywd = inp.fyk / GS, Asw = inp.dbo > 0 ? 2 * Math.PI * inp.dbo ** 2 / 4 : 0;
  const VRds = Asw ? Asw / inp.sb * z * fywd * 2.5 / 1e3 : 0, VRdmax = b * z * 0.6 * (1 - fck / 250) * fcd / 2.9 / 1e3;
  const VRd = Math.min(Math.max(VRdc, VRds), VRdmax);
  res.push({ navn: 'Forskydning', u: env.V / VRd, tekst: `V_Ed = ${f(env.V)} kN; V_Rd,c = ${f(VRdc)}, V_Rd,s = ${f(VRds)}, V_Rd,max = ${f(VRdmax)} kN`, ref: 'EC2 6.2' });
  const K = { simpel: 1, fastsimpel: 1.3, indsp: 1.5, konsol: 0.4, kont2: 1.3, kont3: 1.3 }[inp.model];
  const mu = env.Mp * 1e6 / (b * dB * dB * fcd), Asreq = (1 - Math.sqrt(Math.max(1 - 2 * mu, 0))) * b * dB * fcd / fyd;
  const r0 = Math.sqrt(fck) * 1e-3, rr = Math.max(Asreq / (b * dB), 1e-6);
  let ld = K * (rr <= r0 ? 11 + 1.5 * Math.sqrt(fck) * r0 / rr + 3.2 * Math.sqrt(fck) * (r0 / rr - 1) ** 1.5 : 11 + 1.5 * Math.sqrt(fck) * r0 / rr);
  ld *= Math.min(1.5, (500 / inp.fyk) * Bt.As / Math.max(Asreq, 1));
  if (inp.L > 7 && inp.model !== 'konsol') ld *= 7 / inp.L;
  res.push({ navn: 'Nedbøjning (L/d)', u: (inp.L * 1000 / dB) / ld, tekst: `L/d = ${f(inp.L * 1000 / dB, 1)} ≤ ${f(ld, 1)} (K = ${K})`, ref: 'EC2 7.4.2' });
  const adv = punktAdv(inp);
  if (env.B.fag > 1 || inp.model !== 'simpel') adv.push('momentfordeling regnet lineært elastisk med konstant stivhed (ingen omlejring)');
  return { res, adv, u: Math.max(...res.map(r => r.u)), what: `${b}×${h} ${inp.bet}, ${modelNavn(inp.model)}, L = ${f(inp.L, 2)} m`,
    mel: [['M_Ed felt / støtte', `${f(env.Mp)} / ${f(env.Mn)} kNm`], ['V_Ed', f(env.V) + ' kN'], ['d bund / top', `${f(dB, 0)} / ${f(dT, 0)} mm`], ['Nødv. A_s felt', f(Asreq, 0) + ' mm²']] };
}

// ---------- TAGGITTER I STÅL (stangsystem, SHS/RHS) ----------
function gitterGeo(inp) {
  const n = Math.max(2, Math.round(inp.fag / 2) * 2), L = inp.L, d = L / n;
  const N = [], S = [], add = (x, y) => (N.push([x, y]), N.length - 1);
  const B = [...Array(n + 1).keys()].map(i => add(i * d, 0));
  let T;
  if (inp.type === 'warren') {
    T = [...Array(n).keys()].map(i => add((i + 0.5) * d, inp.h));
    for (let i = 0; i < n; i++) { S.push([B[i], B[i + 1], 'ug']); S.push([B[i], T[i], 'di']); S.push([T[i], B[i + 1], 'di']); }
    for (let i = 0; i < n - 1; i++) S.push([T[i], T[i + 1], 'og']);
  } else {
    const hy = i => inp.type === 'pratt' ? inp.h : inp.he + (inp.h - inp.he) * (1 - Math.abs(2 * i / n - 1));
    T = [...Array(n + 1).keys()].map(i => (hy(i) < 0.01 ? B[i] : add(i * d, hy(i))));
    for (let i = 0; i < n; i++) {
      S.push([B[i], B[i + 1], 'ug']); S.push([T[i], T[i + 1], 'og']);
      const di = i < n / 2 ? [T[i], B[i + 1]] : [B[i], T[i + 1]];
      if (di[0] !== di[1] && !(di[0] === B[i] && di[1] === B[i + 1])) S.push([...di, 'di']);
    }
    for (let i = 0; i <= n; i++) if (T[i] !== B[i]) S.push([B[i], T[i], 'lo']);
  }
  const top = inp.type === 'warren' ? T.map(t => [t, d]) : T.map((t, i) => [t, i === 0 || i === n ? d / 2 : d]);
  const bund = B.map((t, i) => [t, i === 0 || i === n ? d / 2 : d]);
  return { N, S, top, bund, sup: [B[0], B[n]], n, d };
}
function gitterAnalyse(geo, A, last) { // A[gruppe] mm², last: [node, Fy kN nedad]
  const nd = geo.N.length, K = Array.from({ length: 2 * nd }, () => new Array(2 * nd).fill(0)), F = new Array(2 * nd).fill(0);
  const stang = geo.S.map(([i, j, g]) => { const [x1, y1] = geo.N[i], [x2, y2] = geo.N[j], l = Math.hypot(x2 - x1, y2 - y1); return { i, j, g, l, c: (x2 - x1) / l, s: (y2 - y1) / l }; });
  for (const s of stang) {
    const k = E * A[s.g] / (s.l * 1000) / 1000; // kN/mm
    const v = [-s.c, -s.s, s.c, s.s], d = [2 * s.i, 2 * s.i + 1, 2 * s.j, 2 * s.j + 1];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) K[d[a]][d[b]] += k * v[a] * v[b];
  }
  for (const [n, P] of last) F[2 * n + 1] -= P;
  const fast = new Set([2 * geo.sup[0], 2 * geo.sup[0] + 1, 2 * geo.sup[1] + 1]);
  const fri = [...Array(2 * nd).keys()].filter(i => !fast.has(i));
  const u = new Array(2 * nd).fill(0), x = loes(fri.map(i => fri.map(j => K[i][j])), fri.map(i => F[i]));
  fri.forEach((i, k) => (u[i] = x[k]));
  const Ns = stang.map(s => E * A[s.g] / (s.l * 1000) / 1000 * ((u[2 * s.j] - u[2 * s.i]) * s.c + (u[2 * s.j + 1] - u[2 * s.i + 1]) * s.s));
  return { stang, Ns, u };
}
const RORF = navn => ROR.find(r => r[0] === navn);
function gitter(inp) {
  const kfi = KFI[inp.cc], geo = gitterGeo(inp);
  const prof = { og: RORF(inp.og), ug: RORF(inp.ug), di: RORF(inp.di), lo: RORF(inp.lo) };
  const A = Object.fromEntries(Object.entries(prof).map(([k, r]) => [k, r[5] * 100]));
  const fy = fyOf(inp.kval, 0), eps = Math.sqrt(235 / fy), l1 = Math.PI * Math.sqrt(E / fy);
  // laster pr. knude (karakteristisk)
  const stang0 = geo.S.map(([i, j, g]) => ({ i, j, g, l: Math.hypot(geo.N[j][0] - geo.N[i][0], geo.N[j][1] - geo.N[i][1]) }));
  const egen = new Array(geo.N.length).fill(0);
  for (const s of stang0) { const w = prof[s.g][4] * 9.81e-3 * s.l / 2; egen[s.i] += w; egen[s.j] += w; }
  const Gl = [], Sl = [];
  geo.top.forEach(([n, t]) => { Gl.push([n, inp.g * t * inp.a]); Sl.push([n, inp.s * t * inp.a]); });
  geo.bund.forEach(([n, t]) => Gl.push([n, inp.gu * t * inp.a]));
  egen.forEach((w, n) => w && Gl.push([n, w]));
  let rG, rS;
  try { rG = gitterAnalyse(geo, A, Gl); rS = gitterAnalyse(geo, A, Sl); } catch (e) { return { res: [{ navn: 'Geometri', u: 9, tekst: 'Gitteret er ustabilt med disse mål', ref: '' }], adv: [], u: 9, what: 'Ustabilt gitter', mel: [] }; }
  const komb = [{ navn: 'K1', fG: 1.2 * kfi, fS: 0 }, { navn: 'K2 sne dom.', fG: kfi, fS: 1.5 * kfi }];
  const navn = { og: 'Overprofil', ug: 'Underprofil', di: 'Diagonaler', lo: 'Lodrette' };
  const res = [], kraft = {};
  for (const g of ['og', 'ug', 'di', 'lo']) {
    const idx = rG.stang.map((s, k) => k).filter(k => rG.stang[k].g === g);
    if (!idx.length) continue;
    const [nv, h, b, t, mkg, Acm, Iy, Iz] = prof[g];
    const Am = Acm * 100, iy = Math.sqrt(Iy / Acm) * 10, iz = Math.sqrt(Iz / Acm) * 10;
    const ct = Math.max(h, b) / t - 3, kl = ct <= 33 * eps ? 1 : ct <= 38 * eps ? 2 : ct <= 42 * eps ? 3 : 4;
    let worst = { u: 0 }, Nt = 0, Nc = 0;
    for (const k of idx) {
      const s = rG.stang[k];
      for (const c of komb) {
        const Nd = c.fG * rG.Ns[k] + c.fS * rS.Ns[k];
        if (Nd >= 0) { Nt = Math.max(Nt, Nd); const u = Nd / (Am * fy / GM.M0 / 1e3); if (u > worst.u) worst = { u, txt: `træk N_Ed = ${f(Nd)} kN ≤ N_t,Rd = ${f(Am * fy / GM.M0 / 1e3)} kN`, c: c.navn }; }
        else {
          Nc = Math.min(Nc, Nd);
          const Lin = s.l * 1000, Lout = g === 'og' && inp.Lz > 0 ? inp.Lz * 1000 : s.l * 1000;
          const lam = Math.max(Lin / iy, Lout / iz) / l1, ch = chi(lam, 0.49);
          const NbRd = ch * Am * fy / GM.M1 / 1e3, u = kl === 4 ? 9 : -Nd / NbRd;
          if (u > worst.u) worst = { u, txt: `tryk N_Ed = ${f(-Nd)} kN ≤ N_b,Rd = ${f(NbRd)} kN (L_cr = ${f(Math.max(Lin, Lout) / 1000, 2)} m, λ̄ = ${f(lam, 2)}, kurve c${kl === 4 ? ', klasse 4!' : ''})`, c: c.navn };
        }
      }
    }
    kraft[g] = [Nt, Nc];
    res.push({ navn: `${navn[g]} ${nv}`, u: worst.u, tekst: `${worst.txt} (${worst.c})`, ref: 'EC3 6.2.3 / 6.3.1' });
  }
  // nedbøjning midt: knude i underprofil nærmest midten, karakteristisk sne
  const mid = geo.sup[0] + geo.n / 2, wS = Math.abs(rS.u[2 * mid + 1]), wG = Math.abs(rG.u[2 * mid + 1]);
  res.push({ navn: 'Nedbøjning, sne', u: wS / (inp.L * 1000 / 200), tekst: `w = ${f(wS, 1)} mm ≤ L/200 = ${f(inp.L * 5, 1)} mm; w (egenlast) = ${f(wG, 1)} mm`, ref: 'EC3 7.2 DK NA' });
  const masse = stang0.reduce((s, m) => s + prof[m.g][4] * m.l, 0);
  const R = (Gl.reduce((s, x) => s + x[1], 0) * kfi + Sl.reduce((s, x) => s + x[1], 0) * 1.5 * kfi) / 2;
  const svg = gitterSVG(geo, rG, rS, kfi);
  return { res, svg, adv: ['knudepunkter (EC3-1-8 kap. 7) er ikke kontrolleret – ofte styrende for rørgitre', 'vindsug (tryk i underprofil) og montagestadie er ikke medregnet', 'profildata fra Bjælker/søjler-programmet, status UKONTROLLERET'],
    u: Math.max(...res.map(r => r.u)), what: `${{ pratt: 'Parallelgitter (N)', warren: 'Parallelgitter (V)', sadel: 'Sadelgitter' }[inp.type]} L = ${f(inp.L, 1)} m, h = ${f(inp.h, 2)} m, ${geo.n} fag, ${inp.kval}`,
    mel: [['Fagbredde', f(geo.d, 2) + ' m'], ['Antal stænger / knuder', `${geo.S.length} / ${geo.N.length}`], ['Gittervægt', `${f(masse, 0)} kg (${f(masse * 9.81e-3 / (inp.L * inp.a), 2)} kN/m² tag)`], ['Reaktion pr. vederlag (K2)', f(R) + ' kN'], ...Object.entries(kraft).map(([g, [t, c]]) => [navn[g] + ' max træk / tryk', `${f(t)} / ${f(-c)} kN`]), ['Knæklængder', 'i planen = stanglængde; overprofil ud af planen = ' + (inp.Lz > 0 ? f(inp.Lz, 2) + ' m' : 'stanglængde (åse i hver knude)')]] };
}
function gitterSVG(geo, rG, rS, kfi) {
  const xs = geo.N.map(n => n[0]), ys = geo.N.map(n => n[1]), W = Math.max(...xs), H = Math.max(...ys) || 1;
  const sx = 760 / W, sy = Math.min(sx, 160 / H), X = x => 20 + x * sx, Y = y => 20 + (H - y) * sy;
  const N = rG.Ns.map((n, k) => kfi * n + 1.5 * kfi * rS.Ns[k]), mx = Math.max(...N.map(Math.abs)) || 1;
  const linjer = rG.stang.map((s, k) => `<line x1="${X(geo.N[s.i][0]).toFixed(1)}" y1="${Y(geo.N[s.i][1]).toFixed(1)}" x2="${X(geo.N[s.j][0]).toFixed(1)}" y2="${Y(geo.N[s.j][1]).toFixed(1)}" stroke="${N[k] >= 0 ? '#2e6f8e' : '#c8102e'}" stroke-width="${(1.5 + 5 * Math.abs(N[k]) / mx).toFixed(1)}" stroke-linecap="round"/>`).join('');
  const h = Math.round(58 + H * sy);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${h}" width="100%" style="max-height:${h}px" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="Gitter med stangkræfter">${linjer}<path d="M${X(0)} ${Y(0)} l-8 14 h16z M${X(W)} ${Y(0)} l-8 14 h16z" fill="none" stroke="currentColor"/><text x="20" y="${h - 4}" font-size="12" fill="currentColor">Blå = træk · rød = tryk</text></svg>`;
}

if (typeof module !== 'undefined') module.exports = Object.assign(module.exports || {}, { bjaelkeFEM, staalbjaelke, traebjaelke2, betonbjaelke2, gitter, gitterGeo });
