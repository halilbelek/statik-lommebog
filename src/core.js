// ===== KERNE: normværdier, profiler og beregninger (ingen DOM) =====
const E = 210000, G = 81000; // MPa
const KFI = { CC1: 0.9, CC2: 1.0, CC3: 1.1 }; // DS/EN 1990 DK NA tab. A1.2(B+C)
const GM = { M0: 1.10, M1: 1.20, M2: 1.35 }; // DS/EN 1993-1-1/1-8 DK NA, γ0=1,0 (K1/K2), γ3=1,0

// Nyttelast DS/EN 1991-1-1 DK NA tab. 6.2 + ψ fra DS/EN 1990 DK NA tab. A1.1
const KAT = [
  { id: 'A1', navn: 'A1 Bolig', q: 1.5, Q: 2.0, psi0: 0.5 },
  { id: 'A4', navn: 'A4 Trapper/adgangsveje', q: 3.0, Q: 2.0, psi0: 0.5 },
  { id: 'A5', navn: 'A5 Altaner', q: 2.5, Q: 2.0, psi0: 0.5 },
  { id: 'B', navn: 'B Kontor', q: 2.5, Q: 2.5, psi0: 0.6 },
  { id: 'C1', navn: 'C1 Samling, borde', q: 2.5, Q: 3.0, psi0: 0.6 },
  { id: 'C2', navn: 'C2 Samling, faste pladser', q: 4.0, Q: 3.0, psi0: 0.6 },
  { id: 'C3', navn: 'C3–C5 Samling, åbent', q: 5.0, Q: 4.0, psi0: 0.6 },
  { id: 'D1', navn: 'D1 Mindre butik', q: 4.0, Q: 4.0, psi0: 0.6 },
  { id: 'D2', navn: 'D2 Større butik/arkiv', q: 5.0, Q: 7.0, psi0: 0.6 },
  { id: 'E', navn: 'E Lager/erhverv', q: 7.5, Q: 7.0, psi0: 0.8 },
  { id: 'H', navn: 'H Tag (ikke samtidig m. sne)', q: 0, Q: 1.5, psi0: 0 },
  { id: '0', navn: 'Ingen nyttelast', q: 0, Q: 0, psi0: 0 },
];

// Profiler: h, b, tw, tf, r [mm]
const PROF = {
  IPE: [[80,46,3.8,5.2,5],[100,55,4.1,5.7,7],[120,64,4.4,6.3,7],[140,73,4.7,6.9,7],[160,82,5,7.4,9],[180,91,5.3,8,9],[200,100,5.6,8.5,12],[220,110,5.9,9.2,12],[240,120,6.2,9.8,15],[270,135,6.6,10.2,15],[300,150,7.1,10.7,15],[330,160,7.5,11.5,18],[360,170,8,12.7,18],[400,180,8.6,13.5,21],[450,190,9.4,14.6,21],[500,200,10.2,16,21],[550,210,11.1,17.2,24],[600,220,12,19,24]],
  HEA: [[96,100,5,8,12],[114,120,5,8,12],[133,140,5.5,8.5,12],[152,160,6,9,15],[171,180,6,9.5,15],[190,200,6.5,10,18],[210,220,7,11,18],[230,240,7.5,12,21],[250,260,7.5,12.5,24],[270,280,8,13,24],[290,300,8.5,14,27],[310,300,9,15.5,27],[330,300,9.5,16.5,27],[350,300,10,17.5,27],[390,300,11,19,27],[440,300,11.5,21,27],[490,300,12,23,27]],
  HEB: [[100,100,6,10,12],[120,120,6.5,11,12],[140,140,7,12,12],[160,160,8,13,15],[180,180,8.5,14,15],[200,200,9,15,18],[220,220,9.5,16,18],[240,240,10,17,21],[260,260,10,17.5,24],[280,280,10.5,18,24],[300,300,11,19,27],[320,300,11.5,20.5,27],[340,300,12,21.5,27],[360,300,12.5,22.5,27],[400,300,13.5,24,27],[450,300,14,26,27],[500,300,14.5,28,27]],
};
const NAVN = { IPE: [80,100,120,140,160,180,200,220,240,270,300,330,360,400,450,500,550,600], HEA: [100,120,140,160,180,200,220,240,260,280,300,320,340,360,400,450,500], HEB: [100,120,140,160,180,200,220,240,260,280,300,320,340,360,400,450,500] };

// Tværsnitskonstanter fra mål, numerisk integration i strimler (inkl. rundinger)
function snit(serie, i) {
  const [h, b, tw, tf, r] = PROF[serie][i];
  const n = 4000, dy = (h / 2) / n;
  let A = 0, Iy = 0, Sy = 0, Iz = 0;
  for (let k = 0; k < n; k++) {
    const y = (k + 0.5) * dy;           // afstand fra tyngdepunkt
    const d = h / 2 - y;                // afstand fra yderkant
    let w;
    if (d <= tf) w = b;
    else if (d <= tf + r) { const s = d - tf; w = tw + 2 * (r - Math.sqrt(r * r - (r - s) * (r - s))); }
    else w = tw;
    A += 2 * w * dy; Iy += 2 * w * y * y * dy; Sy += w * y * dy; Iz += 2 * w ** 3 / 12 * dy;
  }
  const Wpl = 2 * Sy, Wel = Iy / (h / 2), Wplz = null;
  const Av = Math.max(A - 2 * b * tf + (tw + 2 * r) * tf, (h - 2 * tf) * tw);
  const a = -0.042 + 0.2204 * tw / tf + 0.1355 * r / tf - 0.0865 * r * tw / tf ** 2 - 0.0725 * tw ** 2 / tf ** 2;
  const D = ((tf + r) ** 2 + tw * (r + tw / 4)) / (2 * r + tf);
  const It = 2 / 3 * b * tf ** 3 + 1 / 3 * (h - 2 * tf) * tw ** 3 + 2 * a * D ** 4 - 0.42 * tf ** 4;
  const Iw = Iz * (h - tf) ** 2 / 4;
  return { navn: serie + ' ' + NAVN[serie][i], serie, i, h, b, tw, tf, r, A, Iy, Iz, Wpl, Wel, Av, It, Iw,
    iy: Math.sqrt(Iy / A), iz: Math.sqrt(Iz / A), m: A * 7850e-6 /* kg/m */ };
}

// Flydespænding efter produktstandard EN 10025-2 (DK NA vælger 3.2.1(1) a)
function fyOf(kval, t) {
  const tab = { S235: [235, 225, 215], S275: [275, 265, 255], S355: [355, 345, 335] }[kval];
  return t <= 16 ? tab[0] : t <= 40 ? tab[1] : tab[2];
}
function fuOf(kval) { return { S235: 360, S275: 410, S355: 470 }[kval]; }

function klasse(p, fy, tryk) {
  const eps = Math.sqrt(235 / fy);
  const cf = (p.b - p.tw - 2 * p.r) / 2 / p.tf;
  const cw = (p.h - 2 * p.tf - 2 * p.r) / p.tw;
  const kf = cf <= 9 * eps ? 1 : cf <= 10 * eps ? 2 : cf <= 14 * eps ? 3 : 4;
  const lw = tryk ? [33, 38, 42] : [72, 83, 124];
  const kw = cw <= lw[0] * eps ? 1 : cw <= lw[1] * eps ? 2 : cw <= lw[2] * eps ? 3 : 4;
  return Math.max(kf, kw);
}

function chi(lam, alfa, lam0 = 0.2, beta = 1) {
  if (lam <= lam0) return 1;
  const Phi = 0.5 * (1 + alfa * (lam - lam0) + beta * lam * lam);
  return Math.min(1, 1 / (Phi + Math.sqrt(Phi * Phi - beta * lam * lam)), beta < 1 ? 1 / (lam * lam) : 1);
}

// Lastkombinationer K1 og K2 (6.10a/b) for linjelaster [kN/m]
function kombiner(gk, qk, sk, psiQ, psiS, kfi) {
  const K1 = 1.2 * kfi * gk;
  const K2q = kfi * gk + 1.5 * kfi * qk + 1.5 * psiS * kfi * sk;
  const K2s = kfi * gk + 1.5 * kfi * sk + 1.5 * psiQ * kfi * qk;
  const list = [
    { navn: 'K1 (6.10a) kun permanent', v: K1 },
    { navn: 'K2 (6.10b) nyttelast dominerende', v: K2q },
    { navn: 'K2 (6.10b) sne dominerende', v: K2s },
  ];
  return list.reduce((a, c) => (c.v > a.v ? c : a));
}

// ---------- STÅLBJÆLKE, simpelt understøttet ----------
function bjaelke(inp, p) {
  const kfi = KFI[inp.cc];
  const kat = KAT.find(k => k.id === inp.kat);
  const L = inp.L; // m
  const egen = p.m * 9.81e-3; // kN/m
  const gk = inp.g * inp.opl + inp.gLin + egen;
  const qk = kat.q * inp.opl;
  const sk = inp.s * inp.opl;
  const psiS = kat.id === 'E' ? 0.6 : 0.3;
  const komb = kombiner(gk, qk, sk, kat.psi0, psiS, kfi);
  const qd = komb.v;
  const fy = fyOf(inp.kval, p.tf);
  const kl = klasse(p, fy, false);
  const M = qd * L * L / 8, V = qd * L / 2;
  const W = kl <= 2 ? p.Wpl : p.Wel;
  const McRd = W * fy / GM.M0 / 1e6; // kNm
  const VplRd = p.Av * fy / Math.sqrt(3) / GM.M0 / 1e3; // kN
  const res = [];
  res.push({ navn: 'Bøjning', u: M / McRd, tekst: `M_Ed = ${f(M)} kNm ≤ M_c,Rd = ${f(McRd)} kNm`, ref: 'EC3 6.2.5' });
  res.push({ navn: 'Forskydning', u: V / VplRd, tekst: `V_Ed = ${f(V)} kN ≤ V_pl,Rd = ${f(VplRd)} kN` + (V > 0.5 * VplRd ? ' — over 50 %: M–V samspil skal eftervises' : ''), ref: 'EC3 6.2.6' });
  let Mcr = null, lamLT = null, chiLT = 1;
  if (!inp.fastholdt) {
    const Lc = (inp.Lk > 0 ? inp.Lk : L) * 1000; // mm
    const C1 = 1.13, C2 = 0.454, zg = inp.overflange ? p.h / 2 : 0;
    const a = Math.PI ** 2 * E * p.Iz / Lc ** 2;
    Mcr = C1 * a * (Math.sqrt(p.Iw / p.Iz + Lc ** 2 * G * p.It / (Math.PI ** 2 * E * p.Iz) + (C2 * zg) ** 2) - C2 * zg) / 1e6;
    lamLT = Math.sqrt(W * fy / 1e6 / Mcr);
    const alfaLT = p.h / p.b <= 2 ? 0.34 : 0.49;
    chiLT = chi(lamLT, alfaLT, 0.4, 0.75);
    const MbRd = chiLT * W * fy / GM.M1 / 1e6;
    res.push({ navn: 'Kipning', u: M / MbRd, tekst: `M_cr = ${f(Mcr)} kNm, λ̄_LT = ${f(lamLT, 2)}, χ_LT = ${f(chiLT, 2)} → M_b,Rd = ${f(MbRd)} kNm`, ref: 'EC3 6.3.2.3 + DK NA (f = 1)' });
  }
  const EI = E * p.Iy / 1e9; // kNm²  (E MPa * mm4 = Nmm² -> /1e9 kNm²)
  const wVar = 5 * (inp.tag ? sk : qk) * L ** 4 / (384 * EI) * 1000; // mm
  const wTot = 5 * (gk + qk + sk) * L ** 4 / (384 * EI) * 1000;
  const graense = inp.tag ? 200 : 400;
  res.push({ navn: 'Nedbøjning', u: wVar / (L * 1000 / graense), tekst: `w (variabel) = ${f(wVar, 1)} mm = L/${Math.round(L * 1000 / Math.max(wVar, 1e-9))} (krav L/${graense}); w total = ${f(wTot, 1)} mm`, ref: 'EC3 7.2.1 DK NA' });
  if (kl === 4) res.push({ navn: 'Tværsnitsklasse 4', u: 9, tekst: 'Klasse 4 er ikke dækket af overslaget', ref: 'EC3 5.5' });
  return { p, fy, kl, qd, gk, qk, sk, komb, M, V, egen, Mcr, lamLT, chiLT, res, u: Math.max(...res.map(r => r.u)) };
}

// ---------- STÅLSØJLE, centralt belastet ----------
function soejle(inp, p) {
  const kfi = KFI[inp.cc];
  let N = inp.N, forklaring = 'N_Ed indtastet direkte';
  if (inp.fraOpland) {
    const kat = KAT.find(k => k.id === inp.kat);
    const n = Math.max(1, inp.etager);
    const an = n > 1 ? (1 + (n - 1) * kat.psi0) / n : 1;
    const Gk = inp.Aopl * (n * inp.g + inp.gTag) + p.m * 9.81e-3 * inp.L;
    const Qk = inp.Aopl * n * kat.q * an;
    const Sk = inp.Aopl * inp.s;
    const psiS = kat.id === 'E' ? 0.6 : 0.3;
    const k = kombiner(Gk, Qk, Sk, kat.psi0, psiS, kfi);
    N = k.v;
    forklaring = `${k.navn}: G_k = ${f(Gk)} kN, Q_k = ${f(Qk)} kN (α_n = ${f(an, 2)}), S_k = ${f(Sk)} kN`;
  }
  const fy = fyOf(inp.kval, p.tf);
  const kl = klasse(p, fy, true);
  const NcRd = p.A * fy / GM.M0 / 1e3;
  const res = [{ navn: 'Tværsnit tryk', u: N / NcRd, tekst: `N_Ed = ${f(N)} kN ≤ N_c,Rd = ${f(NcRd)} kN`, ref: 'EC3 6.2.4' }];
  const hb = p.h / p.b;
  const kur = hb > 1.2 ? (p.tf <= 40 ? ['a', 'b'] : ['b', 'c']) : (p.tf <= 100 ? ['b', 'c'] : ['d', 'd']);
  const AL = { a: 0.21, b: 0.34, c: 0.49, d: 0.76 };
  const l1 = Math.PI * Math.sqrt(E / fy);
  for (const [akse, Lcr, i, kurve] of [['y', inp.Ly, p.iy, kur[0]], ['z', inp.Lz, p.iz, kur[1]]]) {
    const lam = Lcr * 1000 / i / l1;
    const c = chi(lam, AL[kurve]);
    const NbRd = c * p.A * fy / GM.M1 / 1e3;
    res.push({ navn: `Søjlevirkning om ${akse}`, u: N / NbRd, tekst: `L_cr = ${f(Lcr, 2)} m, λ̄ = ${f(lam, 2)}, kurve ${kurve}, χ = ${f(c, 2)} → N_b,Rd = ${f(NbRd)} kN`, ref: 'EC3 6.3.1' });
  }
  if (kl === 4) res.push({ navn: 'Tværsnitsklasse 4', u: 9, tekst: 'Klasse 4 er ikke dækket af overslaget', ref: 'EC3 5.5' });
  return { p, fy, kl, N, forklaring, res, u: Math.max(...res.map(r => r.u)) };
}

// ---------- BOLTESAMLING (forskydning/hulrand/træk) ----------
const BOLT = { M12: { d: 12, d0: 13, As: 84.3 }, M16: { d: 16, d0: 18, As: 157 }, M20: { d: 20, d0: 22, As: 245 }, M24: { d: 24, d0: 26, As: 353 }, M27: { d: 27, d0: 30, As: 459 }, M30: { d: 30, d0: 33, As: 561 } };
const BKL = { '4.6': { fub: 400, av: 0.6 }, '5.6': { fub: 500, av: 0.6 }, '8.8': { fub: 800, av: 0.6 }, '10.9': { fub: 1000, av: 0.5 } };

function bolte(inp) {
  const b = BOLT[inp.str], k = BKL[inp.kl];
  const fu = fuOf(inp.pl);
  const n = inp.n, m = inp.snit;
  const Ashear = inp.gevind ? b.As : Math.PI * b.d * b.d / 4;
  const av = inp.gevind ? k.av : 0.6;
  const FvRd = av * k.fub * Ashear / GM.M2 / 1e3; // pr. snit
  const ad_end = inp.e1 / (3 * b.d0);
  const ad_in = inp.p1 / (3 * b.d0) - 0.25;
  const ad = inp.raekker > 1 ? Math.min(ad_end, ad_in) : ad_end;
  const ab = Math.min(ad, k.fub / fu, 1);
  const k1 = Math.min(2.8 * inp.e2 / b.d0 - 1.7, 2.5);
  const FbRd = k1 * ab * fu * b.d * inp.t / GM.M2 / 1e3;
  const FtRd = 0.9 * k.fub * b.As / GM.M2 / 1e3;
  const Fv = inp.V / n, Ft = inp.N / n;
  const res = [
    { navn: 'Bolt i forskydning', u: Fv / (m * FvRd), tekst: `F_v,Ed = ${f(Fv)} kN/bolt ≤ ${m} × F_v,Rd = ${f(m * FvRd)} kN (α_v = ${av}, ${inp.gevind ? 'gevind i snit' : 'skaft i snit'})`, ref: 'EC3-1-8 tab. 3.4' },
    { navn: 'Hulrandsbæring', u: Fv / FbRd, tekst: `F_b,Rd = ${f(FbRd)} kN (k1 = ${f(k1, 2)}, α_b = ${f(ab, 2)}, t = ${inp.t} mm, f_u = ${fu} MPa)`, ref: 'EC3-1-8 tab. 3.4' },
  ];
  if (inp.N > 0) {
    res.push({ navn: 'Bolt i træk', u: Ft / FtRd, tekst: `F_t,Ed = ${f(Ft)} kN/bolt ≤ F_t,Rd = ${f(FtRd)} kN`, ref: 'EC3-1-8 tab. 3.4' });
    const Bp = bpRd(inp.str, inp.t, inp.pl);
    res.push({ navn: 'Gennemlokning', u: Ft / Bp, tekst: `F_t,Ed = ${f(Ft)} kN ≤ B_p,Rd = 0,6·π·d_m·t_p·f_u/γ_M2 = ${f(Bp)} kN`, ref: 'EC3-1-8 tab. 3.4' });
    res.push({ navn: 'Forskydning + træk', u: Fv / (m * FvRd) + Ft / (1.4 * FtRd), tekst: `F_v/F_v,Rd + F_t/(1,4·F_t,Rd) ≤ 1`, ref: 'EC3-1-8 tab. 3.4' });
  }
  const minAfst = { e1: 1.2 * b.d0, e2: 1.2 * b.d0, p1: 2.2 * b.d0 };
  const adv = [];
  if (inp.e1 < minAfst.e1) adv.push(`e1 < 1,2·d0 = ${f(minAfst.e1, 0)} mm`);
  if (inp.e2 < minAfst.e2) adv.push(`e2 < 1,2·d0 = ${f(minAfst.e2, 0)} mm`);
  if (inp.raekker > 1 && inp.p1 < minAfst.p1) adv.push(`p1 < 2,2·d0 = ${f(minAfst.p1, 0)} mm`);
  return { b, FvRd, FbRd, FtRd, res, adv, u: Math.max(...res.map(r => r.u)) };
}

function f(x, d = 1) { return (x == null || !isFinite(x)) ? '–' : x.toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }); }

if (typeof module !== 'undefined') module.exports = { snit, bjaelke, soejle, bolte, kombiner, klasse, fyOf, PROF, NAVN };
