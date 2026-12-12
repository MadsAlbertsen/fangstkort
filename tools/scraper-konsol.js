// Henter alle offentlige pralefangster fra Fangstjournalen.
// Kør i browserens konsol på https://fangstjournalen.dtu.dk/fangst.nsf/boasts.xsp
// Resultat: window.__c (og localStorage['__c'] efter hver side). Navne gemmes ikke.
// Stop undervejs med: window.__stop = true
window.__c = []; window.__done = false; window.__err = null; window.__page = 1; window.__stop = false;
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const first = () => document.querySelector('a[id*="repeatList"][id$=":link1"]')?.innerText;
  const fld = suf => { const e = document.querySelector(`[id*="Contents"][id$=":${suf}"]`); return e ? e.innerText.trim() : ''; };
  const snap = () => fld('computedField2') + fld('computedField3') + fld('computedField4') + fld('computedField7') + fld('inputTextarea1')
    + '|' + (typeof pos !== 'undefined' && pos ? pos.lat + ',' + pos.lng : '');
  const r1 = x => x == null ? null : Math.round(x * 10) / 10;            // rund position til 0,1°
  const num = s => { const m = s.replace(',', '.').match(/[\d.]+/); return m ? +m[0] : null; };
  const older = async () => {
    const k = first();
    const a = [...document.querySelectorAll('a')].find(a => a.innerText.trim() === 'Ældre');
    if (!a) return false;
    a.click();
    const s = Date.now();
    while (Date.now() - s < 15000) { await sleep(250); if (first() && first() !== k) return true; }
    return false;
  };
  try {
    for (let p = 0; p < 300 && !__stop; p++) {
      const n = document.querySelectorAll('a[id*="repeatList"][id$=":link1"]').length;
      for (let i = 0; i < n && !__stop; i++) {
        const a = document.querySelectorAll('a[id*="repeatList"][id$=":link1"]')[i];
        const sp = a.querySelectorAll('span');                      // [art, mål, navn] – navn bruges ikke
        const date = a.closest('.row')?.querySelector('span')?.innerText;
        const prev = snap(); a.click();
        const s = Date.now(); while (Date.now() - s < 4000) { await sleep(150); if (snap() !== prev) break; }
        await sleep(150);
        const P = (typeof pos !== 'undefined' && pos && pos.lat) ? pos : null;
        const L = fld('computedField3'), W = fld('computedField4');
        __c.push({
          dato: date, art: sp[0]?.innerText.trim(),
          laengde_cm: /cm/i.test(L) ? num(L) : null,
          vaegt_kg: /kg/i.test(W) ? num(W) : (/kg/i.test(L) ? num(L) : null),
          kondition: num(fld('computedField1').replace(/^[^:]*:/, '')) || null,
          agn: fld('computedField8').replace(/^Agn:\s*/, ''),
          sted: fld('computedField7').replace(/^Sted:\s*/, ''),
          kommentar: fld('inputTextarea1'),
          lat_ca: P ? r1(P.lat) : null, lng_ca: P ? r1(P.lng) : null
        });
        await sleep(250);                                             // skån DTU's server
      }
      try { localStorage.setItem('__c', JSON.stringify(__c)); } catch (e) {}
      if (!await older()) break;
      __page++; await sleep(400);
    }
  } catch (e) { __err = String(e); }
  __done = true;
})();
// Husk: positioner kan være overtaget fra forrige fangst – se CLAUDE.md.
