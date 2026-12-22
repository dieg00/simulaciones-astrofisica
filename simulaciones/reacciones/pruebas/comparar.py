"""Contrasta validar.js con herramientas independientes: mpmath (funciones de Coulomb), pynucastro y SciPy.
Uso: node validar.js v.json && python comparar.py v.json   (pip install mpmath scipy pynucastro)"""
import json, sys, numpy as np, mpmath as mp
from scipy.integrate import solve_ivp
from pynucastro.rates import ReacLibLibrary
v = json.load(open(sys.argv[1])); HC = 197.3269804; E2 = 1.43996448
peor = 0
for t in v["tunel"]:
    k = mp.sqrt(2 * t["mu"] * t["E"]) / HC; K = mp.sqrt(2 * t["mu"] * (t["E"] + 40)) / HC
    eta = t["zz"] * E2 * t["mu"] / (HC**2 * k)
    H = lambda r: mp.coulombg(0, eta, k * r) + 1j * mp.coulombf(0, eta, k * r)
    mp.mp.dps = 40
    P = 4 * K * k / abs(mp.diff(H, t["R"]) + 1j * K * H(t["R"]))**2
    e = abs(float(P) / t["P"] - 1); peor = max(peor, e); print(t["a"], t["b"], t["E"], float(P), t["P"], "%.1e" % e)
print("tunel: error maximo", peor)
lib = {}
for r in ReacLibLibrary().get_rates():
    n = lambda l: " ".join(sorted("n p d t".split()[["n", "p", "d", "t"].index(str(x).lower())] if str(x).lower() in "n p d t".split() else x.raw if hasattr(x, "raw") else str(x).lower() for x in l))
    lib.setdefault(n(r.reactants) + ">" + n(r.products), []).append(r)
ids = v["reacs"]; falta = [i for i in ids if i not in lib]
print("sin pareja:", falta[:8], len(falta))
e = [abs(sum(x.eval(3e7) for x in lib[i]) / t - 1) for i, t in zip(ids, v["tasas"]) if i in lib and t > 1e-200]
print("tasas comparadas:", len(e), "error maximo", max(e))
from math import factorial
from collections import Counter
for red in v["redes"]:
    esp = list(red["XF"]); ix = {n: i for i, n in enumerate(esp)}
    A = np.array([{"n": 1, "p": 1, "d": 2}.get(n) or int("".join(c for c in n if c.isdigit())) for n in esp])
    Z = {n: 0 for n in esp}
    R = []
    for i in ids:
        r, p = (s.split() for s in i.split(">"))
        S = np.zeros(len(esp))
        for x in r: S[ix[x]] -= 1
        for x in p: S[ix[x]] += 1
        base = [x for x in lib[i]]
        for x in base:
            for q in x.nuclei if hasattr(x, "nuclei") else list(x.reactants) + list(x.products):
                nm = str(q).lower()
                if nm in Z: Z[nm] = q.Z
        ec = sum(x.eval(red["T"]) for x in base if x.label.strip() == "ec"); ne = sum(x.eval(red["T"]) for x in base if x.label.strip() != "ec")
        R.append(([ix[x] for x in r], S, ec, ne, np.prod([factorial(c) for c in Counter(r).values()])))
    Z["p"] = Z["d"] = 1; Zv = np.array([Z[n] for n in esp]); rho = red["rho"]
    M = np.array([x[1] for x in R]).T
    def f(t, Y):
        ye = Zv @ Y
        return M @ np.array([(ec * rho * ye + ne) * rho**(len(r) - 1) * np.prod(Y[r]) / s for r, _, ec, ne, s in R])
    def jac(t, Y):
        ye = Zv @ Y; J = np.zeros((len(esp),) * 2)
        for r, S, ec, ne, s in R:
            for q in range(len(r)):
                J[:, r[q]] += S * (ec * rho * ye + ne) * rho**(len(r) - 1) * np.prod(Y[[r[j] for j in range(len(r)) if j != q]]) / s
        return J
    Y0 = np.array([red["X"].get(n, 0) for n in esp]) / A; Y0 /= Y0 @ A
    s = solve_ivp(f, (0, red["a"] * 3.15576e7), Y0, method="BDF", jac=jac, rtol=1e-8, atol=1e-20)
    X = s.y[:, -1] * A; mio = np.array(list(red["XF"].values()))
    print("T=%.3g:" % red["T"], s.status, "max |dX| = %.1e" % np.abs(X - mio).max(), esp[np.abs(X - mio).argmax()])
