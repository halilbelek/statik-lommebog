// ===== PDF-rapport: forside, kolofon, forudsætninger, skitse, resultat =====
// Firmaskabelon (logo, bånd, adresse) indlæses kun i den private version via SKABELON; ellers neutralt layout.
const SKB = typeof SKABELON !== 'undefined' ? SKABELON : null;
const FARVE = SKB ? SKB.farve : '#1f2a37';
const LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
let libsP = null;
function laesLibs() {
  if (libsP) return libsP;
  libsP = Promise.all(LIBS.map(src => new Promise((ok, fejl) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fejl(new Error('Kunne ikke hente ' + src)); document.head.appendChild(s); })));
  libsP.catch(() => (libsP = null));
  return libsP;
}
const ESC = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function svgPng(svg) {
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = +vb[1], h = +vb[2], k = 2;
  const src = svg.replace(/width="100%" style="max-height:[\d.]+px"/, `width="${w * k}" height="${h * k}"`).replace('<svg ', '<svg style="color:#111" ');
  const img = new Image();
  await new Promise((ok, fejl) => { img.onload = ok; img.onerror = () => fejl(new Error('skitse')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); });
  const cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0);
  return { url: cv.toDataURL('image/png'), w, h };
}
const svgImg = p => (p ? `<img alt="" style="width:100%;max-height:330px;object-fit:contain;display:block" src="${p.url}">` : '');
const PDF_CSS = `.pg{width:794px;height:1123px;position:relative;background:#fff;color:#111;font-family:Calibri,Carlito,Arial,sans-serif;font-size:13.3px;line-height:1.35;overflow:hidden;box-sizing:border-box}
.pg *{box-sizing:border-box}.ind{position:absolute;left:53px;right:53px;top:76px}
.hd,.ft{position:absolute;left:53px;right:53px;font-size:10.7px;color:#808080;display:flex;justify-content:space-between}
.hd{top:34px;border-bottom:1px solid #D0D5DA;padding-bottom:4px}.ft{bottom:26px}
.h2{font-size:14.7px;font-weight:700;color:${FARVE};margin:16px 0 6px}.row{display:grid;gap:10px;padding:3px 0;border-bottom:1px solid #EEF0F2}
.r2{grid-template-columns:44% 56%}.r3{grid-template-columns:28% 9% 63%}.mut{color:#5F666F}.ud{color:#C00000}
.ok{color:#1d7a46;font-weight:700}.bad{color:#C00000;font-weight:700}.small{font-size:11.5px}`;

function forside(d) {
  return `<div class="pg"><div style="position:absolute;left:53px;right:53px;top:157px">
    <div style="font-size:32px;color:${FARVE}">Statisk overslag</div>
    <div style="font-size:18.7px;color:#808080;margin-top:6px">${ESC(d.titel.charAt(0).toUpperCase() + d.titel.slice(1))}</div>
    <div style="font-size:18.7px;color:${FARVE};margin-top:6px">${d.kol.projekt ? 'Projekt: ' + ESC(d.kol.projekt) : '<span class="ud">Projekt: [UDFYLDES]</span>'}${d.kol.element ? ' · ' + ESC(d.kol.element) : ''}</div>
    <div style="font-size:13.3px;color:#5F666F;margin-top:6px">${ESC(d.what)}</div></div>
    ${SKB ? SKB.forside : `<div style="position:absolute;left:53px;right:53px;top:404px;border-top:3px solid ${FARVE}"></div><div style="position:absolute;left:53px;bottom:57px;font-size:12px;color:#5F666F">Statik-lommebog – overslag</div>`}</div>`;
}
function kolofonBlok(d) {
  const v = x => (x ? ESC(x) : '<span class="ud">[UDFYLDES]</span>');
  return [['Udarbejdet af:', v(d.kol.udarbejdet)], ['Kontrolleret af:', v(d.kol.kontrolleret)], ['Godkendt af:', v(d.kol.godkendt)], ['Dato:', ESC(d.dato)], ['Version:', v(d.kol.version)], ['Projekt nr.:', v(d.kol.projektnr)]]
    .map(([a, b]) => `<div class="row r2" style="border:0;padding:1px 0"><div>${a}</div><div>${b}</div></div>`).join('');
}
function blokke(d) {
  const B = [];
  B.push(`<div>${kolofonBlok(d)}</div>`);
  B.push(`<div class="mut small" style="margin-top:10px">Overslag – ikke dokumentation. Den endelige beregning eftervises særskilt. Beregnet med Statik-lommebog ${ESC(d.dato)}.</div>`);
  B.push(`<div class="h2">1 Forudsætninger</div>`);
  d.inputs.forEach(([a, b]) => B.push(`<div class="row r2"><div class="mut">${ESC(a)}</div><div>${ESC(b)}</div></div>`));
  B.push(`<div class="row r2"><div class="mut">Normgrundlag</div><div>${ESC(d.norm)}</div></div>`);
  if (d.png) { B.push(`<div class="h2">2 Skitse</div>`); B.push(`<div>${svgImg(d.png)}</div>`); }
  B.push(`<div class="h2">${d.png ? 3 : 2} Resultat</div>`);
  B.push(`<div><div style="font-size:16px;margin-bottom:6px">Største udnyttelse <b>${d.pct}</b> – <span class="${d.ok ? 'ok' : 'bad'}">${d.ok ? 'Holder' : 'Holder ikke'}</span></div><div class="mut" style="margin-bottom:8px">${ESC(d.what)}</div></div>`);
  B.push(`<div class="row r3" style="font-weight:700"><div>Eftervisning</div><div>Udn.</div><div>Mellemresultat og henvisning</div></div>`);
  d.res.forEach(c => B.push(`<div class="row r3"><div>${ESC(c.navn)}</div><div class="${c.u > 1 ? 'bad' : ''}">${isFinite(c.u) && c.u <= 5 ? Math.round(c.u * 100) : '>500'} %</div><div class="small">${ESC(c.tekst)} · ${ESC(c.ref)}</div></div>`));
  if (d.adv.length) { B.push(`<div class="h2">Bemærkninger</div>`); d.adv.forEach(a => B.push(`<div class="small" style="padding:2px 0">• ${ESC(a)}</div>`)); }
  B.push(`<div class="h2">Mellemregninger</div>`);
  d.mel.forEach(([a, b]) => B.push(`<div class="row r2 small"><div class="mut">${ESC(a)}</div><div>${ESC(b)}</div></div>`));
  B.push(`<div class="h2">Skal eftervises i den endelige beregning</div><div>${ESC(d.eftervis)}.</div>`);
  return B;
}
function sideRamme(d) {
  return `<div class="pg"><div class="hd"><span>Statisk overslag – ${ESC(d.titel)} · ${ESC(d.dato)}</span><span>${ESC(d.kol.projekt || '')}</span></div><div class="ind"></div><div class="ft"><span>${SKB ? SKB.web : 'Statik-lommebog'}</span><span class="sidenr"></span></div></div>`;
}
async function lavPDF(d, status) {
  status('Henter PDF-værktøj …');
  await laesLibs();
  status('Opbygger sider …');
  try { d.png = d.svg ? await svgPng(d.svg) : null; } catch (e) { d.png = null; }
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;z-index:-1';
  holder.innerHTML = `<style>${PDF_CSS}</style>` + forside(d);
  document.body.appendChild(holder);
  try {
    const MAXH = 1123 - 76 - 60;
    let side = null, ind = null, foerste = true;
    const nySide = () => { holder.insertAdjacentHTML('beforeend', sideRamme(d)); side = holder.lastElementChild; ind = side.querySelector('.ind'); };
    nySide();
    for (const html of blokke(d)) {
      ind.insertAdjacentHTML('beforeend', html);
      const el = ind.lastElementChild;
      const img = el.querySelector('img');
      if (img && !img.complete) await new Promise(ok => { img.onload = img.onerror = ok; });
      if (ind.scrollHeight > MAXH - (side === holder.children[2] ? 100 : 0) && ind.children.length > 1) { el.remove(); nySide(); ind.insertAdjacentHTML('beforeend', html); }
      if (foerste) { if (SKB) side.insertAdjacentHTML('beforeend', SKB.adresse); foerste = false; }
    }
    const sider = [...holder.querySelectorAll('.pg')];
    sider.forEach((s, k) => { const n = s.querySelector('.sidenr'); if (n) n.textContent = `Side ${k + 1} af ${sider.length}`; });
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (let k = 0; k < sider.length; k++) {
      status(`Tegner side ${k + 1} af ${sider.length} …`);
      const cv = await html2canvas(sider[k], { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true });
      if (k) doc.addPage();
      doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
    }
    doc.setProperties({ title: 'Statisk overslag – ' + d.titel, author: d.kol.udarbejdet || '', subject: d.kol.projekt || '' });
    return doc.output('blob');
  } finally { holder.remove(); }
}
async function gemFil(blob, navn) {
  if (window.self !== window.top && window.claude && typeof window.claude.use === 'function') {
    const dl = await window.claude.use('downloads');
    if (dl) { await dl.save({ filename: navn, data: blob }); return 'claude'; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = navn; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'fil';
}
async function delFil(blob, navn, emne, tekst) {
  const fil = new File([blob], navn, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [fil] })) { await navigator.share({ files: [fil], title: emne, text: tekst }); return 'delt'; }
  await gemFil(blob, navn);
  location.href = `mailto:?subject=${encodeURIComponent(emne)}&body=${encodeURIComponent(tekst + '\n\nPDF\'en "' + navn + '" er gemt i din Overførsler-mappe – vedhæft den her.')}`;
  return 'mail';
}
