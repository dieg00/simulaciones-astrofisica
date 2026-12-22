"""Convierte los datos publicados al formato compacto que lee motor.js.

Fuentes (se obtienen de PyPI: `pip download --no-deps rm-tables pynucastro`):
  - Opacidades OPAL (Iglesias & Rogers 1996) y Ferguson et al. (2005), mezcla GN93.
  - Tasas nucleares JINA REACLIB (Cyburt et al. 2010), edicion 2025-03-30.
  - Perdidas por neutrinos termicos: Itoh et al. (1996), rutina sneut5.

Uso: python generar_datos.py <carpeta rm_tables> <carpeta pynucastro> <salida>
"""
import json, os, sys
import numpy as np
from scipy.interpolate import CubicSpline

RM, PN, OUT = sys.argv[1:4]
LT = np.round(np.arange(3.30, 8.7001, 0.05), 4)   # log10 T
LR = np.arange(-8, 1.01, 0.5)                      # log10 rho/T6^3
XS = [0.0, 0.1, 0.2, 0.35, 0.5, 0.7, 0.8]

opal = np.load(os.path.join(RM, "data/opal_type1.npz"))
ferg = np.load(os.path.join(RM, "data/ferguson_f05_g93.npz"))


def fila(a, x):
    """Rellena los huecos de la tabla con el ultimo valor tabulado en T."""
    a = a.copy()
    for j in range(a.shape[1]):
        ok = np.isfinite(a[:, j])
        a[:, j] = np.interp(x, x[ok], a[ok, j])
    return a


def opal_tabla(conj, X, Z, dc=0.0, do=0.0):
    c = (np.abs(opal[conj + "::X"] - X) < 1e-5) & (np.abs(opal[conj + "::Z"] - Z) < 1e-5)
    c &= (np.abs(opal[conj + "::dXc"] - dc) < 1e-4) & (np.abs(opal[conj + "::dXo"] - do) < 1e-4)
    i = np.flatnonzero(c)
    assert len(i) >= 1, (conj, X, Z, dc, do)
    t = opal["log_T"].astype(float)
    k = fila(opal[conj + "::kappa"][i[0]].astype(float), t)
    return CubicSpline(t, k, axis=0)(np.clip(LT, 3.75, 8.7))


def ferg_tabla(X, Z):
    i = np.flatnonzero((np.abs(ferg["X"] - X) < 1e-5) & (np.abs(ferg["Z"] - Z) < 1e-6))
    t = ferg["log_T"].astype(float)[::-1]
    k = fila(ferg["kappa"][i[0]].astype(float)[::-1], t)
    return CubicSpline(t, k, axis=0)(np.clip(LT, 2.7, 4.5))


def ent(a):
    return [int(v) for v in np.round(a * 1000).ravel()]


def en_z(f, zs, Z):
    """Interpola log(kappa) en log Z (Lagrange sobre los Z publicados)."""
    if min(abs(z - Z) for z in zs) < 1e-6:
        return f(Z)
    s = 0
    for a in zs:
        s = s + f(a) * np.prod([np.log(Z / b) / np.log(a / b) for b in zs if b != a])
    return s


w = np.clip((LT - 3.80) / 0.20, 0, 1)[:, None]     # empalme entre 10^3.8 y 10^4.0 K
w = w * w * (3 - 2 * w)
for Z in (0.001, 0.004, 0.01, 0.018, 0.03):
    zs = [0.01, 0.02, 0.03]
    tabs = [ent((1 - w) * en_z(lambda z: ferg_tabla(X, z), zs, Z)
                + w * en_z(lambda z: opal_tabla("GN93hz", X, z), zs, Z)) for X in XS]
    g = lambda z: "Gz%03d.x00" % round(z * 1000)
    out = {"Z": Z, "X": XS, "logT0": 3.30, "dlogT": 0.05, "nT": len(LT), "logR0": -8.0,
           "dlogR": 0.5, "nR": len(LR), "kappa": tabs,
           "C": ent(en_z(lambda z: opal_tabla(g(z), 0, z, 1 - z, 0), zs, Z)),
           "O": ent(en_z(lambda z: opal_tabla(g(z), 0, z, 0, 1 - z), zs, Z))}
    with open(os.path.join(OUT, "opacidad_z%03d.json" % round(Z * 1000)), "w") as fh:
        json.dump(out, fh, separators=(",", ":"))

# ---- tasas ----
QUIERO = {
    "pp": ("p p", "d"), "he3he3": ("he3 he3", "p p he4"), "he3he4": ("he4 he3", "be7"),
    "be7e": ("be7", "li7"), "be7p": ("p be7", "b8"), "c12p": ("p c12", "n13"),
    "c13p": ("p c13", "n14"), "n14p": ("p n14", "o15"), "n15pa": ("p n15", "he4 c12"),
    "n15pg": ("p n15", "o16"), "o16p": ("p o16", "f17"), "aaa": ("he4 he4 he4", "c12"),
    "c12a": ("he4 c12", "o16"), "n14a": ("he4 n14", "f18"), "o16a": ("he4 o16", "ne20"),
    "ne20a": ("he4 ne20", "mg24"), "cc_a": ("c12 c12", "he4 ne20"), "cc_p": ("c12 c12", "p na23"),
}
NENT = {1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 2, 8: 3, 9: 3, 10: 4, 11: 1}
lin = open(os.path.join(PN, "data/reaclib_default2_20250330")).read().split("\n")
busca = {(tuple(sorted(a.split())), tuple(sorted(b.split()))): k for k, (a, b) in QUIERO.items()}
tasas = {k: {"etiquetas": [], "a": []} for k in QUIERO}
for i in range(0, len(lin) - 3, 4):
    cap = lin[i].strip()
    if not cap.isdigit():
        continue
    l1 = lin[i + 1]
    nuc = [l1[5 + 5 * j:10 + 5 * j].strip() for j in range(6)]
    nuc = [n for n in nuc if n]
    n = NENT[int(cap)]
    k = busca.get((tuple(sorted(nuc[:n])), tuple(sorted(nuc[n:]))))
    if k is None or l1[47:48] == "v":
        continue
    a = [float(lin[i + 2][13 * j:13 * j + 13]) for j in range(4)]
    a += [float(lin[i + 3][13 * j:13 * j + 13]) for j in range(3)]
    tasas[k]["etiquetas"].append(l1[43:48].strip())
    tasas[k]["a"].append(a)
for k, v in tasas.items():
    assert v["a"], k
    print(k, v["etiquetas"])

# ---- neutrinos termicos: log10 de erg/g/s con mu_e = 2, A = 16, Z = 8 ----
sys.path.insert(0, os.path.dirname(PN.rstrip("/")))
from pynucastro.neutrino_cooling.sneut5_mod import sneut5
lt = np.arange(7.5, 9.401, 0.05); lr = np.arange(0, 9.01, 0.25)
nu = [[max(-60.0, float(np.log10(max(1e-60, sneut5(10**r, 10**t, abar=16.0, zbar=8.0))))) for r in lr] for t in lt]
json.dump({"reaclib": tasas,
           "neutrinos": {"logT0": 7.5, "dlogT": 0.05, "nT": len(lt), "logRho0": 0, "dlogRho": 0.25,
                         "nRho": len(lr), "v": [int(round(v * 1000)) for f in nu for v in f]}},
          open(os.path.join(OUT, "nuclear.json"), "w"), separators=(",", ":"))
