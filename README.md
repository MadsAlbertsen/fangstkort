# Fangstkort Danmark

**Siden: https://madsalbertsen.github.io/fangstkort/**

En lystfiskerside med kort, rekorder, fredningstider og vejr.

> **Om data:** Fangsterne kommer fra DTU Aquas [Fangstjournalen](https://fangstjournalen.dtu.dk/). Vi bruger **kun de offentlige "pralefangster"**: de fangster, som lystfiskerne selv har valgt at dele offentligt på Fangstjournalens hjemmeside. Vi har ikke adgang til og har ikke kigget på Fangstjournalens øvrige data, som er private. Dataene tilhører DTU Aqua og fiskerne. Projektet er ikke lavet af eller i samarbejde med DTU.

| Fane | Indhold |
|---|---|
| **Nu** | Hvad der typisk fanges på denne tid af året, vejr, sol og måne, hvad der er fredet i dag, og tips |
| **Kort** | Offentligt delte fangster samlet i felter på ca. 10 km, med filtre for art, måned og år |
| **Rekorder** | Top 10 pr. art fra Fangstjournalen og de officielle danske rekorder samt artsfakta fra DTU Aqua |
| **Seneste** | Fangster fra de tre seneste måneder |
| **Regler** | Fredningstider og mindstemål som kalender |
| **Indberet fangst ↗** | Link til DTU Aquas Fangstjournalen, hvor du kan registrere dine egne fangster. Fangster, du deler offentligt der, kommer med her |

## Sådan virker det

Siden er statisk: én HTML-fil plus JSON-data, uden build-trin. Den kører direkte fra GitHub Pages. Vejret hentes live fra [Open-Meteo](https://open-meteo.com/) i browseren.

Fangstdata opdateres automatisk af en GitHub Action ([`update.yml`](.github/workflows/update.yml)):

1. **Hent.** [`tools/scrape.mjs`](tools/scrape.mjs) åbner Fangstjournalens offentlige "pralefangster" i headless Chromium og læser fangsterne én for én. Hver nat hentes kun de nyeste. Den 1. i måneden hentes alt igen, så rettelser og sletninger også kommer med. Fiskernes navne og kommentarer bliver aldrig læst.
2. **Gem.** Rådata ligger i [`data/raw.json`](data/raw.json): dato, art, længde, vægt, agn, sted og position rundet til 0,1°.
3. **Byg.** [`tools/build.py`](tools/build.py) laver `fangster.json`, `rekorder.json` og `seneste.json` ud fra rådata.
4. **Udgiv.** Hvis noget er ændret, committer workflowet, og GitHub Pages opdaterer siden.

Kører du workflowet i hånden (Actions → *Opdatér fangster* → *Run workflow*), kan du vælge `full` for at hente alt igen.

## Filer

| Fil | Indhold | Opdateres |
|---|---|---|
| `index.html` | Hele siden: CSS, HTML og JS. Bruger [d3](https://d3js.org/) fra cdnjs | i hånden |
| `fangster.json` | Kortets fangster: arter, agn, steder og rækker `[lat×10, lng×10, år−2000, måned, art, agn, sted, antal]` | automatisk |
| `rekorder.json` | Top 10 pr. art: `[art, antal vejede, [[kg, cm, dato, sted, agn], …]]` | automatisk |
| `seneste.json` | De tre seneste måneder: `[dato, art, cm, kg, agn, sted]` | automatisk |
| `data/raw.json` | Rådata fra Fangstjournalen (uden navne og kommentarer) | automatisk |
| `data/status.json` | Dato for seneste hentning | automatisk |
| `data/rettelser.json` | Udenlandske stednavne og pænere navne til rekordlisten | i hånden |
| `regler.json` | Fredningstider og mindstemål | i hånden, før hver sæson |
| `danske_rekorder.json` | Officielle danske rekorder | i hånden |
| `dtu.json` | Artsfakta og nøgletal fra DTU Aqua | i hånden |
| `tips.json` | Tips skrevet om fra fiskernes kommentarer, uden navne | i hånden |
| `land.json` | Kystlinjer (Natural Earth 10m via world-atlas) | fast |
| `tools/scraper-konsol.js` | Samme hentning som et script til browserkonsollen, til manuel brug | – |
| `CLAUDE.md` | Projektnoter: datakilder, kendte fejl i kilden og faste regler | – |

## Kør lokalt

```sh
python3 -m http.server 8765        # siden på http://localhost:8765 (skal serveres over http, ikke file://)

python3 tools/build.py             # byg datafilerne igen ud fra data/raw.json

npm install --no-save playwright@1.49.1 && npx playwright install chromium
node tools/scrape.mjs              # hent nye fangster (--mode=full for alle)
```

## Datahensyn

- Fiskernes navne gemmes og vises aldrig. Positioner rundes til ca. 10 km, ligesom Fangstjournalen selv skjuler den præcise position.
- Hentningen holder pauser mellem hver fangst for ikke at belaste DTU's server.
- Fangstjournalen har en kendt fejl: en fangst uden position kan arve den forrige fangsts position. Sådanne positioner sorteres fra.
- Rekorder tæller kun enkeltfisk. Tydelige tastefejl, hvor vægt og længde ikke passer sammen, sorteres fra ved hjælp af konditionsfaktoren.

## Kilder

- Fangster: [Fangstjournalen, DTU Aqua](https://fangstjournalen.dtu.dk/)
- Artsfakta: DTU Aqua, *Status på 18 fiskearter i dansk lystfiskeri* (2023), Skov m.fl. 2022 (*Fisheries Research*) og DTU Aqua-rapport 339-2019
- Officielle rekorder: [Danskefiskerekorder.dk](https://www.danskefiskerekorder.dk/danske-rekorder/rekordliste/)
- Regler: [Miljøstyrelsen](https://mst.dk/borger/lyst-og-fritidsfiskeri/mindstemaal-og-fredningstider). Reglerne på siden er forenklede, så tjek altid de gældende regler.
- Kystlinjer: [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas)
- Vejr: [Open-Meteo](https://open-meteo.com/)

## Forslag og fejl

Har du en idé til siden, så brug boksen **Forslag til siden** nederst på siden, eller [opret et forslag](https://github.com/MadsAlbertsen/fangstkort/issues/new?template=forslag.yml) direkte her på GitHub. Forslag får etiketten `forslag`.

## Licens

Koden (HTML, JS, scripts og workflows) er under [MIT-licensen](LICENSE). Licensen dækker ikke dataene. Fangstdata tilhører DTU Aqua og de fiskere, der har delt dem, og artsfakta, rekorder og regler tilhører de kilder, der er nævnt ovenfor.
