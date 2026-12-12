# Fangstkort Danmark – overdragelse

En statisk lystfiskerside (HTML + JSON, ingen build), lavet til Peter. Siden kører i dag som Claude-artefakt
(https://claude.ai/artifact/11EgSuKszUgBbYw9papj7h, delt offentligt) og skal flyttes til GitHub Pages.

## Status og næste skridt

1. Repoet hedder i dag `MadsAlbertsen/fangskort` (stavefejl). Omdøb til `fangstkort` under Settings → Repository name.
2. Læg alle filer i denne mappe i repoets rod (branch `main`) og push.
3. Slå Pages til: Settings → Pages → Branch `main`, mappe `/ (root)`. Siden kommer på https://madsalbertsen.github.io/fangstkort/
4. Test i en rigtig browser, at vejret (Open-Meteo) virker på Nu-fanen. Det kunne ikke testes, før siden kom på Pages.

Lokal test: `python3 -m http.server 8765` i mappen, og åbn http://localhost:8765. Siden skal serveres over http, fordi den henter JSON med fetch.

## Filer

| Fil | Indhold |
|---|---|
| `index.html` | Hele siden: CSS, HTML og JS i én fil. Bruger d3 7.9.0 fra cdnjs. Faner via hash: `#nu`, `#kort`, `#rekorder`, `#seneste`, `#regler`, `#logbog` |
| `fangster.json` | Kortdata: `{s: arter[], b: agn[], p: steder[], r: [[lat*10, lng*10, år-2000, måned, artIdx, agnIdx, stedIdx, antal], …]}`. 1.375 fangster med position, 2010–2026 |
| `land.json` | Kystlinjer for DK og nabolande (Natural Earth 10m via npm `world-atlas@2`), afrundet til 0,001° |
| `rekorder.json` | Top 10 pr. art: `[art, antalVejede, [[kg, cm, dato, sted, agn], …]]` |
| `danske_rekorder.json` | Officielle danske rekorder: `[art, type, kg, null, sted, år]` |
| `dtu.json` | Artsfakta fra DTU Aqua pr. art (status, regler, nøgletal, kilder) |
| `seneste.json` | Fangster sep.–nov. 2026: `[dato, art, cm, kg, agn, sted]` |
| `regler.json` | Fredningstider og mindstemål: `{a: art, r: [{o: område, f: [["MM-DD","MM-DD"]], m: mindstemål, n: note}]}` |
| `tips.json` | 17 tips skrevet om fra fiskernes kommentarer, uden navne: `{a, m: måned, s: sted, t: tekst}` |
| `scraper.js` | Scriptet der hentede fangsterne fra Fangstjournalen (se nedenfor) |

## Datakilder og hvordan de blev hentet

**Fangstjournalen (DTU Aqua)** – https://fangstjournalen.dtu.dk/fangst.nsf/boasts.xsp
- Kun de offentlige "pralefangster" (2.019 stk. pr. 12. dec. 2026). Resten af databasen er privat og kræver aftale med DTU (fangstjournal@aqua.dtu.dk). Brugeren har valgt ikke at kontakte DTU.
- Siden er IBM Domino/XPages uden API. `scraper.js` køres i browserkonsollen på boasts-siden: den klikker hver fangst, læser detaljepanelet og bladrer med "Ældre". Ca. 25 min for alle. Resultatet ligger i `window.__c` og `localStorage['__c']`.
- Position læses fra sidens JS-variabel `pos`. Siden skjuler bevidst markøren (`hideMarker`), så positioner rundes til 0,1° (ca. 10 km).
- Kendt fejl i kilden: når en fangst ikke har nogen position, beholder `pos` den forrige fangsts værdi. Filtrér: drop en position, hvis den er identisk med forrige rækkes, og stedet er et andet.
- Feltet "foto" er upålideligt (altid sandt) og bruges ikke.
- Login-statistiksiden (fangstrater pr. lokalitet) kræver konto. Brugeren har en konto, men login skal tastes manuelt i browseren.

**Officielle rekorder** – https://www.danskefiskerekorder.dk/danske-rekorder/rekordliste/ (alle metoder og flue, ikke put & take)

**Regler** – https://mst.dk/borger/lyst-og-fritidsfiskeri/mindstemaal-og-fredningstider og BEK nr. 1198 af 07/06/2021. Forenklet. Tjek igen før hver sæson (fx torsk i vestlige Østersø 2026, ål forbudt 2026–28).

**DTU-tal** – DTU Aqua: Status på 18 fiskearter (2023); Skov m.fl. 2022, Fisheries Research, doi:10.1016/j.fishres.2022.106451; DTU Aqua-rapport 339-2019 (Fyn); Gundelund & Skov 2021, Marine Policy, doi:10.1016/j.marpol.2021.104602; Gundelund m.fl. 2023, Marine Policy, doi:10.1016/j.marpol.2023.105780.

## Faste regler for data

- Gem og vis aldrig fiskernes navne. Kommentarer bruges kun omskrevet og uden navne.
- Positioner altid rundet til 0,1°.
- Rekorder: kun enkeltfisk (ikke "(N stk.)"), kun Danmark, dedupliker, og fjern tastefejl via konditionsfaktor K = 100·vægt(g)/længde(cm)³: under 0,5 eller over 2,2 (gedde og sandart over 1,3, laks over 1,6, havørred over 1,7, bæk- og søørred over 1,8). Stør (put & take) og en "laks" fra USA er fjernet manuelt.
- Søg ikke oplysninger om privatpersoner (fx efter navn).

## Logbog

- Som Claude-artefakt: gemmes privat i `db` under `data/users/<id>/log/<id>` (artefaktet har capabilities `db` og `user`), ellers i `localStorage['fangstkort-logbog']`.
- På GitHub Pages: kun `localStorage` (pr. browser og enhed). Fangster flytter ikke automatisk mellem de to udgaver.

## Idéer, der ikke er lavet endnu

- Vis logbogens fangster på kortet.
- Eksport/import af logbogen som fil (så den kan flyttes mellem enheder på Pages).
- Opdatér data automatisk, fx månedligt med scraperen.
- fangstrapport.dk (en anden stor portal) svarede ikke, da vi prøvede.
