/* Marea de equilibrio en la Tierra con las posiciones reales de la Luna y el Sol.
 * Posiciones: Meeus, Astronomical Algorithms, caps. 25 y 47, con los terminos mayores (error de unas centesimas de grado).
 * Vectores en km, ejes ecuatoriales: z al polo norte, x al equinoccio. */
const G2R = Math.PI / 180, s = (g) => Math.sin(g * G2R), c = (g) => Math.cos(g * G2R);
export const RT = 6371, GMT = 398600.44, GML = 4902.8, GMS = 1.32712440e11, UA = 149597870.7, g0 = 9.81e-3; // km, s
/* 1 + k - h: la Tierra solida tambien se deforma y resta parte de la marea del mar */
export const GAMMA2 = 0.69;
export const dias = (ms) => ms / 86400000 + 2440587.5 - 2451545;
const LON = [[6288774, 0, 0, 1, 0], [1274027, 2, 0, -1, 0], [658314, 2, 0, 0, 0], [213618, 0, 0, 2, 0], [-185116, 0, 1, 0, 0], [-114332, 0, 0, 0, 2], [58793, 2, 0, -2, 0], [57066, 2, -1, -1, 0], [53322, 2, 0, 1, 0], [45758, 2, -1, 0, 0], [-40923, 0, 1, -1, 0], [-34720, 1, 0, 0, 0], [-30383, 0, 1, 1, 0]];
const DIS = [[-20905355, 0, 0, 1, 0], [-3699111, 2, 0, -1, 0], [-2955968, 2, 0, 0, 0], [-569925, 0, 0, 2, 0], [246158, 2, 0, -2, 0], [-204586, 2, -1, 0, 0], [-170733, 2, 0, 1, 0], [-152138, 2, -1, -1, 0], [-129620, 0, 1, -1, 0], [108743, 1, 0, 0, 0], [104755, 0, 1, 1, 0], [48888, 0, 1, 0, 0]];
const LAT = [[5128122, 0, 0, 0, 1], [280602, 0, 0, 1, 1], [277693, 0, 0, 1, -1], [173237, 2, 0, 0, -1], [55413, 2, 0, -1, 1], [46271, 2, 0, -1, -1], [32573, 2, 0, 0, 1]];
export function lunaEcl(d) {
  const T = d / 36525, L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, N = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T, E = 1 - 0.002516 * T;
  const suma = (t, f) => t.reduce((a, [k, i, j, l, m]) => a + k * (j ? E : 1) * f(i * D + j * M + l * N + m * F), 0);
  return { lon: L + suma(LON, s) / 1e6, lat: suma(LAT, s) / 1e6, r: 385000.56 + suma(DIS, c) / 1000, fase: D };
}
export function solEcl(d) { const g = 357.529 + 0.98560028 * d; return { lon: 280.459 + 0.98564736 * d + 1.915 * s(g) + 0.02 * s(2 * g), lat: 0, r: (1.00014 - 0.01671 * c(g) - 0.00014 * c(2 * g)) * UA }; }
const ecuat = ({ lon, lat, r }, d) => { const e = 23.439 - 3.6e-7 * d, x = r * c(lat) * c(lon), y = r * c(lat) * s(lon), z = r * s(lat); return [x, y * c(e) - z * s(e), y * s(e) + z * c(e)]; };
export const luna = (d) => ecuat(lunaEcl(d), d), sol = (d) => ecuat(solEcl(d), d);
export const sidereo = (d) => ((280.46061837 + 360.98564736629 * d) % 360 + 360) % 360;
/* direccion de un lugar de la superficie en el instante d */
export const lugar = (lat, lon, d) => { const a = lon + sidereo(d); return [c(lat) * c(a), c(lat) * s(a), s(lat)]; };
const pto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lon3 = (a) => Math.hypot(a[0], a[1], a[2]);
/* Aceleracion de marea en el punto u (unitario) por una masa gm situada en p: atraccion ahi menos atraccion en el centro. km/s2 */
export function marea(u, p, gm, atraccion = false) { const q = [p[0] - RT * u[0], p[1] - RT * u[1], p[2] - RT * u[2]], a = gm / lon3(q) ** 3, b = atraccion ? 0 : gm / lon3(p) ** 3; return [a * q[0] - b * p[0], a * q[1] - b * p[1], a * q[2] - b * p[2]]; }
/* Altura de la marea de equilibrio en metros. Potencial exacto, no solo el termino en 1/d^3 */
export function altura(u, p, gm) { const d = lon3(p), x = RT / d, m = pto(u, p) / d, z = x * x - 2 * x * m; return GAMMA2 * 1000 * gm / d / g0 * (1 / Math.sqrt(1 + z) - 1 - x * m); }
/* cambios: fd y fm multiplican la distancia y la masa de la Luna; conSol y conLuna */
export function cielo(d, q = {}) { const { fd = 1, fm = 1, conSol = true, conLuna = true } = q; return [{ p: luna(d).map((v) => v * fd), gm: conLuna ? GML * fm : 0 }, { p: sol(d), gm: conSol ? GMS : 0 }]; }
export const alturaEn = (lat, lon, d, q) => { const u = lugar(lat, lon, d); return cielo(d, q).reduce((a, o) => a + (o.gm ? altura(u, o.p, o.gm) : 0), 0); };
