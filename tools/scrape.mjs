// Henter offentlige pralefangster fra Fangstjournalen (DTU Aqua) med headless Chromium.
// Samme fremgangsmåde som scraper.js: klik hver fangst, læs detaljepanelet, bladr med "Ældre".
// Navne og kommentarer læses ikke. Positioner rundes til 0,1°.
//
//   node tools/scrape.mjs --mode=incremental   nyeste fangster ind foran data/raw.json (standard)
//   node tools/scrape.mjs --mode=full          hent alt og erstat data/raw.json
//   node tools/scrape.mjs --max-pages=2 --out=pilot.json   pilot uden at røre raw.json
import { chromium } from 'playwright';
import fs from 'node:fs';

const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1] ?? d;
const MODE = arg('mode', 'incremental');
const MAX_PAGES = +arg('max-pages', 300);
const RAW = 'data/raw.json';
const OUT = arg('out', RAW);
const URL = 'https://fangstjournalen.dtu.dk/fangst.nsf/boasts.xsp';
const MATCH = 5;                                   // så mange kendte fangster i træk = vi er nået til det kendte

const key = r => JSON.stringify([r.dato, r.art, r.maal, r.laengde_cm, r.vaegt_kg, r.agn, r.sted, r.lat, r.lng]);
const old = fs.existsSync(RAW) ? JSON.parse(fs.readFileSync(RAW, 'utf8')) : [];
const head = old.slice(0, MATCH).map(key);

// Kører i sidens kontekst: læser alle fangster på den aktuelle side.
async function readPage() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const links = () => document.querySelectorAll('a[id*="repeatList"][id$=":link1"]');
  const fld = suf => { const e = document.querySelector(`[id*="Contents"][id$=":${suf}"]`); return e ? e.innerText.trim() : ''; };
  const snap = () => fld('computedField2') + fld('computedField3') + fld('computedField4') + fld('computedField7') + fld('inputTextarea1')
    + '|' + (typeof pos !== 'undefined' && pos ? pos.lat + ',' + pos.lng : '');
  const r1 = x => x == null ? null : Math.round(x * 10) / 10;
  const num = s => { const m = s.replace(',', '.').match(/[\d.]+/); return m ? +m[0] : null; };
  const out = [];
  const n = links().length;
  for (let i = 0; i < n; i++) {
    const a = links()[i];
    const sp = a.querySelectorAll('span');                       // [art, mål, navn] – navn læses ikke
    const date = a.closest('.row')?.querySelector('span')?.innerText;
    const prev = snap(); a.click();
    const s = Date.now(); while (Date.now() - s < 4000) { await sleep(150); if (snap() !== prev) break; }
    await sleep(150);
    const P = (typeof pos !== 'undefined' && pos && pos.lat) ? pos : null;
    const L = fld('computedField3'), W = fld('computedField4');
    out.push({
      dato: date, art: sp[0]?.innerText.trim(), maal: sp[1]?.innerText.trim() || '',
      laengde_cm: /cm/i.test(L) ? num(L) : null,
      vaegt_kg: /kg/i.test(W) ? num(W) : (/kg/i.test(L) ? num(L) : null),
      kondition: num(fld('computedField1').replace(/^[^:]*:/, '')) || null,
      agn: fld('computedField8').replace(/^Agn:\s*/, ''),
      sted: fld('computedField7').replace(/^Sted:\s*/, ''),
      lat: P ? r1(P.lat) : null, lng: P ? r1(P.lng) : null
    });
    await sleep(250);                                              // skån DTU's server
  }
  return out;
}

async function older() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const first = () => document.querySelector('a[id*="repeatList"][id$=":link1"]')?.innerText;
  const k = first();
  const a = [...document.querySelectorAll('a')].find(a => a.innerText.trim() === 'Ældre');
  if (!a) return false;
  a.click();
  const s = Date.now();
  while (Date.now() - s < 15000) { await sleep(250); if (first() && first() !== k) return true; }
  return false;
}

// Indeks hvor de første MATCH kendte fangster står i træk i det hentede, ellers -1
const findHead = got => {
  if (!head.length) return -1;
  const ks = got.map(key);
  for (let i = 0; i + head.length <= ks.length; i++) if (head.every((h, j) => ks[i + j] === h)) return i;
  return -1;
};

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'da-DK', timezoneId: 'Europe/Copenhagen' });
await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForSelector('a[id*="repeatList"][id$=":link1"]', { timeout: 30000 });

const got = [];
let stopAt = -1, p = 0;
for (; p < MAX_PAGES; p++) {
  const rows = await page.evaluate(readPage);
  got.push(...rows);
  console.log(`side ${p + 1}: ${rows.length} fangster (i alt ${got.length})`);
  if (MODE === 'incremental' && (stopAt = findHead(got)) >= 0) break;
  if (!await page.evaluate(older)) break;
  await page.waitForTimeout(400);
}
await browser.close();

// Fangster uden dato eller art: vis eksempler, og stop kun hvis det er mange (så er siden nok ændret)
const bad = got.map((r, i) => [i, r]).filter(([, r]) => !r.dato || !r.art);
if (bad.length) console.log(`${bad.length} fangster mangler dato eller art, fx:`, JSON.stringify(bad.slice(0, 5)));
if (OUT !== RAW) fs.writeFileSync(OUT, '[\n' + got.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
if (!got.length || bad.length > 0.02 * got.length) throw new Error('Siden gav ingen eller for mange ufuldstændige fangster – er Fangstjournalen ændret?');

let result;
if (OUT !== RAW) result = got;                                     // pilot
else if (MODE === 'full') {
  if (got.length < 0.9 * old.length) throw new Error(`Fuld hentning gav kun ${got.length} mod ${old.length} før – gemmer ikke.`);
  result = got;
} else {
  if (old.length && stopAt < 0) throw new Error(`Fandt ikke de kendte fangster efter ${got.length} nye – kør en fuld hentning.`);
  result = [...got.slice(0, Math.max(stopAt, 0)), ...old];
  console.log(`${Math.max(stopAt, 0)} nye fangster`);
}
fs.writeFileSync(OUT, '[\n' + result.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(`skrev ${result.length} fangster til ${OUT}`);
// Dato for seneste hentning. Ved fuld hentning skrives den altid, så repoet har aktivitet mindst en gang
// om måneden (GitHub slår planlagte workflows fra efter 60 dage uden aktivitet).
const added = OUT === RAW && MODE !== 'full' ? Math.max(stopAt, 0) : null;
if (OUT === RAW && (MODE === 'full' || added > 0)) {
  const dato = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
  fs.writeFileSync('data/status.json', JSON.stringify({ hentet: dato, fangster: result.length }) + '\n');
}
