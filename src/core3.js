// ===== KERNE DEL 3: svejsning, ankre i beton (EN 1992-4 DK NA), ankre i mur =====

// ---------- KANTSVEJSNING (EC3-1-8 4.5.3.2, retningsbestemt metode) ----------
const BETAW = { S235: 0.8, S275: 0.85, S355: 0.9 };
function svejs(inp) {
  const fu = fuOf(inp.kval), bw = BETAW[inp.kval];
  const Leff = Math.max(inp.L - (inp.endeafslut ? 0 : 2 * inp.a), 0);
  const Atot = inp.a * Leff * inp.n; // mm²
  const sp = inp.Fp * 1e3 / (Math.SQRT2 * Atot); // σ⊥ = τ⊥
  const tpar = inp.Fl * 1e3 / Atot;
  const sv = Math.sqrt(sp * sp + 3 * (sp * sp + tpar * tpar));
  const gr1 = fu / (bw * GM.M2), gr2 = 0.9 * fu / GM.M2;
  const fvwd = fu / Math.sqrt(3) / (bw * GM.M2);
  const R = Math.hypot(inp.Fp, inp.Fl);
  const res = [
    { navn: 'Sammensat spænding', u: sv / gr1, tekst: `√(σ⊥² + 3(τ⊥² + τ∥²)) = ${f(sv)} MPa ≤ f_u/(β_w·γ_M2) = ${f(gr1)} MPa (σ⊥ = τ⊥ = ${f(sp)}, τ∥ = ${f(tpar)} MPa)`, ref: 'EC3-1-8 (4.1)' },
    { navn: 'Normalspænding σ⊥', u: sp / gr2, tekst: `σ⊥ = ${f(sp)} MPa ≤ 0,9·f_u/γ_M2 = ${f(gr2)} MPa`, ref: 'EC3-1-8 (4.1)' },
  ];
  const adv = [];
  if (inp.a < 3) adv.push('a < 3 mm');
  if (Leff < Math.max(30, 6 * inp.a)) adv.push(`L_eff < max(30 mm; 6a) – svejsningen må ikke regnes bærende`);
  return { res, adv, u: Math.max(res[0].u, res[1].u), what: `${inp.n} × kantsøm a${inp.a}, L = ${inp.L} mm, ${inp.kval}`,
    mel: [['f_u (svageste del)', fu + ' MPa'], ['β_w', f(bw, 2)], ['γ_M2', '1,35'], ['L_eff', f(Leff, 0) + ' mm' + (inp.endeafslut ? ' (fuldt gennemført med endeafslutning)' : ' (L − 2a)')], ['f_vw,d', f(fvwd, 1) + ' MPa'], ['Bæreevne pr. mm (forenklet)', f(fvwd * inp.a / 1e3, 3) + ' kN/mm'], ['Forenklet metode (kontrol)', `F = ${f(R)} kN ≤ ${f(fvwd * Atot / 1e3)} kN (${Math.round(R * 1e3 / (fvwd * Atot) * 100)} %)`]] };
}

// ---------- ANKRE I BETON (DS/EN 1992-4 + DK NA tabel 4.1) ----------
const STANG = { M8: 36.6, M10: 58, M12: 84.3, M16: 157, M20: 245, M24: 353 };
const STKL = { '5.8': [500, 400], '8.8': [800, 640], 'A4-70': [700, 450] };
function ankerBeton(inp) {
  const fck = FCK[inp.bet], cr = inp.revnet;
  const klaebe = inp.type === 'klaebe';
  const d = klaebe ? +inp.stang.slice(1) : inp.d;
  const As = klaebe ? STANG[inp.stang] : inp.As;
  const [fuk, fyk] = klaebe ? STKL[inp.skl] : [inp.fuk, inp.fyk];
  const hef = inp.hef, n = inp.nx * inp.ny;
  const INF = 1e9;
  const c1 = inp.c1 > 0 ? inp.c1 : INF, c2 = inp.c2 > 0 ? inp.c2 : INF;
  const gMs = Math.max(1.2 * fuk / fyk, 1.5);
  const gMsV = fuk <= 800 && fyk / fuk <= 0.8 ? Math.max(fuk / fyk, 1.35) : 1.65;
  const gMc = 1.45 * inp.ginst;
  const N = inp.N, V = inp.V;
  const resN = [], resV = [];
  // Stål
  const NRds = As * fuk / gMs / 1e3;
  resN.push({ navn: 'Stålbrud, træk', u: N / n / NRds, stal: true, tekst: `N_Ed/anker = ${f(N / n, 2)} kN ≤ A_s·f_uk/γ_Ms = ${f(As, 1)}·${fuk}/${f(gMs, 2)} = ${f(NRds, 2)} kN`, ref: 'EN 1992-4 7.2.1.3 + DK NA tab. 4.1' });
  // Keglebrud
  const scr = 3 * hef, ccr = 1.5 * hef;
  const bredde = (c, nn, s) => Math.min(c, ccr) + (nn - 1) * Math.min(s, scr) + ccr;
  const AcN = bredde(c1, inp.nx, inp.sx) * bredde(c2, inp.ny, inp.sy), A0 = scr * scr;
  const cmin = Math.min(c1, c2);
  const psiS = Math.min(0.7 + 0.3 * cmin / ccr, 1);
  const psiRe = inp.taetArm ? Math.min(0.5 + hef / 200, 1) : 1;
  const k1 = cr ? 7.7 : 11.0;
  const N0c = k1 * Math.sqrt(fck) * hef ** 1.5 / 1e3;
  const NRkc = N0c * AcN / A0 * psiS * psiRe;
  resN.push({ navn: 'Keglebrud', u: N / (NRkc / gMc), tekst: `N⁰_Rk,c = ${f(N0c, 1)} kN × A_c,N/A⁰ = ${f(AcN / A0, 2)} × ψ_s = ${f(psiS, 2)} × ψ_re = ${f(psiRe, 2)} → N_Rd,c = ${f(NRkc / gMc, 1)} kN (γ_Mc = ${f(gMc, 2)})`, ref: 'EN 1992-4 7.2.1.4' });
  // Udtrækning / vedhæftning
  let NRkp = null;
  if (!klaebe) {
    NRkp = inp.NRkp * n;
    resN.push({ navn: 'Udtrækning', u: N / (NRkp / gMc), tekst: `N_Rk,p = ${f(inp.NRkp, 1)} kN/anker (ETA) → N_Rd,p = ${f(NRkp / gMc, 1)} kN for gruppen`, ref: 'EN 1992-4 7.2.1.5' });
  } else {
    const psus = Math.min(1, inp.psi0sus + 1 - inp.asus);
    const tau = inp.tau * psus;
    const scrp = Math.min(7.3 * d * Math.sqrt(tau), 3 * hef), ccrp = scrp / 2;
    const bp = (c, nn, s) => Math.min(c, ccrp) + (nn - 1) * Math.min(s, scrp) + ccrp;
    const ApN = bp(c1, inp.nx, inp.sx) * bp(c2, inp.ny, inp.sy), A0p = scrp * scrp;
    const N0p = tau * Math.PI * d * hef / 1e3;
    const tauC = (cr ? 7.7 : 11.0) / (Math.PI * d) * Math.sqrt(hef * fck);
    const g0 = Math.max(1, Math.sqrt(n) - (Math.sqrt(n) - 1) * Math.min(inp.tau / tauC, 1) ** 1.5);
    const smin = Math.min(inp.nx > 1 ? inp.sx : INF, inp.ny > 1 ? inp.sy : INF);
    const gNp = n > 1 ? Math.max(1, g0 + Math.sqrt(Math.min(smin, scrp) / scrp) * (1 - g0)) : 1;
    const psp = Math.min(0.7 + 0.3 * cmin / ccrp, 1);
    NRkp = N0p * ApN / A0p * gNp * psp * psiRe;
    resN.push({ navn: 'Vedhæftning (kombineret udtræk/kegle)', u: N / (NRkp / gMc), tekst: `N⁰_Rk,p = ψ_sus·τ_Rk·π·d·h_ef = ${f(N0p, 1)} kN × A_p,N/A⁰ = ${f(ApN / A0p, 2)} × ψ_g = ${f(gNp, 2)} × ψ_s = ${f(psp, 2)} → N_Rd,p = ${f(NRkp / gMc, 1)} kN (s_cr,Np = ${f(scrp, 0)} mm)`, ref: 'EN 1992-4 7.2.1.6' });
  }
  // Forskydning
  const k6 = fuk <= 500 ? 0.6 : 0.5;
  const VRds = k6 * As * fuk / gMsV / 1e3;
  resV.push({ navn: 'Stålbrud, forskydning', u: V / n / VRds, stal: true, tekst: `V_Ed/anker = ${f(V / n, 2)} kN ≤ k6·A_s·f_uk/γ_Ms = ${f(VRds, 2)} kN (k6 = ${k6}, γ_Ms = ${f(gMsV, 2)})`, ref: 'EN 1992-4 7.2.2.3.1 + DK NA' });
  const NRkmin = klaebe ? Math.min(NRkc, NRkp) : NRkc;
  const VRkcp = inp.k8 * NRkmin;
  resV.push({ navn: 'Pry-out', u: V / (VRkcp / gMc), tekst: `V_Rk,cp = k8·N_Rk = ${f(inp.k8, 1)}·${f(NRkmin, 1)} → V_Rd,cp = ${f(VRkcp / gMc, 1)} kN`, ref: 'EN 1992-4 7.2.2.4' });
  if (c1 < INF) {
    const lf = Math.min(hef, 12 * d);
    const al = 0.1 * Math.sqrt(lf / c1), be = 0.1 * (d / c1) ** 0.2;
    const kv = cr ? 1.7 : 2.4;
    const V0 = kv * d ** al * lf ** be * Math.sqrt(fck) * c1 ** 1.5 / 1e3;
    const AcV = (Math.min(c2, 1.5 * c1) + (inp.ny - 1) * Math.min(inp.sy, 3 * c1) + 1.5 * c1) * Math.min(inp.h, 1.5 * c1);
    const A0V = 4.5 * c1 * c1;
    const psV = Math.min(0.7 + 0.3 * c2 / (1.5 * c1), 1);
    const phV = Math.max(1, Math.sqrt(1.5 * c1 / inp.h));
    const VRkc = V0 * AcV / A0V * psV * phV;
    resV.push({ navn: 'Kantbrud', u: V / (VRkc / gMc), tekst: `V⁰_Rk,c = ${f(V0, 1)} kN × A_c,V/A⁰ = ${f(AcV / A0V, 2)} × ψ_s,V = ${f(psV, 2)} × ψ_h,V = ${f(phV, 2)} → V_Rd,c = ${f(VRkc / gMc, 1)} kN (forreste række tager hele V)`, ref: 'EN 1992-4 7.2.2.5' });
  }
  const res = [...resN, ...resV];
  const hmin = Math.max(hef + 30, 100);
  res.push({ navn: 'Elementtykkelse', u: hmin / inp.h, tekst: `h = ${inp.h} mm ≥ h_min ≈ max(h_ef + 30; 100) = ${f(hmin, 0)} mm (typisk – se ETA)`, ref: 'ETA' });
  if (N > 0 && V > 0) {
    const bN = resN.reduce((a, c) => (c.u > a.u ? c : a)), bV = resV.reduce((a, c) => (c.u > a.u ? c : a));
    const stal = bN.stal && bV.stal;
    const ui = stal ? bN.u ** 2 + bV.u ** 2 : bN.u ** 1.5 + bV.u ** 1.5;
    res.push({ navn: 'Træk + forskydning', u: ui, tekst: stal ? `β_N² + β_V² = ${f(bN.u, 2)}² + ${f(bV.u, 2)}²` : `β_N^1,5 + β_V^1,5 = ${f(bN.u, 2)}^1,5 + ${f(bV.u, 2)}^1,5`, ref: 'EN 1992-4 7.2.3.1' });
  }
  const adv = [];
  if (inp.h < 2 * hef) adv.push('h < 2·h_ef – kontrollér minimum elementtykkelse og spaltning efter ETA');
  if (inp.sx < 50 && inp.nx > 1 || inp.sy < 50 && inp.ny > 1) adv.push('ankerafstand under typisk s_min – se ETA');
  return { res, adv, u: Math.max(...res.map(r => r.u)), what: `${n} × ${klaebe ? 'klæbeanker ' + inp.stang + ' ' + inp.skl : 'betonskrue d = ' + d + ' mm'}, h_ef = ${hef} mm, ${inp.bet} ${cr ? 'revnet' : 'urevnet'}`,
    mel: [['γ_Ms træk / forskydning', `${f(gMs, 2)} / ${f(gMsV, 2)}`], ['γ_Mc = γ_c·γ_inst', `1,45·${f(inp.ginst, 2)} = ${f(gMc, 2)}`], ['f_uk / f_yk', `${fuk} / ${fyk} MPa`], ['s_cr,N / c_cr,N', `${f(scr, 0)} / ${f(ccr, 0)} mm`], ['A_c,N', f(AcN / 1e3, 1) + '·10³ mm²'], ['k1 (kegle)', f(k1, 1) + (cr ? ' (revnet)' : ' (urevnet)')], ['Forudsætning', 'centrisk last, ens fordelt; ingen spaltningskontrol']] };
}

// ---------- ANKRE I MUR (ETA efter EAD 330076 / ETAG 029, prøvning TR 053) ----------
function ankerMur(inp) {
  let NRk = inp.NRk, kilde = 'N_Rk fra ETA';
  if (inp.proeve) { NRk = Math.min(0.5 * inp.N1 * inp.beta, inp.NRk > 0 ? inp.NRk : Infinity); kilde = `N_Rk1 = 0,5·N1·β = 0,5·${f(inp.N1, 2)}·${f(inp.beta, 2)} (TR 053)` + (inp.NRk > 0 ? ' ≤ N_Rk,ETA' : ''); }
  const n = inp.n, g = inp.gMm;
  const NRd = NRk / g * n * inp.ag, VRd = inp.VRk / g * n;
  const res = [{ navn: 'Træk', u: inp.N / NRd, tekst: `N_Ed = ${f(inp.N, 2)} kN ≤ n·α_g·N_Rk/γ_Mm = ${n}·${f(inp.ag, 2)}·${f(NRk, 2)}/${f(g, 2)} = ${f(NRd, 2)} kN`, ref: kilde }];
  if (inp.V > 0) res.push({ navn: 'Forskydning', u: inp.V / VRd, tekst: `V_Ed = ${f(inp.V, 2)} kN ≤ n·V_Rk/γ_Mm = ${f(VRd, 2)} kN`, ref: 'V_Rk fra ETA' });
  if (inp.N > 0 && inp.V > 0) res.push({ navn: 'Træk + forskydning', u: inp.N / NRd + inp.V / VRd, tekst: 'β_N + β_V ≤ 1 (lineært, på sikker side)', ref: 'ETAG 029 anneks C' });
  return { res, adv: ['murværk varierer meget – værdier skal gælde den faktiske sten og mørtel; ved tvivl udføres prøvning på stedet'], u: Math.max(...res.map(r => r.u)),
    what: `${n} × ${inp.navn || 'anker'} i ${inp.sten}`, mel: [['N_Rk pr. anker', f(NRk, 2) + ' kN'], ['V_Rk pr. anker', f(inp.VRk, 2) + ' kN'], ['γ_Mm', f(g, 2)], ['Gruppefaktor α_g', f(inp.ag, 2)], ['Kilde', kilde]] };
}

// Gennemlokning af bolt (tilføjelse til boltesamling)
const DM = { M12: 18.9, M16: 25.1, M20: 31.5, M24: 37.8, M27: 43.1, M30: 48.4 };
function bpRd(str, tp, pl) { return 0.6 * Math.PI * DM[str] * tp * fuOf(pl) / GM.M2 / 1e3; }

if (typeof module !== 'undefined') module.exports = Object.assign(module.exports || {}, { svejs, ankerBeton, ankerMur, bpRd });
