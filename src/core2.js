// ===== KERNE DEL 2: træ, beton, murværk, fundament + fælles laster =====
const PSI2 = { A1: 0.2, A4: 0.2, A5: 0.2, B: 0.2, C1: 0.5, C2: 0.5, C3: 0.5, D1: 0.5, D2: 0.5, E: 0.7, H: 0, '0': 0 };

// Linjelast på bjælke [kN/m] fra areallaster × opland
function linjelast(inp, egen) {
  const kat = KAT.find(k => k.id === inp.kat);
  return { kat, gk: inp.g * inp.opl + (inp.gLin || 0) + egen, qk: kat.q * inp.opl, sk: inp.s * inp.opl };
}
// Normalkraft fra opland og etager [kN]
function oplandN(inp, egen) {
  const kat = KAT.find(k => k.id === inp.kat);
  const n = Math.max(1, inp.etager);
  const an = n > 1 ? (1 + (n - 1) * kat.psi0) / n : 1;
  return { kat, an, gk: inp.Aopl * (n * inp.g + inp.gTag) + egen, qk: inp.Aopl * n * kat.q * an, sk: inp.Aopl * inp.s };
}
// Alle kombinationer med lastvarighed (til træ): K1 og K2 med hver variabel dominerende
function kombListe(gk, qk, sk, kat, kfi) {
  const psiS = kat.id === 'E' ? 0.6 : 0.3;
  const kQ = kat.id === 'E' ? 0.7 : 0.8; // langtids / mellemlang
  const L = [{ navn: 'K1 (6.10a) kun permanent', v: 1.2 * kfi * gk, kmod: 0.6, varig: 'permanent' }];
  if (qk > 0 || sk > 0) {
    L.push({ navn: 'K2 (6.10b) nyttelast dominerende', v: kfi * gk + 1.5 * kfi * qk + 1.5 * psiS * kfi * sk, kmod: sk > 0 ? 0.9 : kQ, varig: sk > 0 ? 'korttids' : (kat.id === 'E' ? 'langtids' : 'mellemlang') });
    if (sk > 0) L.push({ navn: 'K2 (6.10b) sne dominerende', v: kfi * gk + 1.5 * kfi * sk + 1.5 * kat.psi0 * kfi * qk, kmod: 0.9, varig: 'korttids' });
  }
  return L;
}
const maxK = L => L.reduce((a, c) => (c.v > a.v ? c : a));

// ---------------- TRÆ (EC5) ----------------
const TRAE = {
  C18: { fm: 18, fv: 3.4, fc0: 18, E0: 9000, E05: 6000, rk: 320, lim: false },
  C24: { fm: 24, fv: 4.0, fc0: 21, E0: 11000, E05: 7400, rk: 350, lim: false },
  C30: { fm: 30, fv: 4.0, fc0: 24, E0: 12000, E05: 8000, rk: 380, lim: false },
  GL24h: { fm: 24, fv: 3.5, fc0: 24, E0: 11500, E05: 9600, rk: 385, lim: true },
  GL28h: { fm: 28, fv: 3.5, fc0: 28, E0: 12600, E05: 10500, rk: 425, lim: true },
  GL30c: { fm: 30, fv: 3.5, fc0: 24.5, E0: 13000, E05: 10800, rk: 390, lim: true },
  GL32h: { fm: 32, fv: 3.5, fc0: 32, E0: 14200, E05: 11800, rk: 440, lim: true },
};
const gMtrae = m => (m.lim ? 1.30 : 1.35);
const KDEF = { 1: 0.6, 2: 0.8 };

function traebjaelke(inp) {
  const m = TRAE[inp.mat], kfi = KFI[inp.cc], gM = gMtrae(m);
  const b = inp.b, h = inp.h, L = inp.L;
  const egen = b * h * 1e-6 * (m.lim ? 4.5 : 4.2);
  const ll = linjelast(inp, egen);
  const ks = kombListe(ll.gk, ll.qk, ll.sk, ll.kat, kfi);
  const k = ks.reduce((a, c) => (c.v / c.kmod > a.v / a.kmod ? c : a)); // styrende = størst q/kmod
  const M = k.v * L * L / 8, V = k.v * L / 2;
  const W = b * h * h / 6;
  const kh = m.lim ? Math.min(Math.max((600 / h) ** 0.1, 1), 1.1) : Math.min(Math.max((150 / h) ** 0.2, 1), 1.3);
  const fmd = kh * k.kmod * m.fm / gM, fvd = k.kmod * m.fv / gM;
  const sig = M * 1e6 / W, tau = 1.5 * V * 1e3 / (b * h);
  const res = [];
  let kcrit = 1, lrel = null;
  if (!inp.fastholdt) {
    const lef = (inp.Lk > 0 ? inp.Lk : L) * 900 + (inp.overflange ? 2 * h : 0);
    const scrit = 0.78 * b * b * m.E05 / (h * lef);
    lrel = Math.sqrt(m.fm / scrit);
    kcrit = lrel <= 0.75 ? 1 : lrel <= 1.4 ? 1.56 - 0.75 * lrel : 1 / lrel ** 2;
  }
  res.push({ navn: inp.fastholdt ? 'Bøjning' : 'Bøjning + kipning', u: sig / (kcrit * fmd), tekst: `σ_m = ${f(sig, 2)} MPa ≤ ${kcrit < 1 ? 'k_crit·' : ''}f_m,d = ${f(kcrit * fmd, 2)} MPa (k_mod = ${f(k.kmod, 2)}, k_h = ${f(kh, 2)}${kcrit < 1 ? ', k_crit = ' + f(kcrit, 2) : ''})`, ref: 'EC5 6.1.6 / 6.3.3' });
  res.push({ navn: 'Forskydning', u: tau / fvd, tekst: `τ = ${f(tau, 2)} MPa ≤ f_v,d = ${f(fvd, 2)} MPa (k_cr = 1,0 DK NA)`, ref: 'EC5 6.1.7' });
  const EI = m.E0 * b * h ** 3 / 12 / 1e9; // kNm²
  const w = q => 5 * q * L ** 4 / (384 * EI) * 1000;
  const kdef = KDEF[inp.ak];
  const psi2 = PSI2[ll.kat.id];
  const wG = w(ll.gk) * (1 + kdef);
  const wQ = inp.tag ? w(ll.sk) : w(ll.qk) * (1 + psi2 * kdef);
  const g = L * 1000 / 400;
  res.push({ navn: 'Nedbøjning, egenlast', u: wG / g, tekst: `w_fin,G = ${f(wG, 1)} mm (k_def = ${kdef}) ≤ L/400 = ${f(g, 1)} mm`, ref: 'EC5 7.2 DK NA tab. 7.2' });
  res.push({ navn: inp.tag ? 'Nedbøjning, sne' : 'Nedbøjning, nyttelast', u: wQ / g, tekst: `w = ${f(wQ, 1)} mm ≤ L/400 = ${f(g, 1)} mm`, ref: 'EC5 7.2 DK NA tab. 7.2' });
  return { k, ll, egen, M, V, kh, kcrit, lrel, res, u: Math.max(...res.map(r => r.u)), gM,
    what: `${b}×${h} ${inp.mat}, anv.klasse ${inp.ak}`,
    mel: [['Styrende kombination', k.navn + ' (' + k.varig + ')'], ['q_Ed', f(k.v, 2) + ' kN/m'], ['g_k / q_k / s_k', `${f(ll.gk, 2)} / ${f(ll.qk, 2)} / ${f(ll.sk, 2)} kN/m`], ['Egenvægt bjælke', f(egen, 3) + ' kN/m'], ['M_Ed / V_Ed', `${f(M)} kNm / ${f(V)} kN`], ['γ_M', f(gM, 2)], ['E_0,mean / E_0,05', `${m.E0} / ${m.E05} MPa`]] };
}

function traesoejle(inp) {
  const m = TRAE[inp.mat], kfi = KFI[inp.cc], gM = gMtrae(m);
  const b = inp.b, h = inp.h, A = b * h;
  let ks, grund = 'N_Ed indtastet (mellemlang last)';
  if (inp.fraOpland) {
    const o = oplandN(inp, A * 1e-6 * 4.5 * inp.L);
    ks = kombListe(o.gk, o.qk, o.sk, o.kat, kfi);
    grund = `G_k = ${f(o.gk)} kN, Q_k = ${f(o.qk)} kN (α_n = ${f(o.an, 2)}), S_k = ${f(o.sk)} kN`;
  } else ks = [{ navn: 'Indtastet', v: inp.N, kmod: 0.8, varig: 'mellemlang' }];
  const k = ks.reduce((a, c) => (c.v / c.kmod > a.v / a.kmod ? c : a));
  const N = k.v, sig = N * 1e3 / A;
  const fc = k.kmod * m.fc0 / gM;
  const bc = m.lim ? 0.1 : 0.2;
  const res = [{ navn: 'Tryk ∥ fibre', u: sig / fc, tekst: `σ_c = ${f(sig, 2)} MPa ≤ f_c,0,d = ${f(fc, 2)} MPa (k_mod = ${f(k.kmod, 2)})`, ref: 'EC5 6.1.4' }];
  for (const [akse, Lc, d] of [['stærk akse', inp.Ly, h], ['svag akse', inp.Lz, b]]) {
    const lam = Lc * 1000 / (d / Math.sqrt(12));
    const lr = lam / Math.PI * Math.sqrt(m.fc0 / m.E05);
    const kk = 0.5 * (1 + bc * (lr - 0.3) + lr * lr);
    const kc = lr <= 0.3 ? 1 : 1 / (kk + Math.sqrt(kk * kk - lr * lr));
    res.push({ navn: 'Søjle, ' + akse, u: sig / (kc * fc), tekst: `λ = ${f(lam, 0)}, λ_rel = ${f(lr, 2)}, k_c = ${f(kc, 2)} → ${f(kc * fc, 2)} MPa`, ref: 'EC5 6.3.2' });
  }
  return { N, k, res, u: Math.max(...res.map(r => r.u)), what: `${b}×${h} ${inp.mat}`, mel: [['Styrende', k.navn + ' (' + k.varig + ')'], ['N_Ed', f(N) + ' kN'], ['Grundlag', grund], ['γ_M', f(gM, 2)]] };
}

// Johansen, enkeltsnit træ–træ (EC5 8.6), β = 1
function traesamling(inp) {
  const m = TRAE[inp.mat];
  const d = inp.d, t1 = inp.t1, t2 = inp.t2;
  const bolt = inp.type === 'bolt';
  const fh = bolt || inp.forboret ? 0.082 * (1 - 0.01 * d) * m.rk : 0.082 * m.rk * d ** -0.3;
  const fu = bolt ? { '4.6': 400, '8.8': 800 }[inp.bkl] : inp.fu;
  const My = 0.3 * fu * d ** 2.6; // Nmm
  const be = 1, r = t2 / t1;
  const modes = [
    ['a', fh * t1 * d], ['b', fh * t2 * d],
    ['c', fh * t1 * d / (1 + be) * (Math.sqrt(be + 2 * be * be * (1 + r + r * r) + be ** 3 * r * r) - be * (1 + r))],
    ['d', 1.05 * fh * t1 * d / (2 + be) * (Math.sqrt(2 * be * (1 + be) + 4 * be * (2 + be) * My / (fh * d * t1 * t1)) - be)],
    ['e', 1.05 * fh * t2 * d / (1 + 2 * be) * (Math.sqrt(2 * be * be * (1 + be) + 4 * be * (1 + 2 * be) * My / (fh * d * t2 * t2)) - be)],
    ['f', 1.15 * Math.sqrt(2 * be / (1 + be)) * Math.sqrt(2 * My * fh * d)],
  ];
  const [mode, Fk] = modes.reduce((a, c) => (c[1] < a[1] ? c : a));
  const kmod = { permanent: 0.6, langtids: 0.7, mellemlang: 0.8, korttids: 0.9 }[inp.varig];
  const Fd = kmod * Fk / 1.35 / 1e3; // kN pr. forbindelsesmiddel
  let nef;
  if (bolt) nef = Math.min(inp.n, inp.n ** 0.9 * (inp.a1 / (13 * d)) ** 0.25);
  else { const x = inp.a1 / d; const kef = x >= 14 ? 1 : x >= 10 ? 0.85 + (x - 10) / 4 * 0.15 : x >= 7 ? 0.7 + (x - 7) / 3 * 0.15 : 0.5; nef = inp.n ** kef; }
  const FRd = inp.raekker * nef * Fd;
  const res = [{ navn: 'Samling i forskydning', u: inp.F / FRd, tekst: `F_Ed = ${f(inp.F)} kN ≤ ${inp.raekker} × n_ef ${f(nef, 2)} × F_v,Rd ${f(Fd, 2)} = ${f(FRd)} kN (brudform ${mode})`, ref: 'EC5 8.2.2 / 8.1.2' }];
  const adv = [];
  if (!bolt && t1 < 7 * d) adv.push(`t1 < 7d – kontrollér forboring/indslagsdybde`);
  if (!bolt && t2 < 8 * d) adv.push(`indtrængning t2 < 8d – nedsat bæreevne efter EC5 8.3.1.2`);
  return { res, adv, u: inp.F / FRd, what: `${inp.raekker} × ${inp.n} ${bolt ? 'bolte M' + d : (inp.type === 'skrue' ? 'skruer d_ef ' : 'søm d ') + d + ' mm'} i ${inp.mat}`,
    mel: [['f_h,k', f(fh, 2) + ' MPa'], ['M_y,Rk', f(My / 1e3, 1) + ' Nm (f_u = ' + fu + ' MPa)'], ...modes.map(([n, v]) => ['F_v,Rk brudform ' + n, f(v / 1e3, 2) + ' kN']), ['k_mod (' + inp.varig + ')', f(kmod, 2)], ['γ_M', '1,35'], ['Rebeffekt', 'ikke medregnet (på sikker side)']] };
}

// ---------------- BETON (EC2) ----------------
const GC = 1.45, GS = 1.20, ES = 200000, ECU = 0.0035;
const FCK = { 'C20/25': 20, 'C25/30': 25, 'C30/37': 30, 'C35/45': 35, 'C40/50': 40, 'C45/55': 45 };

function betonbjaelke(inp) {
  const kfi = KFI[inp.cc], fck = FCK[inp.bet], fcd = fck / GC, fyd = inp.fyk / GS;
  const b = inp.b, h = inp.h, L = inp.L;
  const d = h - inp.c - inp.dbo - inp.dia / 2;
  const egen = 25 * b * h * 1e-6;
  const ll = linjelast(inp, egen);
  const k = maxK(kombListe(ll.gk, ll.qk, ll.sk, ll.kat, kfi));
  const M = k.v * L * L / 8, V = k.v * L / 2;
  const As = inp.n * Math.PI * inp.dia ** 2 / 4;
  const x = As * fyd / (0.8 * b * fcd);
  const MRd = As * fyd * (d - 0.4 * x) / 1e6;
  const mu = M * 1e6 / (b * d * d * fcd);
  const Asreq = mu < 0.5 ? (1 - Math.sqrt(1 - 2 * mu)) * b * d * fcd / fyd : Infinity;
  const xlim = ECU / (ECU + fyd / ES);
  const res = [{ navn: 'Bøjning', u: M / MRd, tekst: `M_Ed = ${f(M)} kNm ≤ M_Rd = ${f(MRd)} kNm (A_s = ${inp.n}Ø${inp.dia} = ${f(As, 0)} mm², nødv. ${f(Asreq, 0)} mm², x/d = ${f(x / d, 2)})`, ref: 'EC2 6.1' }];
  const rho = Math.min(As / (b * d), 0.02);
  const kk = Math.min(1 + Math.sqrt(200 / d), 2);
  const vmin = 0.051 / GC * kk ** 1.5 * Math.sqrt(fck);
  const VRdc = Math.max(0.18 / GC * kk * (100 * rho * fck) ** (1 / 3), vmin) * b * d / 1e3;
  const z = 0.9 * d, cot = 2.5, fywd = inp.fyk / GS;
  const Asw = inp.dbo > 0 ? 2 * Math.PI * inp.dbo ** 2 / 4 : 0;
  const VRds = Asw > 0 ? Asw / inp.sb * z * fywd * cot / 1e3 : 0;
  const nu1 = 0.6 * (1 - fck / 250);
  const VRdmax = b * z * nu1 * fcd / (cot + 1 / cot) / 1e3;
  const VRd = Math.min(Math.max(VRdc, VRds), VRdmax);
  const aswreq = V > VRdc ? V * 1e3 / (z * fywd * cot) : 0;
  res.push({ navn: 'Forskydning', u: V / VRd, tekst: `V_Ed = ${f(V)} kN; V_Rd,c = ${f(VRdc)} kN, bøjler 2-snit Ø${inp.dbo}/${inp.sb}: V_Rd,s = ${f(VRds)} kN (cot θ = 2,5), V_Rd,max = ${f(VRdmax)} kN` + (aswreq ? `; nødv. A_sw/s = ${f(aswreq, 2)} mm²/mm` : ''), ref: 'EC2 6.2 + DK NA' });
  const r0 = Math.sqrt(fck) * 1e-3, rr = Math.max(Asreq / (b * d), 1e-6);
  let ld = rr <= r0 ? 11 + 1.5 * Math.sqrt(fck) * r0 / rr + 3.2 * Math.sqrt(fck) * (r0 / rr - 1) ** 1.5 : 11 + 1.5 * Math.sqrt(fck) * r0 / rr;
  ld *= Math.min(1.5, (500 / inp.fyk) * As / Math.max(Asreq, 1));
  if (L > 7) ld *= 7 / L;
  res.push({ navn: 'Nedbøjning (L/d)', u: (L * 1000 / d) / ld, tekst: `L/d = ${f(L * 1000 / d, 1)} ≤ grænse ${f(ld, 1)}`, ref: 'EC2 7.4.2' });
  const adv = [];
  if (x / d > xlim) adv.push(`overarmeret (x/d > ${f(xlim, 2)})`);
  const Asmin = Math.max(0.26 * 0.3 * fck ** (2 / 3) / inp.fyk, 0.0013) * b * d;
  if (As < Asmin) adv.push(`A_s < A_s,min = ${f(Asmin, 0)} mm²`);
  return { res, adv, u: Math.max(...res.map(r => r.u)), d, Asreq,
    what: `${b}×${h} ${inp.bet}, ${inp.n}Ø${inp.dia} i bund`,
    mel: [['Styrende', k.navn], ['q_Ed', f(k.v, 2) + ' kN/m'], ['Egenvægt', f(egen, 2) + ' kN/m'], ['d', f(d, 0) + ' mm'], ['f_cd / f_yd', `${f(fcd, 1)} / ${f(fyd, 0)} MPa (γ_c = 1,45, γ_s = 1,20)`], ['μ', f(mu, 3)], ['M_Ed / V_Ed', `${f(M)} kNm / ${f(V)} kN`]] };
}

// M_Rd ved given N for rektangel med symmetrisk armering (spændingsblok 0,8x)
function mrdN(b, h, As1, As2, a, fcd, fyd, N) {
  const Nmax = b * h * fcd + (As1 + As2) * fyd;
  if (N >= Nmax) return 0;
  const st = (y, x) => Math.max(-fyd, Math.min(fyd, ES * ECU * (x - y) / x));
  const kraft = x => { const s = Math.min(0.8 * x, h); return { s, Cc: s * b * fcd, F1: As1 * st(a, x), F2: As2 * st(h - a, x) }; };
  const Nx = x => { const k = kraft(x); return k.Cc + k.F1 + k.F2; };
  let lo = 1e-3, hi = 50 * h;
  if (Nx(lo) > N) return null;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (Nx(mid) > N) hi = mid; else lo = mid; }
  const k = kraft((lo + hi) / 2);
  return k.Cc * (h / 2 - k.s / 2) + (k.F1 - k.F2) * (h / 2 - a);
}

function betonsoejle(inp) {
  const kfi = KFI[inp.cc], fck = FCK[inp.bet], fcd = fck / GC, fyd = inp.fyk / GS;
  const b = inp.b, h = inp.h, Ac = b * h;
  let N = inp.N, grund = 'N_Ed indtastet';
  if (inp.fraOpland) { const o = oplandN(inp, 25 * Ac * 1e-6 * inp.L); const k = maxK(kombListe(o.gk, o.qk, o.sk, o.kat, kfi)); N = k.v; grund = `${k.navn}: G_k = ${f(o.gk)} kN, Q_k = ${f(o.qk)} kN (α_n = ${f(o.an, 2)})`; }
  const a = inp.c + inp.dbo + inp.dia / 2;
  const As1 = inp.npr * Math.PI * inp.dia ** 2 / 4; // pr. side
  const Ast = 2 * As1;
  const l0 = inp.l0 * 1000, i = h / Math.sqrt(12), lam = l0 / i;
  const n = N * 1e3 / (Ac * fcd), om = Ast * fyd / (Ac * fcd);
  const lamlim = 20 * 0.7 * 1.1 * 0.7 / Math.sqrt(Math.max(n, 1e-6));
  const e0 = Math.max(h / 30, 20), ei = l0 / 400;
  let e2 = 0;
  if (lam > lamlim) {
    const Kr = Math.min(1, (1 + om - n) / (1 + om - 0.4));
    const Kphi = Math.max(1, 1 + (0.35 + fck / 200 - lam / 150) * inp.phi);
    e2 = Kr * Kphi * (fyd / ES) / (0.45 * (h - a)) * l0 * l0 / 10;
  }
  const M0 = inp.M0 || 0;
  const MEd = Math.max(M0 + N * ei / 1e3, N * e0 / 1e3) + N * e2 / 1e3;
  const MRd = mrdN(b, h, As1, As1, a, fcd, fyd, N * 1e3);
  const NRd0 = (Ac * fcd + Ast * fyd) / 1e3;
  const res = [
    { navn: 'Central tryk', u: N / NRd0, tekst: `N_Ed = ${f(N)} kN ≤ N_Rd = ${f(NRd0)} kN`, ref: 'EC2 6.1' },
    { navn: 'N + M (2. orden)', u: MRd ? MEd / (MRd / 1e6) : 9, tekst: `M_Ed = ${f(MEd)} kNm ≤ M_Rd(N) = ${MRd ? f(MRd / 1e6) : '0'} kNm; λ = ${f(lam, 0)} (λ_lim = ${f(lamlim, 0)}), e2 = ${f(e2, 0)} mm`, ref: 'EC2 5.8.8 nominel krumning' },
  ];
  const adv = [];
  if (Ast < Math.max(0.1 * N * 1e3 / fyd, 0.002 * Ac)) adv.push('armering under minimum (EC2 9.5.2)');
  return { N, res, adv, u: Math.max(...res.map(r => r.u)), what: `${b}×${h} ${inp.bet}, ${2 * inp.npr}Ø${inp.dia}`,
    mel: [['N_Ed', f(N) + ' kN'], ['Grundlag', grund], ['e0 / ei / e2', `${f(e0, 0)} / ${f(ei, 0)} / ${f(e2, 0)} mm`], ['n / ω', `${f(n, 2)} / ${f(om, 2)}`], ['A_s total', f(Ast, 0) + ' mm²'], ['Momentbøjning om', 'stærk akse h (armering i to sider)']] };
}

// ---------------- MURVÆRK (EC6, lodret last) ----------------
const MUR = {
  t20: { navn: 'Blødstrøgen tegl fb 20, KC 50/50/700', fk: 5.89, E: 2358, rho: 18 },
  t25: { navn: 'Tegl fb 25, M5', fk: 8.48, E: 4240, rho: 18 },
  p535: { navn: 'Porebeton 535 kg/m³', fk: 3.5, E: 1950, rho: 6.5 },
  p340: { navn: 'Porebeton 340 kg/m³', fk: 1.77, E: 1060, rho: 4.5 },
  egen: { navn: 'Egne værdier', fk: 0, E: 0, rho: 18 },
};
function murvaeg(inp) {
  const kfi = KFI[inp.cc];
  const mat = MUR[inp.mat];
  const fk = inp.mat === 'egen' ? inp.fk : mat.fk, E = inp.mat === 'egen' ? inp.E : mat.E;
  const gM = inp.kat2 ? 1.7 : 1.6, fd = fk / gM;
  const t = inp.t, hef = inp.rho * inp.h * 1000;
  let Ntop, grund;
  const kat = KAT.find(k => k.id === inp.kat);
  if (inp.fraOpland) {
    const n = Math.max(1, inp.etager), an = n > 1 ? (1 + (n - 1) * kat.psi0) / n : 1;
    const Gk = inp.opl * (n * inp.g + inp.gTag) + inp.gMur;
    const Qk = inp.opl * n * kat.q * an, Sk = inp.opl * inp.s;
    const k = maxK(kombListe(Gk, Qk, Sk, kat, kfi));
    Ntop = k.v; grund = `${k.navn}: G_k = ${f(Gk)} kN/m, Q_k = ${f(Qk)} kN/m`;
  } else { Ntop = inp.N; grund = 'N_Ed indtastet'; }
  const Nmid = Ntop + 1.0 * kfi * mat.rho * t * 1e-3 * inp.h / 2;
  const etop = inp.ensidig ? Math.max(t / 2 - inp.a / 3, 0) : 0;
  const einit = hef / 450;
  const ei = Math.max(etop + einit, 0.05 * t);
  const Phi_i = Math.max(1 - 2 * ei / t, 0);
  const em = etop / 2 + einit;
  const ek = hef / t > 15 ? 0.002 * 1 * (hef / t) * Math.sqrt(t * em) : 0;
  const emk = Math.max(em + ek, 0.05 * t);
  const A1 = 1 - 2 * emk / t;
  const lam = hef / t * Math.sqrt(fk / E);
  const u = (lam - 0.063) / (0.73 - 1.17 * emk / t);
  const Phi_m = Math.max(A1 * Math.exp(-u * u / 2), 0);
  const NRdi = Phi_i * t * fd, NRdm = Phi_m * t * fd; // kN/m
  const res = [
    { navn: 'Væggens top', u: Ntop / NRdi, tekst: `N_Ed = ${f(Ntop)} kN/m ≤ Φ_i·t·f_d = ${f(Phi_i, 2)}·${t}·${f(fd, 2)} = ${f(NRdi)} kN/m (e_i = ${f(ei, 0)} mm)`, ref: 'EC6 6.1.2.2 (6.4)' },
    { navn: 'Midt i højden', u: Nmid / NRdm, tekst: `N_Ed = ${f(Nmid)} kN/m ≤ Φ_m·t·f_d = ${f(Phi_m, 2)}·${t}·${f(fd, 2)} = ${f(NRdm)} kN/m (e_mk = ${f(emk, 0)} mm)`, ref: 'EC6 6.1.2.2 + anneks G' },
  ];
  const adv = [];
  if (hef / t > 27) adv.push('h_ef/t_ef > 27 – ikke tilladt');
  if (!(fk > 0 && E > 0)) adv.push('angiv f_k og E');
  return { res, adv, u: Math.max(...res.map(r => r.u)), what: `${t} mm ${inp.mat === 'egen' ? 'murværk' : mat.navn.toLowerCase()}, h_ef = ${f(hef / 1000, 2)} m`,
    mel: [['f_k / E', `${f(fk, 2)} / ${f(E, 0)} MPa`], ['γ_M', f(gM, 2)], ['Grundlag', grund], ['e_top (vederlag)', f(etop, 0) + ' mm'], ['e_init = h_ef/450', f(einit, 1) + ' mm'], ['e_k (krybning)', f(ek, 1) + ' mm'], ['h_ef/t', f(hef / t, 1)], ['λ', f(lam, 3)], ['Antagelse', 'momentet fra vederlaget aftager lineært til 0 ved fod; ingen vindlast']] };
}

// ---------------- FUNDAMENT (EC7 DA3, anneks D DK NA) ----------------
function fundament(inp) {
  const kfi = KFI[inp.cc];
  const B = inp.B, D = inp.D, strib = inp.form === 'stribe';
  const Lf = strib ? 1 : inp.Lf > 0 ? inp.Lf : B;
  const A = B * Lf;
  const Gf = 24 * A * D;
  const G = inp.G + Gf, Q = inp.Q;
  const g = inp.gam, gu = inp.gv ? g - 10 : g;
  const q = g * D;
  const BL = strib ? 0 : B / Lf;
  function qult(fphi, fcu) {
    const out = {};
    if (inp.phi > 0) {
      const p = Math.atan(Math.tan(inp.phi * Math.PI / 180) / fphi);
      const Nq = Math.exp(Math.PI * Math.tan(p)) * Math.tan(Math.PI / 4 + p / 2) ** 2;
      const Nc = (Nq - 1) / Math.tan(p);
      const Ng = 0.25 * ((Nq - 1) * Math.cos(p)) ** 1.5;
      const sq = 1 + 0.2 * BL, sg = 1 - 0.4 * BL;
      out.dr = 0.5 * gu * B * Ng * sg + q * Nq * sq + (inp.c / fphi) * Nc * sq;
      out.pd = p * 180 / Math.PI; out.N = [Nq, Nc, Ng];
    }
    if (inp.cu > 0) out.ud = (Math.PI + 2) * (inp.cu / fcu) * (1 + 0.2 * BL) + q;
    out.q = Math.min(out.dr ?? Infinity, out.ud ?? Infinity);
    return out;
  }
  const lc = [
    { navn: 'LC1: 1,2·K_FI·G', V: 1.2 * kfi * G, s: qult(1.2, 1.8) },
    { navn: 'LC2: K_FI·G + 1,5·K_FI·Q', V: kfi * G + 1.5 * kfi * Q, s: qult(1.2, 1.8) },
    { navn: 'LC4: G + 1,5·Q, jord γ·K_FI', V: G + 1.5 * Q, s: qult(1.2 * kfi, 1.8 * kfi) },
  ];
  for (const l of lc) { l.R = l.s.q * A; l.u = l.V / l.R; }
  const st = lc.reduce((a, c) => (c.u > a.u ? c : a));
  const enh = strib ? 'kN/m' : 'kN';
  const res = [{ navn: 'Bæreevne', u: st.u, tekst: `V_d = ${f(st.V)} ${enh} ≤ R_d = ${f(st.s.q, 0)} kPa × ${f(A, 2)} m² = ${f(st.R)} ${enh} (${st.navn}${st.s.ud != null && st.s.q === st.s.ud ? ', udrænet' : ', drænet'})`, ref: 'EC7 DK NA anneks D' }];
  return { res, adv: [], u: st.u, what: `${strib ? 'Stribefundament' : 'Punktfundament'} B = ${f(B, 2)} m${strib ? '' : ' × ' + f(Lf, 2) + ' m'}, D = ${f(D, 2)} m`,
    mel: [['Egenvægt fundament', f(Gf, 1) + ' ' + enh], ['Overlejring q', f(q, 1) + ' kPa'], ...(st.s.N ? [["φ'_d", f(st.s.pd, 1) + '°'], ['N_q / N_c / N_γ', st.s.N.map(x => f(x, 1)).join(' / ')]] : []), ...lc.map(l => [l.navn, `V_d ${f(l.V)} / R_d ${f(l.R)}`]), ['Forudsætning', 'lodret, centrisk last; vandret terræn og fundamentsbund']] };
}

if (typeof module !== 'undefined') module.exports = Object.assign(module.exports || {}, { traebjaelke, traesoejle, traesamling, betonbjaelke, betonsoejle, murvaeg, fundament, mrdN });
