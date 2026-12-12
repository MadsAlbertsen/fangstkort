"""Bygger sidens datafiler ud fra data/raw.json (hentet med tools/scrape.mjs).

Skriver fangster.json (kort), rekorder.json (top 10 pr. art) og seneste.json (de tre nyeste måneder).
Regler: se "Faste regler for data" i CLAUDE.md. Kør:  python3 tools/build.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STK = re.compile(r'^(.*?)\s*\((\d+)\s*stk\.?\)\s*$')

# Konditionsfaktor K = 100 * vægt(g) / længde(cm)^3. Uden for [0,5; max] regnes som tastefejl.
K_MIN, K_MAX = 0.5, 2.2
K_MAX_ART = {'Gedde': 1.3, 'Sandart': 1.3, 'Laks': 1.6, 'Havørred': 1.7, 'Bækørred': 1.8, 'Søørred': 1.8}
UDELAD_REKORD_ART = {'Stør', 'Guldørred', 'Kildeørred'}   # put & take
DK = (7.6, 54.4, 15.4, 57.9)          # lng/lat-ramme for Danmark, samme som kortets B i index.html


def i_dk(r):
    return r['lat'] is not None and DK[0] <= r['lng'] <= DK[2] and DK[1] <= r['lat'] <= DK[3]


def clean(s):
    return (s or '').strip().strip('"').strip()


def load():
    raw = json.loads((ROOT / 'data/raw.json').read_text())
    out = []
    for r in raw:
        art = clean(r['art'])
        if not art or not r.get('dato'):              # sker i kilden (1 ud af 2.019 i dec. 2026)
            continue
        m = STK.match(art)
        n = int(m.group(2)) if m else 1
        if m:
            art = m.group(1).strip()
        d, mo, y = (int(x) for x in r['dato'].split('-'))
        out.append(dict(r, art=art, n=n, sted=clean(r['sted']), agn=clean(r['agn']), d=d, m=mo, y=y))
    return out


def kort(rows, paalidelig=None):
    """Én række pr. fangst med position. Positionen er upålidelig, når en fangst uden position har
    arvet den forriges: drop den, hvis den er identisk med forrige fangsts, og stedet er et andet."""
    S, B, P, R = [], [], [], []
    idx = lambda lst, v: lst.index(v) if v in lst else (lst.append(v) or len(lst) - 1)
    prev = None
    for r in rows:
        ok = r['lat'] is not None and not (prev and (r['lat'], r['lng']) == (prev['lat'], prev['lng'])
                                           and r['sted'].lower() != prev['sted'].lower())
        ok_pos = ok
        ok = ok and i_dk(r)
        prev = r
        if paalidelig is not None and r['lat'] is not None and ok_pos:
            paalidelig.add(id(r))
        if not ok:
            continue
        R.append([round(r['lat'] * 10), round(r['lng'] * 10), r['y'] - 2000, r['m'], idx(S, r['art']),
                  idx(B, r['agn']) if r['agn'] else -1, idx(P, r['sted']), r['n']])
    return {'s': S, 'b': B, 'p': P, 'r': R}


def k_ok(r):
    k = 100 * r['vaegt_kg'] * 1000 / r['laengde_cm'] ** 3
    return K_MIN <= k <= K_MAX_ART.get(r['art'], K_MAX)


def rekorder(rows, kort_rows):
    """Top 10 pr. art blandt vejede enkeltfisk i Danmark. Udland afgøres ud fra stednavnet (data/rettelser.json)
    og ud fra positionen, når den er pålidelig (dvs. kom med på kortet)."""
    ret = json.loads((ROOT / 'data/rettelser.json').read_text())
    udland = lambda r: any(u in r['sted'].lower() for u in ret['udland']) or (id(r) in kort_rows and not i_dk(r))
    vis = lambda s: ret['sted'].get(s, s[:1].upper() + s[1:])
    seen, by = set(), {}
    for r in rows:
        if r['n'] != 1 or not r['vaegt_kg'] or not r['laengde_cm'] or r['art'] in UDELAD_REKORD_ART or not k_ok(r) or udland(r):
            continue
        key = (r['art'], r['vaegt_kg'], r['laengde_cm'], r['dato'], r['sted'])
        if key in seen:
            continue
        seen.add(key)
        by.setdefault(r['art'], []).append(r)
    out = []
    for art, lst in by.items():
        lst.sort(key=lambda r: -r['vaegt_kg'])     # stabil: ved lige vægt står den nyeste først
        top = [[r['vaegt_kg'], r['laengde_cm'], r['dato'], vis(r['sted']),
                ret['agn'].get(f"{r['dato']}|{art}|{r['vaegt_kg']}", r['agn'])] for r in lst[:10]]
        out.append([art, len(lst), top])
    out.sort(key=lambda x: -x[1])
    return out


def seneste(rows):
    months = []
    for r in rows:
        if (r['y'], r['m']) not in months:
            months.append((r['y'], r['m']))
    keep = set(sorted(months)[-3:])
    out = [[r['dato'], r['art'], r['laengde_cm'], r['vaegt_kg'], r['agn'], r['sted']] for r in rows if (r['y'], r['m']) in keep]
    out.sort(key=lambda x: (x[0][6:], x[0][3:5], x[0][:2]), reverse=True)
    return out


def dump(name, obj):
    j = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    if isinstance(obj, dict):                       # én linje pr. nøgle, så git-diffs er til at læse
        txt = '{' + ',\n'.join(f'{j(k)}:{j(v)}' for k, v in obj.items()) + '}'
    else:
        txt = j(obj)
    (ROOT / name).write_text(txt + '\n')


if __name__ == '__main__':
    rows = load()
    paalidelig = set()
    dump('fangster.json', kort(rows, paalidelig))
    dump('rekorder.json', rekorder(rows, paalidelig))
    dump('seneste.json', seneste(rows))
    print(f'{len(rows)} fangster bygget')
