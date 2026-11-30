// ===== KERNE DEL 4: præfab-bjælker, betonvæg, fundament med H og M =====
const PSI1 = { A1: 0.3, A4: 0.3, A5: 0.3, B: 0.4, C1: 0.6, C2: 0.6, C3: 0.6, D1: 0.6, D2: 0.6, E: 0.8, H: 0, '0': 0 };

// ---------- PRÆFAB-BJÆLKER (katalogværdier) ----------
const PF_SERIER = [...Object.keys(SPC).map(k => 'Spæncom ' + k), ...Object.keys(DLT).map(k => 'DELTABEAM ' + k)];
function pfListe(serie) {
  const [lev, k] = serie.split(' ');
  return lev === 'Spæncom' ? SPC[k] : DLT[k];
}
function praefab(inp) {
  const kfi = KFI[inp.cc];
  const spc = inp.serie.startsWith('Spæncom');
  const r = pfListe(inp.serie)[inp.prof];
  const L = inp.L;
  const egen = spc ? r[3] : (inp.egenD > 0 ? inp.egenD : r[1] * r[2] * 25e-6);
  const ll = linjelast(inp, egen);
  const k = maxK(kombListe(ll.gk, ll.qk, ll.sk, ll.kat, kfi));
  const M = k.v * L * L / 8, V = k.v * L / 2;
  const Mk = (ll.gk + ll.qk + ll.sk) * L * L / 8;
  const res = [], adv = ['katalogdata er UKONTROLLEREDE (stikprøver mod databladene mangler)'];
  const qvar = inp.tag ? ll.sk : ll.qk, grw = L * 1000 / (inp.tag ? 200 : 400);
  let mel;
  if (spc) {
    const [navn, h, b, g, MRd, Mr, I, Lmin, Lmax, fck, kilde] = r;
    res.push({ navn: 'Bøjning', u: M / MRd, tekst: `M_Ed = ${f(M)} kNm ≤ M_Rd = ${f(MRd)} kNm (katalog, kraftigste armering)`, ref: 'Spæncom ' + kilde });
    res.push({ navn: 'Spænd i katalogets område', u: L / Lmax, tekst: `L = ${f(L, 2)} m; katalog ${f(Lmin, 1)}–${f(Lmax, 1)} m`, ref: 'Spæncom ' + kilde });
    if (Mr > 0) res.push({ navn: 'Revnemoment (anvendelse)', u: Mk / Mr, tekst: `M_k = ${f(Mk)} kNm ≤ M_revne = ${f(Mr)} kNm`, ref: 'Spæncom ' + kilde });
    if (I > 0) {
      const Ec = fck >= 50 ? 37000 : 36000;
      const w = 5 * qvar * L ** 4 / (384 * Ec * I * 1e6 / 1e9) * 1000;
      res.push({ navn: 'Nedbøjning, variabel last', u: w / grw, tekst: `w = ${f(w, 1)} mm (E_cm = ${Ec} MPa, I = ${f(I, 0)}·10⁶ mm⁴) ≤ L/${inp.tag ? 200 : 400}`, ref: 'EC2 7.4 / DK NA' });
    } else adv.push('kataloget har ingen I for denne type – nedbøjning ikke kontrolleret');
    if (L < Lmin) adv.push(`L under katalogets mindste spænd ${f(Lmin, 1)} m`);
    adv.push('forskydning, vederlag, vrid (ensidigt belastede bjælker) og brand er ikke i kataloget – kontrollér hos Spæncom');
    mel = [['Bjælke', `${navn}: h = ${h} cm, b = ${b} cm, f_ck = ${fck} MPa`], ['Egenvægt (katalog)', f(g, 2) + ' kN/m']];
  } else {
    const [navn, h, b, fl, MRp, MRn, VRd, EIu, EIr, R60M, R60V, R120M, R120V] = r;
    res.push({ navn: 'Bøjning', u: M / MRp, tekst: `M_Ed = ${f(M)} kNm ≤ M_Rd+ = ${f(MRp)} kNm`, ref: 'Peikko DK bæreevnetabel 2023' });
    res.push({ navn: 'Forskydning', u: V / VRd, tekst: `V_Ed = ${f(V)} kN ≤ V_Rd = ${f(VRd)} kN`, ref: 'Peikko DK bæreevnetabel 2023' });
    const w = 5 * qvar * L ** 4 / (384 * EIr * 1e3) * 1000;
    res.push({ navn: 'Nedbøjning, variabel last', u: w / grw, tekst: `w = ${f(w, 1)} mm (EI revnet = ${f(EIr, 1)} MNm²) ≤ L/${inp.tag ? 200 : 400}`, ref: 'Peikko-tabel' });
    if (inp.brand !== 'ingen') {
      const psi1 = inp.tag ? 0.2 : PSI1[ll.kat.id];
      const qfi = ll.gk + psi1 * (inp.tag ? ll.sk : ll.qk);
      const Mfi = qfi * L * L / 8, Vfi = qfi * L / 2;
      const [RM, RV] = inp.brand === 'R60' ? [R60M, R60V] : [R120M, R120V];
      res.push({ navn: `Brand ${inp.brand}, moment`, u: Mfi / RM, tekst: `M_fi = ${f(Mfi)} kNm ≤ ${f(RM)} kNm (G + ψ1·Q, ψ1 = ${psi1})`, ref: 'DS/EN 1990 DK NA tab. A1.3' });
      res.push({ navn: `Brand ${inp.brand}, forskydning`, u: Vfi / RV, tekst: `V_fi = ${f(Vfi)} kN ≤ ${f(RV)} kN`, ref: 'Peikko-tabel' });
    }
    adv.push('montagestadiet (bjælke uden udstøbning), vrid og egenfrekvens skal eftervises af Peikko');
    if (!(inp.egenD > 0)) adv.push('egenvægt skønnet som b·h·25 kN/m³ – angiv Peikkos værdi');
    mel = [['Bjælke', `${navn}: h = ${h} mm, b = ${b} mm, flange ${fl} mm`], ['M_Rd−', f(MRn) + ' kNm'], ['EI urevnet / revnet', `${f(EIu, 1)} / ${f(EIr, 1)} MNm²`], ['Egenvægt', f(egen, 2) + ' kN/m']];
  }
  return { res, adv, u: Math.max(...res.map(x => x.u)), what: `${inp.serie.split(' ')[0]} ${r[0]}, L = ${f(L, 2)} m`,
    mel: mel.concat([['Styrende', k.navn], ['q_Ed', f(k.v, 2) + ' kN/m'], ['M_Ed / V_Ed', `${f(M)} kNm / ${f(V)} kN`], ['g_k / q_k / s_k', `${f(ll.gk, 2)} / ${f(ll.qk, 2)} / ${f(ll.sk, 2)} kN/m`]]) };
}

// ---------- BETONVÆG (pr. m), armeret eller uarmeret ----------
function betonvaeg(inp) {
  const kfi = KFI[inp.cc], fck = FCK[inp.bet];
  const t = inp.t, h = inp.h, l0 = inp.beta * h * 1000;
  const kat = KAT.find(x => x.id === inp.kat);
  let Ntop, grund;
  if (inp.fraOpland) {
    const n = Math.max(1, inp.etager), an = n > 1 ? (1 + (n - 1) * kat.psi0) / n : 1;
    const Gk = inp.opl * (n * inp.g + inp.gTag) + inp.gVaeg, Qk = inp.opl * n * kat.q * an, Sk = inp.opl * inp.s;
    const k = maxK(kombListe(Gk, Qk, Sk, kat, kfi));
    Ntop = k.v; grund = `${k.navn}: G_k = ${f(Gk)} kN/m, Q_k = ${f(Qk)} kN/m (α_n = ${f(an, 2)})`;
  } else { Ntop = inp.N; grund = 'N_Ed indtastet'; }
  const Nmid = Ntop + kfi * 25 * t * 1e-3 * h / 2;
  const etop = inp.ensidig ? Math.max(t / 2 - inp.a / 3, 0) : 0;
  const ei = l0 / 400;
  const res = [], adv = [];
  let mel = [['Grundlag', grund], ['l0 = β·h', f(l0 / 1000, 2) + ' m'], ['λ = l0/i', f(l0 / (t / Math.sqrt(12)), 0)], ['e_top (vederlag)', f(etop, 0) + ' mm'], ['e_i = l0/400', f(ei, 1) + ' mm']];
  if (inp.armeret) {
    const fcd = fck / GC, fyd = inp.fyk / GS;
    const As = 1000 / inp.sn * Math.PI * inp.dn ** 2 / 4; // pr. side pr. m
    const a = inp.c + inp.dn / 2;
    const lam = l0 / (t / Math.sqrt(12));
    const n = Nmid * 1e3 / (1000 * t * fcd), om = 2 * As * fyd / (1000 * t * fcd);
    const lamlim = 20 * 0.7 * 1.1 * 0.7 / Math.sqrt(Math.max(n, 1e-6));
    let e2 = 0;
    if (lam > lamlim) {
      const Kr = Math.min(1, (1 + om - n) / (1 + om - 0.4));
      const Kphi = Math.max(1, 1 + (0.35 + fck / 200 - lam / 150) * inp.phi);
      e2 = Kr * Kphi * (fyd / ES) / (0.45 * (t - a)) * l0 * l0 / 10;
    }
    const e0 = Math.max(t / 30, 20);
    const Mtop = Math.max(Ntop * etop, Ntop * e0) / 1e3;
    const Mmid = (Math.max(0.6 * Ntop * etop + Nmid * ei, Nmid * e0) + Nmid * e2) / 1e3;
    const MRt = mrdN(1000, t, As, As, a, fcd, fyd, Ntop * 1e3), MRm = mrdN(1000, t, As, As, a, fcd, fyd, Nmid * 1e3);
    res.push({ navn: 'Top af væg', u: MRt ? Mtop / (MRt / 1e6) : 9, tekst: `N = ${f(Ntop)} kN/m, M = ${f(Mtop, 2)} kNm/m ≤ M_Rd(N) = ${MRt ? f(MRt / 1e6, 2) : '0'} kNm/m`, ref: 'EC2 6.1' });
    res.push({ navn: 'Midt i højden (2. orden)', u: MRm ? Mmid / (MRm / 1e6) : 9, tekst: `N = ${f(Nmid)} kN/m, M = ${f(Mmid, 2)} kNm/m (e2 = ${f(e2, 0)} mm) ≤ M_Rd(N) = ${MRm ? f(MRm / 1e6, 2) : '0'} kNm/m`, ref: 'EC2 5.8.8 nominel krumning' });
    if (2 * As < 0.002 * 1000 * t) adv.push('lodret armering under A_s,vmin = 0,002·A_c (EC2 9.6.2) – regn som uarmeret');
    mel = mel.concat([['Armering', `Ø${inp.dn}/${inp.sn} i begge sider = ${f(As, 0)} mm²/m pr. side`], ['f_cd / f_yd', `${f(fcd, 1)} / ${f(fyd, 0)} MPa (γ_c 1,45)`], ['λ_lim', f(lamlim, 0)]]);
  } else {
    const fcd = 1.0 * fck / 1.60;
    const etot = 0.6 * etop + ei;
    const Phi = Math.max(0, Math.min(1.14 * (1 - 2 * etot / t) - 0.02 * l0 / t, 1 - 2 * etot / t));
    const NRm = fcd * t * Phi; // kN/m
    const Phit = Math.max(0, 1 - 2 * etop / t), NRt = fcd * t * Phit;
    res.push({ navn: 'Top af væg', u: Ntop / NRt, tekst: `N_Ed = ${f(Ntop)} kN/m ≤ f_cd,pl·t·(1 − 2e/t) = ${f(NRt)} kN/m`, ref: 'EC2 12.6.1' });
    res.push({ navn: 'Midt i højden (slankhed)', u: Nmid / NRm, tekst: `N_Ed = ${f(Nmid)} kN/m ≤ f_cd,pl·t·Φ = ${f(fcd, 2)}·${t}·${f(Phi, 3)} = ${f(NRm)} kN/m (e_tot = ${f(etot, 1)} mm)`, ref: 'EC2 12.6.5.2' });
    if (l0 / t > 25) adv.push('l0/t > 25 – uarmeret væg for slank (EC2 12.6.5.1)');
    mel = mel.concat([['f_cd,pl = α_cc,pl·f_ck/γ_c', `1,0·${fck}/1,60 = ${f(fcd, 2)} MPa (uarmeret, DK NA)`]]);
  }
  return { res, adv, u: Math.max(...res.map(r => r.u)), what: `${t} mm ${inp.armeret ? 'armeret' : 'uarmeret'} betonvæg ${inp.bet}, h = ${f(h, 2)} m`, mel };
}

// ---------- FUNDAMENT med vandret last og moment (DA3, anneks D DK NA) ----------
function fundament(inp) {
  const kfi = Math.max(KFI[inp.cc], 1.0); // CC1: K_FI = 1,0 for geotekniske konstruktioner
  const B = inp.B, D = inp.D, strib = inp.form === 'stribe';
  const Lf = strib ? 1 : inp.Lf > 0 ? inp.Lf : B;
  const Gf = 24 * B * Lf * D;
  const G = inp.G + Gf, Q = inp.Q;
  const g = inp.gam, gu = inp.gv ? g - 10 : g, q = g * D;
  const enh = strib ? 'kN/m' : 'kN';
  const lcs = [
    { navn: 'LC1', fG: 1.2 * kfi, fQ: 0, QV: false, fs: 1 },
    { navn: 'LC2', fG: kfi, fQ: 1.5 * kfi, QV: true, fs: 1 },
    { navn: 'LC2, G gunstig', fG: 0.9, fQ: 1.5 * kfi, QV: false, fs: 1 },
    { navn: 'LC3', fG: 1.2, fQ: 0, QV: false, fs: kfi },
    { navn: 'LC4', fG: 1.0, fQ: 1.5, QV: true, fs: kfi },
    { navn: 'LC4, G gunstig', fG: 0.9, fQ: 1.5, QV: false, fs: kfi },
  ];
  const ud = [];
  for (const l of lcs) {
    if (l.fQ === 0 && l.navn !== 'LC1' && l.navn !== 'LC3') continue;
    const V = l.fG * G + (l.QV ? l.fQ * Q : 0);
    const H = l.fG * inp.HG + l.fQ * inp.HQ;
    const M = l.fG * inp.MG + l.fQ * inp.MQ + H * D; // H angriber i overkant fundament
    const e = Math.abs(M) / V;
    const Bp = B - 2 * e;
    const o = { ...l, V, H, M, e, Bp };
    if (Bp <= 0 || e > 0.3 * B) { o.u = 9; o.Rd = 0; o.gl = 9; o.typ = 'e > 0,3B'; ud.push(o); continue; }
    const Ap = Bp * Lf;
    const BL = strib ? 0 : Math.min(Bp, Lf) / Math.max(Bp, Lf);
    let R = Infinity, typ = '', glR = Infinity;
    if (inp.cu > 0) {
      const cud = inp.cu / (1.8 * l.fs);
      const ic = H <= Ap * cud ? 0.5 * (1 + Math.sqrt(1 - H / (Ap * cud))) : 0;
      const Ru = Ap * ((Math.PI + 2) * cud * (1 + 0.2 * BL) * ic + q);
      if (Ru < R) { R = Ru; typ = 'udrænet'; }
      glR = Math.min(glR, Ap * cud);
      o.cud = cud; o.ic = ic;
    }
    if (inp.phi > 0) {
      const tp = Math.tan(inp.phi * Math.PI / 180) / (1.2 * l.fs), p = Math.atan(tp);
      const cd = inp.c / (1.2 * l.fs);
      const Nq = Math.exp(Math.PI * tp) * Math.tan(Math.PI / 4 + p / 2) ** 2;
      const Nc = (Nq - 1) / tp, Ng = 0.25 * ((Nq - 1) * Math.cos(p)) ** 1.5;
      const iq = Math.max(0, 1 - H / (V + Ap * cd / tp)) ** 2, ig = iq * iq;
      const sq = 1 + 0.2 * BL, sg = 1 - 0.4 * BL;
      const Rd = Ap * (0.5 * gu * Bp * Ng * sg * ig + q * Nq * sq * iq + cd * Nc * sq * iq);
      if (Rd < R) { R = Rd; typ = 'drænet'; }
      glR = Math.min(glR, V * tp);
      Object.assign(o, { pd: p * 180 / Math.PI, N: [Nq, Nc, Ng], iq });
    }
    o.Rd = R; o.typ = typ; o.u = V / R; o.gl = H > 0 ? H / glR : 0; o.glR = glR;
    ud.push(o);
  }
  const st = ud.reduce((a, c) => (c.u > a.u ? c : a));
  const sg = ud.reduce((a, c) => (c.gl > a.gl ? c : a));
  const se = ud.reduce((a, c) => (c.e > a.e ? c : a));
  const res = [{ navn: 'Bæreevne', u: st.u, tekst: st.u >= 9 ? `${st.navn}: excentricitet e = ${f(st.e, 3)} m > 0,3·B` : `${st.navn}: V_d = ${f(st.V)} ${enh} ≤ R_d = ${f(st.Rd)} ${enh} (${st.typ}, B' = ${f(st.Bp, 2)} m${st.H > 0 ? ', H_d = ' + f(st.H) : ''})`, ref: 'EC7 DK NA anneks D' }];
  if (inp.HG > 0 || inp.HQ > 0) res.push({ navn: 'Glidning', u: sg.gl, tekst: `${sg.navn}: H_d = ${f(sg.H)} ${enh} ≤ R_d = ${f(sg.glR)} ${enh} (V·tan φ'_d / A'·c_u,d)`, ref: 'EN 1997-1 6.5.3' });
  if (se.e > 0) res.push({ navn: 'Excentricitet', u: se.e / (0.3 * B), tekst: `${se.navn}: e = M_d/V_d = ${f(se.e, 3)} m ≤ 0,3·B = ${f(0.3 * B, 3)} m`, ref: 'EC7 DK NA D.2.1(4)' });
  return { res, adv: ['sætninger er ikke kontrolleret – for ler ofte afgørende'], u: Math.max(...res.map(r => r.u)),
    what: `${strib ? 'Stribefundament' : 'Punktfundament'} B = ${f(B, 2)} m${strib ? '' : ' × ' + f(Lf, 2) + ' m'}, D = ${f(D, 2)} m`,
    mel: [['K_FI (geoteknik)', f(kfi, 1) + (inp.cc === 'CC1' ? ' (CC1: 1,0 for geotekniske konstruktioner)' : '')], ['Egenvægt fundament', f(Gf, 1) + ' ' + enh], ['Overlejring q', f(q, 1) + ' kPa'], ...(st.N ? [["φ'_d", f(st.pd, 1) + '°'], ['N_q / N_c / N_γ', st.N.map(x => f(x, 1)).join(' / ')], ['i_q = i_c / i_γ', `${f(st.iq, 3)} / ${f(st.iq ** 2, 3)}`]] : []), ...(st.cud ? [['c_u,d / i_c (udrænet)', `${f(st.cud, 1)} kPa / ${f(st.ic, 3)}`]] : []), ...ud.map(l => [l.navn, `V ${f(l.V)} · H ${f(l.H)} · e ${f(l.e, 3)} m · R ${l.Rd ? f(l.Rd) : '–'}`]), ['Forudsætning', 'H parallel med B og angriber i overkant fundament (arm D); vandret terræn og fundamentsbund']] };
}

if (typeof module !== 'undefined') module.exports = Object.assign(module.exports || {}, { praefab, betonvaeg, fundament, PF_SERIER, pfListe });
