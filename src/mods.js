// ===== MODULDEFINITIONER: felter, beregning, find, opgave =====
const katOpts = KAT.map(k => [k.id, k.navn + (k.q ? ' – ' + f(k.q) + ' kN/m²' : '')]);
const trOpts = Object.keys(TRAE).map(k => [k, k]);
const betOpts = Object.keys(FCK).map(k => [k, k]);
const N = (n, l, v, u = '', step = 'any') => ({ t: 'num', n, l, v, u, step });
const S = (n, l, opts, v) => ({ t: 'sel', n, l, opts: opts.map(o => (Array.isArray(o) ? o : [o, o])), v });
const C = (n, l, v = false) => ({ t: 'chk', n, l, v });
const H = l => ({ t: 'grp', l });
const W = (fn, felter) => felter.map(x => ({ ...x, when: fn }));

const LAST_LINJE = [H('Laster'), N('opl', 'Oplandsbredde', 3, 'm'), N('g', 'Egenlast g_k', 3.5, 'kN/m²'), N('gLin', 'Ekstra linjelast g_k', 0, 'kN/m'), S('kat', 'Nyttelast', katOpts, 'B'), N('s', 'Sne s', 0, 'kN/m²')];
const LAST_OPL = (gE, gT) => [H('Normalkraft'), C('fraOpland', 'Beregn fra opland og etager', true),
  ...W(i => i.fraOpland, [N('Aopl', 'Oplandsareal', 30, 'm²'), N('etager', 'Etager over', 4, ''), N('g', 'Egenlast pr. etage', gE, 'kN/m²'), N('gTag', 'Egenlast tag', gT, 'kN/m²'), S('kat', 'Nyttelast', katOpts, 'B'), N('s', 'Sne s', 0.8, 'kN/m²')]),
  ...W(i => !i.fraOpland, [N('N', 'N_Ed regningsmæssig', 800, 'kN')])];
const MODEL_F = Lv => [S('model', 'Statisk model', MODELLER, 'simpel'), N('L', 'Spænd L (pr. fag / udkragning)', Lv, 'm')];
const PUNKT_F = xv => [H('Punktlast (valgfri)'), N('PG', 'Permanent P_G,k', 0, 'kN'), N('PQ', 'Variabel P_Q,k', 0, 'kN'), N('xP', 'Afstand fra venstre ende', xv, 'm')];
const RORNAVNE = ROR.map(r => r[0]).sort((a, b) => a.localeCompare(b, 'da', { numeric: true }));
const PROFIL = def => [H('Profil'), S('serie', 'Serie', ['IPE', 'HEA', 'HEB'], def[0]), { t: 'prof', n: 'prof', l: 'Størrelse', v: def[1] }, S('kval', 'Stålkvalitet', ['S235', 'S275', 'S355'], 'S355')];

function stalWrap(r, inp) {
  r.what = `${r.p.navn} ${inp.kval}, klasse ${r.kl}`;
  const p = r.p;
  r.mel = (r.mel || []).concat([['f_y (t_f ' + f(p.tf) + ' mm)', r.fy + ' MPa'], ['A', f(p.A / 100) + ' cm²'], ['I_y / I_z', f(p.Iy / 1e4, 0) + ' / ' + f(p.Iz / 1e4, 0) + ' cm⁴'], ['W_pl,y / W_el,y', f(p.Wpl / 1e3, 0) + ' / ' + f(p.Wel / 1e3, 0) + ' cm³'], ['I_t / I_w', f(p.It / 1e4) + ' cm⁴ / ' + f(p.Iw / 1e9) + '·10³ cm⁶'], ['Egenvægt', f(p.m) + ' kg/m']]);
  return r;
}
const findProf = calc => inp => { for (let i = 0; i < NAVN[inp.serie].length; i++) if (calc({ ...inp, prof: i }).u <= 1) return { prof: i }; return null; };
const findStep = (n, start, step, max) => calc => inp => { for (let v = start; v <= max + 1e-9; v += step) if (calc({ ...inp, [n]: +v.toFixed(3) }).u <= 1) return { [n]: +v.toFixed(3) }; return null; };

const MODS = {
  'stal-bjaelke': { mat: 'Stål', navn: 'Bjælke', titel: 'stålbjælke',
    felter: [...PROFIL(['IPE', 10]), H('Statisk model'), ...MODEL_F(6), C('tag', 'Tagbjælke (nedbøjning L/200, ellers L/400)'), ...LAST_LINJE, ...PUNKT_F(3),
      H('Kipning'), C('fastholdt', 'Trykflangen er fastholdt', true), ...W(i => !i.fastholdt, [N('Lk', 'Afstand mellem sidestøtter (0 = L, konsol 2L)', 0, 'm'), C('overflange', 'Last på overflange', true)])],
    calc: i => staalbjaelke(i),
    find: 'prof', eftervis: 'bøjning, forskydning, kipning/fastholdelse, nedbøjning, vederlag og endesamlinger', norm: 'DS/EN 1993-1-1 DK NA' },
  'stal-soejle': { mat: 'Stål', navn: 'Søjle', titel: 'stålsøjle, centralt belastet',
    felter: [...PROFIL(['HEB', 5]), H('Længder'), N('L', 'Søjlehøjde', 3.5, 'm'), N('Ly', 'Knæklængde om y', 3.5, 'm'), N('Lz', 'Knæklængde om z', 3.5, 'm'), ...LAST_OPL(5, 4)],
    calc: i => { const r = soejle(i, snit(i.serie, i.prof)); r.mel = [['N_Ed', f(r.N) + ' kN'], ['Grundlag', r.forklaring]]; return stalWrap(r, i); },
    find: 'prof', eftervis: 'søjlevirkning om begge akser, excentricitet fra tilslutninger, fodplade og fundament', norm: 'DS/EN 1993-1-1 DK NA' },
  'stal-bolte': { mat: 'Samlinger', navn: 'Bolte i stål', titel: 'boltesamling',
    felter: [H('Bolte'), S('str', 'Størrelse', Object.keys(BOLT), 'M20'), S('kl', 'Styrkeklasse', Object.keys(BKL), '8.8'), N('n', 'Antal bolte', 4, '', 1), S('snit', 'Snit pr. bolt', ['1', '2'], '1'), N('raekker', 'Bolterækker i kraftretningen', 2, '', 1), C('gevind', 'Gevind i forskydningssnittet', true),
      H('Plade og afstande'), N('t', 'Tyndeste plade t', 10, 'mm'), S('pl', 'Pladekvalitet', ['S235', 'S275', 'S355'], 'S355'), N('e1', 'Kantafstand e1', 40, 'mm'), N('e2', 'Kantafstand e2', 40, 'mm'), N('p1', 'Boltafstand p1', 70, 'mm'),
      H('Kræfter (regningsmæssige)'), N('V', 'Forskydning V_Ed', 300, 'kN'), N('N', 'Træk N_t,Ed', 0, 'kN')],
    calc: i => { const r = bolte({ ...i, snit: +i.snit }); r.what = `${i.n} × ${i.str} ${i.kl}`; r.mel = [['d / d0', r.b.d + ' / ' + r.b.d0 + ' mm'], ['A_s', f(r.b.As) + ' mm²'], ['F_v,Rd pr. snit', f(r.FvRd) + ' kN'], ['F_b,Rd', f(r.FbRd) + ' kN'], ['F_t,Rd', f(r.FtRd) + ' kN']]; return r; },
    find: ['n', 1, 1, 40], eftervis: 'bolte, hulrand, gennemlokning, blokforskydning, nettotværsnit og svejsninger', norm: 'DS/EN 1993-1-8 DK NA' },

  'stal-gitter': { mat: 'Stål', navn: 'Taggitter', titel: 'taggitter i stål (SHS/RHS)',
    felter: [H('Gitter'), S('type', 'Type', [['pratt', 'Parallelgitter, N-gitter'], ['warren', 'Parallelgitter, V-gitter'], ['sadel', 'Sadelgitter (trekant/trapez)']], 'pratt'), N('L', 'Spænd L', 18, 'm'), N('h', 'Højde (sadel: i kip)', 1.8, 'm'), ...W(i => i.type === 'sadel', [N('he', 'Højde ved vederlag (0 = spids)', 0.5, 'm')]), N('fag', 'Antal fag (lige tal)', 8, '', 2), N('a', 'Afstand mellem gitre c/c', 6, 'm'), S('kval', 'Stålkvalitet', ['S235', 'S275', 'S355'], 'S355'),
      H('Laster (karakteristisk)'), N('g', 'Tag egenlast (ekskl. gitter)', 0.6, 'kN/m²'), N('gu', 'Last på underprofil (installationer)', 0.1, 'kN/m²'), N('s', 'Sne s', 0.8, 'kN/m²'),
      H('Profiler (SHS/RHS, EN 10219)'), S('og', 'Overprofil', RORNAVNE, 'SHS 120x120x5'), S('ug', 'Underprofil', RORNAVNE, 'SHS 100x100x5'), S('di', 'Diagonaler', RORNAVNE, 'SHS 80x80x4'), ...W(i => i.type !== 'warren', [S('lo', 'Lodrette', RORNAVNE, 'SHS 70x70x4')]), N('Lz', 'Overprofil afstivet ud af planen pr. (0 = hver knude)', 0, 'm')],
    calc: i => gitter({ ...i, fag: Math.max(2, Math.round(i.fag)) }), find: 'gitter', eftervis: 'stænger, knudepunkter efter EC3-1-8 kap. 7, vindsug, stabilitet ud af planen, vederlag og montage', norm: 'DS/EN 1993-1-1 og 1-8 DK NA' },
  'trae-bjaelke': { mat: 'Træ', navn: 'Bjælke', titel: 'træbjælke',
    felter: [H('Tværsnit'), S('mat', 'Materiale', trOpts, 'C24'), N('b', 'Bredde b', 45, 'mm'), N('h', 'Højde h', 220, 'mm'), S('ak', 'Anvendelsesklasse', [['1', '1 – opvarmet'], ['2', '2 – uopvarmet, ventileret']], '1'),
      H('Statisk model'), ...MODEL_F(4), C('tag', 'Tagbjælke (sne i stedet for nyttelast i nedbøjning)'), ...LAST_LINJE.map(x => x.n === 'opl' ? { ...x, v: 0.6 } : x.n === 'g' ? { ...x, v: 0.5 } : x.n === 'kat' ? { ...x, v: 'A1' } : x), ...PUNKT_F(2),
      H('Kipning'), C('fastholdt', 'Trykkant fastholdt (gulv/beklædning)', true), ...W(i => !i.fastholdt, [N('Lk', 'Afstand mellem sidestøtter (0 = L, konsol 2L)', 0, 'm'), C('overflange', 'Last på overside', true)])],
    calc: i => traebjaelke2({ ...i, ak: +i.ak }), find: ['h', 95, 5, 1200], eftervis: 'bøjning, forskydning, tryk ⊥ ved vederlag, kipning, nedbøjning og svingninger', norm: 'DS/EN 1995-1-1 DK NA' },
  'trae-soejle': { mat: 'Træ', navn: 'Søjle', titel: 'træsøjle, centralt belastet',
    felter: [H('Tværsnit'), S('mat', 'Materiale', trOpts, 'GL24h'), N('b', 'Bredde b (svag akse)', 115, 'mm'), N('h', 'Højde h', 115, 'mm'), H('Længder'), N('L', 'Søjlehøjde', 3, 'm'), N('Ly', 'Knæklængde, stærk akse', 3, 'm'), N('Lz', 'Knæklængde, svag akse', 3, 'm'), ...LAST_OPL(1, 1).map(x => x.n === 'N' ? { ...x, v: 60 } : x.n === 'Aopl' ? { ...x, v: 10 } : x.n === 'etager' ? { ...x, v: 1 } : x)],
    calc: i => traesoejle(i), find: ['b', 45, 5, 600], findAlle: ['h'], eftervis: 'søjlevirkning om begge akser, tryk ⊥ ved top/fod, samlinger', norm: 'DS/EN 1995-1-1 DK NA' },
  'trae-samling': { mat: 'Samlinger', navn: 'Træsamling', titel: 'samling træ–træ, enkeltsnit',
    felter: [H('Forbindelse'), S('type', 'Type', [['skrue', 'Træskrue'], ['soem', 'Søm'], ['bolt', 'Bolt']], 'skrue'), N('d', 'd (skrue: d_ef ≈ 1,1 × kernediameter)', 5, 'mm'),
      ...W(i => i.type === 'bolt', [S('bkl', 'Boltklasse', ['4.6', '8.8'], '4.6')]), ...W(i => i.type !== 'bolt', [N('fu', 'Trådens f_u', 600, 'MPa'), C('forboret', 'Forboret')]),
      N('n', 'Antal i række', 4, '', 1), N('raekker', 'Antal rækker', 2, '', 1), N('a1', 'Afstand i rækken a1', 70, 'mm'),
      H('Træ'), S('mat', 'Materiale', trOpts, 'C24'), N('t1', 'Tykkelse side 1 (hoved)', 45, 'mm'), N('t2', 'Indtrængning side 2', 60, 'mm'),
      H('Kraft'), N('F', 'F_Ed regningsmæssig', 10, 'kN'), S('varig', 'Korteste lastvarighed', [['permanent', 'Permanent'], ['langtids', 'Langtids'], ['mellemlang', 'Mellemlang (nyttelast)'], ['korttids', 'Korttids (sne)']], 'mellemlang')],
    calc: i => traesamling(i), find: ['raekker', 1, 1, 20], eftervis: 'bæreevne pr. forbindelsesmiddel efter ETA, afstande, indtrængning og evt. blokbrud', norm: 'DS/EN 1995-1-1 DK NA' },

  'beton-bjaelke': { mat: 'Beton', navn: 'Bjælke', titel: 'armeret betonbjælke',
    felter: [H('Tværsnit'), S('bet', 'Betonklasse', betOpts, 'C30/37'), N('fyk', 'Armering f_yk', 550, 'MPa'), N('b', 'Bredde b', 300, 'mm'), N('h', 'Højde h', 500, 'mm'),
      H('Armering'), N('n', 'Antal bundjern', 3, '', 1), S('dia', 'Ø bundjern', ['10', '12', '16', '20', '25', '32'], '20'), S('dbo', 'Ø bøjler (0 = ingen)', ['0', '6', '8', '10', '12'], '8'), N('sb', 'Bøjleafstand', 200, 'mm'), N('c', 'Dæklag til bøjle', 30, 'mm'),
      H('Statisk model'), ...MODEL_F(6), ...W(i => i.model !== 'simpel', [N('nT', 'Antal topjern over støtte', 3, '', 1), S('diaT', 'Ø topjern', ['10', '12', '16', '20', '25', '32'], '16')]), ...LAST_LINJE.map(x => x.n === 'g' ? { ...x, v: 5 } : x), ...PUNKT_F(3)],
    calc: i => betonbjaelke2({ ...i, dia: +i.dia, dbo: +i.dbo, diaT: +i.diaT, nT: i.model === 'simpel' ? 0 : i.nT }), find: ['n', 2, 1, 12], eftervis: 'bøjning, forskydning, forankring ved vederlag, revnevidde og nedbøjning', norm: 'DS/EN 1992-1-1 DK NA' },
  'beton-soejle': { mat: 'Beton', navn: 'Søjle', titel: 'armeret betonsøjle',
    felter: [H('Tværsnit'), S('bet', 'Betonklasse', betOpts, 'C30/37'), N('fyk', 'Armering f_yk', 550, 'MPa'), N('b', 'Bredde b', 300, 'mm'), N('h', 'Højde h (momentretning)', 300, 'mm'),
      H('Armering'), N('npr', 'Jern pr. side (2 sider)', 2, '', 1), S('dia', 'Ø længdejern', ['12', '16', '20', '25', '32'], '16'), S('dbo', 'Ø bøjler', ['6', '8', '10'], '8'), N('c', 'Dæklag til bøjle', 30, 'mm'),
      H('Længde og moment'), N('L', 'Søjlehøjde', 3.5, 'm'), N('l0', 'Knæklængde l0', 3.5, 'm'), N('phi', 'Effektivt krybetal φ_ef', 1.0, ''), N('M0', 'Ekstra 1. ordens moment M0', 0, 'kNm'), ...LAST_OPL(6, 5).map(x => x.n === 'N' ? { ...x, v: 1500 } : x)],
    calc: i => betonsoejle({ ...i, dia: +i.dia, dbo: +i.dbo }), find: ['b', 200, 25, 1000], findAlle: ['h'], eftervis: 'N–M med 2. ordens effekter om begge akser, bøjler, stød og konsoller', norm: 'DS/EN 1992-1-1 DK NA' },

  'fund': { mat: 'Fundament', navn: 'Fundament', titel: 'direkte fundament',
    felter: [H('Fundament'), S('form', 'Type', [['stribe', 'Stribe (pr. m)'], ['punkt', 'Punkt']], 'stribe'), N('B', 'Bredde B (i lastretningen)', 0.8, 'm'), ...W(i => i.form === 'punkt', [N('Lf', 'Længde L (0 = kvadrat)', 0, 'm')]), N('D', 'Funderingsdybde D', 0.9, 'm'),
      H('Last (karakteristisk, uden fundament)'), N('G', 'Lodret permanent G_k', 60, 'kN/m eller kN'), N('Q', 'Lodret variabel Q_k', 20, 'kN/m eller kN'), N('HG', 'Vandret permanent H_G,k', 0, 'kN/m eller kN'), N('HQ', 'Vandret variabel H_Q,k', 0, 'kN/m eller kN'), N('MG', 'Moment permanent M_G,k', 0, 'kNm/m eller kNm'), N('MQ', 'Moment variabel M_Q,k', 0, 'kNm/m eller kNm'),
      H('Jord'), N('gam', 'Rumvægt γ', 18, 'kN/m³'), C('gv', 'Grundvand ved fundamentsbund'), N('phi', "φ'_k (0 = ikke drænet)", 32, '°'), N('c', "c'_k", 0, 'kPa'), N('cu', 'c_u,k (0 = ikke ler)', 0, 'kPa')],
    calc: i => fundament(i), find: ['B', 0.3, 0.05, 6], eftervis: 'bæreevne drænet og udrænet, glidning, excentricitet og sætninger', norm: 'DS/EN 1997-1 DK NA (DA3, anneks D)' },
  'beton-vaeg': { mat: 'Beton', navn: 'Væg', titel: 'betonvæg, lodret last',
    felter: [H('Væg'), S('bet', 'Betonklasse', betOpts, 'C25/30'), N('t', 'Tykkelse t', 150, 'mm'), N('h', 'Etagehøjde h', 2.8, 'm'), S('beta', 'Knæklængdefaktor β', [['1', '1,0 – charnier top og bund'], ['0.85', '0,85 – delvis indspændt'], ['2', '2,0 – fri top']], '1'),
      C('armeret', 'Armeret væg', false), ...W(i => i.armeret, [N('fyk', 'Armering f_yk', 550, 'MPa'), S('dn', 'Ø lodret net', ['6', '8', '10', '12'], '8'), N('sn', 'Afstand', 150, 'mm'), N('c', 'Dæklag', 25, 'mm'), N('phi', 'Krybetal φ_ef', 1.0, '')]),
      H('Vederlag'), C('ensidig', 'Dæk vederlagt fra én side', true), ...W(i => i.ensidig, [N('a', 'Vederlagsdybde a', 100, 'mm')]),
      H('Last pr. m væg'), C('fraOpland', 'Beregn fra dæk og etager', true),
      ...W(i => i.fraOpland, [N('opl', 'Dækopland pr. m væg', 3, 'm'), N('etager', 'Etager over', 3, ''), N('g', 'Egenlast dæk', 5, 'kN/m²'), N('gTag', 'Egenlast tag', 2, 'kN/m²'), N('gVaeg', 'Vægge over (karakt.)', 15, 'kN/m'), S('kat', 'Nyttelast', katOpts, 'A1'), N('s', 'Sne s', 0.8, 'kN/m²')]),
      ...W(i => !i.fraOpland, [N('N', 'N_Ed i toppen', 200, 'kN/m')])],
    calc: i => betonvaeg({ ...i, beta: +i.beta, dn: +i.dn }), find: ['t', 100, 10, 400], eftervis: 'lodret last med 2. orden, vandret last (vind/stabilitet), koncentreret last under vederlag og samlinger', norm: 'DS/EN 1992-1-1 DK NA:2024' },
  'praefab': { mat: 'Beton', navn: 'Præfab-bjælke', titel: 'præfabrikeret bjælke (katalog)',
    felter: [H('Bjælke'), S('serie', 'Serie', PF_SERIER, 'Spæncom RB'), { t: 'pfprof', n: 'prof', l: 'Bjælke', v: 6 }, ...W(i => i.serie.startsWith('DELTABEAM'), [N('egenD', 'Egenvægt (0 = skøn b·h·25)', 0, 'kN/m'), S('brand', 'Brand', [['ingen', 'Ingen'], ['R60', 'R60'], ['R120', 'R120']], 'R60')]),
      H('Geometri'), N('L', 'Spænd L', 8, 'm'), C('tag', 'Tagbjælke (nedbøjning L/200)'), ...LAST_LINJE.map(x => x.n === 'opl' ? { ...x, v: 6, l: 'Oplandsbredde (begge sider)' } : x.n === 'g' ? { ...x, v: 4 } : x)],
    calc: i => praefab(i), find: 'pfprof', eftervis: 'bæreevne efter leverandørens aktuelle datablad, forskydning, vederlag, vrid, brand og montage', norm: 'leverandørens katalog + DS/EN 1992-1-1 DK NA' },
  'svejs': { mat: 'Samlinger', navn: 'Svejsning', titel: 'kantsvejsning',
    felter: [H('Svejsning'), S('kval', 'Svageste stålkvalitet', ['S235', 'S275', 'S355'], 'S355'), N('a', 'Halsmål a', 5, 'mm'), N('L', 'Sømlængde pr. søm', 150, 'mm'), N('n', 'Antal søm', 2, '', 1), C('endeafslut', 'Fuld længde med endeafslutning (ellers L − 2a)'),
      H('Kræfter (regningsmæssige, samlet)'), N('Fp', 'Kraft vinkelret på sømmets akse', 200, 'kN'), N('Fl', 'Kraft langs sømmet', 100, 'kN')],
    calc: i => svejs(i), find: ['a', 3, 1, 20], eftervis: 'svejsningerne med retningsbestemt metode, excentricitet/moment i sømgruppen og grundmaterialet', norm: 'DS/EN 1993-1-8 DK NA:2023' },
  'anker-beton': { mat: 'Samlinger', navn: 'Anker i beton', titel: 'fastgørelse i beton',
    felter: [H('Anker'), S('type', 'Type', [['klaebe', 'Klæbeanker (gevindstang)'], ['skrue', 'Betonskrue']], 'klaebe'),
      ...W(i => i.type === 'klaebe', [S('stang', 'Gevindstang', Object.keys(STANG), 'M12'), S('skl', 'Stålklasse', Object.keys(STKL), '8.8'), N('tau', 'τ_Rk fra ETA (revnet/urevnet)', 7, 'MPa'), N('psi0sus', 'ψ⁰_sus fra ETA', 0.6, ''), N('asus', 'Andel vedvarende last α_sus', 0.5, '')]),
      ...W(i => i.type === 'skrue', [N('d', 'Nominel diameter d', 10, 'mm'), N('As', 'Spændingsareal A_s (ETA)', 52, 'mm²'), N('fuk', 'f_uk (ETA)', 800, 'MPa'), N('fyk', 'f_yk (ETA)', 640, 'MPa'), N('NRkp', 'N_Rk,p pr. anker (ETA)', 9, 'kN')]),
      N('hef', 'Effektiv forankringsdybde h_ef', 110, 'mm'), N('ginst', 'γ_inst (ETA)', 1.0, ''), N('k8', 'k8 pry-out (ETA)', 2.0, ''),
      H('Beton og placering'), S('bet', 'Betonklasse', betOpts, 'C25/30'), C('revnet', 'Revnet beton (DK NA: ved tvivl revnet)', true), C('taetArm', 'Armering tættere end 150 mm (ψ_re)'), N('h', 'Elementtykkelse h', 250, 'mm'),
      N('nx', 'Ankre vinkelret på kant', 2, '', 1), N('ny', 'Ankre langs kant', 2, '', 1), N('sx', 'Afstand s_x', 150, 'mm'), N('sy', 'Afstand s_y', 150, 'mm'), N('c1', 'Kantafstand c1 i forskydningsretning (0 = ingen)', 150, 'mm'), N('c2', 'Kantafstand c2 på tværs (0 = ingen)', 0, 'mm'),
      H('Kræfter (regningsmæssige, gruppe)'), N('N', 'Træk N_Ed', 30, 'kN'), N('V', 'Forskydning V_Ed (mod kant c1)', 15, 'kN')],
    calc: i => ankerBeton(i), find: ['hef', 40, 5, 400], eftervis: 'alle brudformer efter EN 1992-4 med produktets ETA, spaltning, minimumsafstande og montagekrav', norm: 'DS/EN 1992-4 DK NA:2024 tabel 4.1' },
  'anker-mur': { mat: 'Samlinger', navn: 'Anker i mur', titel: 'fastgørelse i murværk',
    felter: [H('Anker og murværk'), S('sten', 'Murværk', ['massiv tegl', 'hultegl', 'kalksandsten', 'letklinker', 'porebeton'], 'massiv tegl'), N('NRk', 'N_Rk pr. anker (ETA, denne sten)', 1.2, 'kN'), N('VRk', 'V_Rk pr. anker (ETA)', 1.5, 'kN'), N('gMm', 'γ_Mm (ETA)', 2.5, ''), N('ag', 'Gruppefaktor α_g (ETA)', 1.0, ''), N('n', 'Antal ankre', 4, '', 1),
      C('proeve', 'Bæreevne fra prøvning på stedet (TR 053)'), ...W(i => i.proeve, [N('N1', 'N1 = middel af 5 laveste brudlaster', 3, 'kN'), N('beta', 'β fra ETA', 0.6, '')]),
      H('Kræfter (regningsmæssige, samlet)'), N('N', 'Træk N_Ed', 1.5, 'kN'), N('V', 'Forskydning V_Ed', 1.0, 'kN')],
    calc: i => ankerMur({ ...i, navn: 'ankre' }), find: ['n', 1, 1, 40], eftervis: 'bæreevne efter ankerets ETA for den faktiske sten, kant- og stenafstande, udtræk af hel sten og evt. prøvning', norm: 'ankerets ETA (EAD 330076) og DS/EN 1996-1-1 DK NA' },
};
const MATORDER = ['Stål', 'Træ', 'Beton', 'Fundament', 'Samlinger'];
const SUBORDER = ['stal-bjaelke', 'stal-soejle', 'stal-gitter', 'beton-bjaelke', 'beton-soejle', 'beton-vaeg', 'praefab', 'stal-bolte', 'svejs', 'anker-beton', 'anker-mur', 'trae-samling'];
