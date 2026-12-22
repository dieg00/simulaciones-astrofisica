"""Genera datos.js a partir de datos publicados (pip download --no-deps pynucastro).

  - Masas nucleares: AME2020 (Wang et al. 2021). Vidas medias: NUBASE2020.
  - Tasas: JINA REACLIB (Cyburt et al. 2010), edicion 2025-03-30.

Uso: python generar_datos.py <carpeta pynucastro> <salida datos.js>
"""
import json, os, sys

PN, OUT = sys.argv[1:3]
SIM = ("n H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn").split()
RED = ("n p d he3 he4 li7 be7 b8 c12 c13 n13 n14 n15 o15 o16 o17 o18 f17 f18 f19 ne20 ne21 ne22 "
       "na21 na22 na23 mg24 mg25 mg26 al27 si28").split()
EXTRA = [("he4 si28", "s32"), ("he4 s32", "ar36"), ("he4 ar36", "ca40"), ("he4 ca40", "ti44"),
         ("he4 ti44", "cr48"), ("he4 cr48", "fe52"), ("he4 fe52", "ni56"), ("ni56", "co56"), ("co56", "fe56"),
         ("o16 o16", "he4 si28"), ("o16 o16", "p p31"), ("n fe58", "fe59"), ("fe59", "co59"), ("si28", "he4 mg24")]


def tabla(f):
    d = {}
    for l in open(os.path.join(PN, "nucdata/AtomicMassEvaluation", f)):
        s = l.split()
        if len(s) >= 3 and s[0].isdigit() and s[1].isdigit():
            d[int(s[1]), int(s[0])] = s[2]
    return d


masa, vida = tabla("mass_excess2020.txt"), tabla("halflife2020.txt")


def za(n):
    if n in ("n", "p", "d"):
        return {"n": (0, 1), "p": (1, 1), "d": (1, 2)}[n]
    s = n.rstrip("0123456789")
    return SIM.index(s.capitalize()), int(n[len(s):])


lin = open(os.path.join(PN, "data/reaclib_default2_20250330")).read().split("\n")
NENT = {1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 2, 8: 3, 9: 3, 10: 4, 11: 1}
extra = {(tuple(sorted(a.split())), tuple(sorted(b.split()))) for a, b in EXTRA}
tasas = {}
for i in range(0, len(lin) - 3, 4):
    cap = lin[i].strip()
    if not cap.isdigit():
        continue
    l1 = lin[i + 1]
    nuc = [n for n in (l1[5 + 5 * j:10 + 5 * j].strip() for j in range(6)) if n]
    k = NENT[int(cap)]
    r, p = tuple(sorted(nuc[:k])), tuple(sorted(nuc[k:]))
    red = all(n in RED for n in nuc)
    if not red and (r, p) not in extra:
        continue
    if sum(za(n)[1] for n in r) != sum(za(n)[1] for n in p):
        continue
    a = [float(lin[i + 2][13 * j:13 * j + 13]) for j in range(4)] + [float(lin[i + 3][13 * j:13 * j + 13]) for j in range(3)]
    et = l1[43:47].strip()
    t = tasas.setdefault(" ".join(r) + ">" + " ".join(p), {"r": r, "p": p, "red": int(red), "s": []})
    t["s"].append({"a": a, "ec": int(et == "ec"), "ref": et})

nucs = sorted(set(RED) | {"be8", "fe56"} | {n for t in tasas.values() for n in t["r"] + t["p"]}, key=lambda n: (za(n)[0], za(n)[1]))
N = {}
for n in nucs:
    z, a = za(n)
    v = vida.get((z, a), "stable")
    N[n] = {"Z": z, "A": a, "d": float(masa[z, a]), "t": None if v == "stable" else float(v)}
# energia de enlace por nucleon: el isobaro mas ligado de cada A
mejor = {}
for (z, a), d in masa.items():
    b = (z * 7.288971064 + (a - z) * 8.0713181 - float(d)) / a
    if a not in mejor or b > mejor[a][1]:
        mejor[a] = [z, round(b, 4)]
with open(OUT, "w") as fh:
    fh.write("// Generado por herramientas/generar_datos.py. Fuentes: AME2020, NUBASE2020, JINA REACLIB 2025-03-30.\n")
    fh.write("(typeof self!=='undefined'?self:globalThis).DATOS={\nred:" + json.dumps(RED) + ",\nnucleos:{\n")
    fh.write(",\n".join(json.dumps(n) + ":" + json.dumps(v) for n, v in N.items()))
    fh.write("},\nenlace:" + json.dumps([[a] + mejor[a] for a in sorted(mejor) if a <= 240]))
    fh.write(",\ntasas:{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(v, separators=(",", ":")) for k, v in tasas.items()) + "}};\n")
print(len(N), "nucleos,", len(tasas), "reacciones")
