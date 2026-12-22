"""Estados heliocentricos en J2000 (JD 2451545.0 TDB) desde la efemeride JPL DE421, en ecliptica J2000."""
import numpy as np, sys, os, json, math
D = sys.argv[1]
L = lambda n: np.load(os.path.join(D, n + '.npy'))
c = L('constants'); K = {(k.decode() if isinstance(k, bytes) else str(k)): float(v) for k, v in c}
j0, j1 = K['jalpha'], K['jomega']; jd = 2451545.0; AU = K['AU']
def pv(n):
    s = L('jpl-' + n); dt = (j1 - j0) / s.shape[0]; i = int((jd - j0) // dt); x = 2 * (jd - j0 - i * dt) / dt - 1
    p = [np.polynomial.chebyshev.chebval(x, s[i, k]) for k in range(3)]
    v = [np.polynomial.chebyshev.chebval(x, np.polynomial.chebyshev.chebder(s[i, k])) * 2 / dt for k in range(3)]
    return np.array(p + v)
eps = math.radians(84381.448 / 3600); ce, se = math.cos(eps), math.sin(eps)
sun = pv('sun'); out = []
gms = K['GMS']
for nom, arch, gm in [('Mercurio','mercury','GM1'),('Venus','venus','GM2'),('Tierra','earthmoon','GMB'),('Marte','mars','GM4'),('Júpiter','jupiter','GM5'),('Saturno','saturn','GM6'),('Urano','uranus','GM7'),('Neptuno','neptune','GM8')]:
    q = (pv(arch) - sun) / AU; q[3:] *= 365.25
    r = [q[0], ce*q[1]+se*q[2], -se*q[1]+ce*q[2], q[3], ce*q[4]+se*q[5], -se*q[4]+ce*q[5]]
    out.append(dict(n=nom, m=K[gm]/gms, s=[float(x) for x in r]))
mu = 0.01720209895**2 * 365.25**2
for o in out:
    r, v = np.array(o['s'][:3]), np.array(o['s'][3:]); R = np.linalg.norm(r); h = np.cross(r, v); e = np.cross(v, h)/mu - r/R
    o['a'] = 1/(2/R - v@v/mu); print(o['n'], o['m'], round(o['a'], 6), round(float(np.linalg.norm(e)), 6), round(math.degrees(math.acos(h[2]/np.linalg.norm(h))), 4), file=sys.stderr)
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)
