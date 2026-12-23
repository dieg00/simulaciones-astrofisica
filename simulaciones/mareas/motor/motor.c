/* Motor de particulas para la rotura por marea.
 *
 * Unidades del cuerpo que se rompe: su masa, su radio y G valen 1.
 * El cuerpo grande (planeta o agujero negro) es una masa puntual M fija en el origen.
 *
 *   - Gravedad propia: suma directa entre todas las particulas (SIMD de 4 en 4).
 *   - Gas y liquido: SPH con nucleo de Wendland C2, longitud de suavizado variable,
 *     terminos grad-h y viscosidad artificial de Monaghan.
 *   - Monton de rocas: esferas que se tocan (muelle, amortiguador y rozamiento), sin cohesion.
 *   - Orbita: cada particula avanza por su orbita de Kepler exacta en torno a M entre
 *     impulso e impulso, asi que el paso solo lo limita la fisica interna.
 */
#include <wasm_simd128.h>
#define API __attribute__((visibility("default")))
#define MAXN 6144
#define MAXV 220
#define NULO 0
extern double pow(double, double);
#define raiz __builtin_sqrt
#define raizf __builtin_sqrtf
#define PI 3.14159265358979323846

typedef double d; typedef float f;
enum { POLI = 0, LIQUIDO = 1, ROCAS = 2 };

static d X[MAXN][3], V[MAXN][3], A[MAXN][3], W[MAXN][3], T[MAXN][3]; /* W, T: giro de cada roca y su par */
static f px[MAXN] __attribute__((aligned(16))), py[MAXN] __attribute__((aligned(16))), pz[MAXN] __attribute__((aligned(16)));
static f e2[MAXN] __attribute__((aligned(16))), h2[MAXN] __attribute__((aligned(16)));
static f vx[MAXN], vy[MAXN], vz[MAXN];
static d Kp[MAXN]; /* entropia de cada particula: P = Kp rho^gama */
static f H[MAXN], rho[MAXN], Ps[MAXN], cs[MAXN], fi[MAXN], gx[MAXN], gy[MAXN], gz[MAXN];
/* vecinos de i con indice mayor que i */
static int nv[MAXN], vec[MAXN][MAXV], id[MAXN], ligada[MAXN];
static f sal[MAXN * 4];
static int N, NT, tipo; static d m, M, Rabs, gam, rhoMax, alfa, t, dtp, amort, freno, aMeta, sR, kR, B, rho0;
static d nuc[6], mlig, comido; static int listo;

API void *pX(void) { return X; } API void *pV(void) { return V; } API void *pSal(void) { return sal; } API void *pId(void) { return id; }
API void *pLig(void) { return ligada; } API void *pNuc(void) { return nuc; } API void *pRho(void) { return rho; } API void *pH(void) { return H; }
API void *pK(void) { return Kp; }
API void *pW(void) { return W; }
API int nVivas(void) { return N; } API d tiempo(void) { return t; } API d masaLigada(void) { return mlig; } API d masaComida(void) { return comido; } API d paso_dt(void) { return dtp; }
API void ponRadio(d s) { sR = s; } API void ponAmort(d a) { amort = a; } API void ponCentro(d M_, d R_) { M = M_; Rabs = R_; }
API void ponFreno(d tau, d meta) { freno = tau; aMeta = meta; } API d enFreno(void) { return freno; } API void ponVisc(d a) { alfa = a; }

/* Despues se escriben las posiciones, velocidades y entropias en X, V y Kp. */
API void inicia(int n, int tipo_, d gama, d radioRoca) {
  N = NT = n; tipo = tipo_; m = 1.0 / n; gam = gama; sR = radioRoca; alfa = tipo_ == LIQUIDO ? 0.15 : 0.2; t = 0; amort = 0; freno = 0; comido = 0; mlig = 1; listo = 0; dtp = 1e-3; M = 0; Rabs = 0;
  rho0 = 3 / (4 * PI); B = 0.6; kR = 60.0 * m / (radioRoca > 0 ? radioRoca * radioRoca * radioRoca : 1) * 0.0045;
  for (int i = 0; i < n; i++) { id[i] = i; W[i][0] = W[i][1] = W[i][2] = 0; ligada[i] = 1; fi[i] = -1e9f; H[i] = tipo == ROCAS ? 2.7 * sR : 2.45 * pow(4 * PI / 3 / n, 1.0 / 3); rho[i] = rho0; }
  for (int k = 0; k < 6; k++) nuc[k] = 0;
}
static void borra(int i) { int j = --N; if (i == j) return; for (int k = 0; k < 3; k++) { X[i][k] = X[j][k]; V[i][k] = V[j][k]; A[i][k] = A[j][k]; W[i][k] = W[j][k]; T[i][k] = T[j][k]; } H[i] = H[j]; Kp[i] = Kp[j]; rho[i] = rho[j]; id[i] = id[j]; fi[i] = fi[j]; ligada[i] = ligada[j]; }

/* ---- orbita de Kepler con variables universales ---- */
static void stumpff(d z, d *c0, d *c1, d *c2, d *c3) {
  int n = 0; while (z > 0.4 || z < -0.4) { z *= 0.25; n++; }
  *c3 = (1 - z / 20 * (1 - z / 42 * (1 - z / 72 * (1 - z / 110 * (1 - z / 156 * (1 - z / 210)))))) / 6;
  *c2 = (1 - z / 12 * (1 - z / 30 * (1 - z / 56 * (1 - z / 90 * (1 - z / 132 * (1 - z / 182)))))) / 2;
  *c1 = 1 - z * *c3; *c0 = 1 - z * *c2;
  for (; n; n--) { d a0 = *c0, a1 = *c1, a2 = *c2, a3 = *c3; *c3 = (a2 + a0 * a3) / 4; *c2 = a1 * a1 / 2; *c1 = a0 * a1; *c0 = 2 * a0 * a0 - 1; }
}
static void kepler(d *x, d *v, d dt) {
  if (M == 0) { for (int k = 0; k < 3; k++) x[k] += v[k] * dt; return; }
  d r0 = raiz(x[0] * x[0] + x[1] * x[1] + x[2] * x[2]), u = x[0] * v[0] + x[1] * v[1] + x[2] * v[2], b = 2 * M / r0 - v[0] * v[0] - v[1] * v[1] - v[2] * v[2];
  d s = dt / r0, c0, c1, c2, c3, r = r0, G1 = 0, G2 = 0, G3 = 0; s -= 0.5 * u * s * s / r0;
  for (int it = 0; it < 12; it++) { stumpff(b * s * s, &c0, &c1, &c2, &c3); G1 = s * c1; G2 = s * s * c2; G3 = s * s * s * c3; r = r0 * c0 + u * G1 + M * G2; d ds = (dt - r0 * G1 - u * G2 - M * G3) / r; s += ds; if (ds * ds < 1e-26 * s * s) break; }
  stumpff(b * s * s, &c0, &c1, &c2, &c3); G1 = s * c1; G2 = s * s * c2; G3 = s * s * s * c3; r = r0 * c0 + u * G1 + M * G2;
  d F = -M * G2 / r0, g = dt - M * G3, fp = -M * G1 / (r0 * r), gp = -M * G2 / r;
  for (int k = 0; k < 3; k++) { d a = x[k], w = v[k]; x[k] = a + (F * a + g * w); v[k] = w + (fp * a + gp * w); }
}

/* ---- gravedad y vecinos ---- */
static void local(void) {
  d c[3] = {0, 0, 0}, w[3] = {0, 0, 0};
  for (int k = 0; k < 3; k++) { c[k] = nuc[k]; w[k] = nuc[k + 3]; }
  for (int i = 0; i < N; i++) { px[i] = X[i][0] - c[0]; py[i] = X[i][1] - c[1]; pz[i] = X[i][2] - c[2]; vx[i] = V[i][0] - w[0]; vy[i] = V[i][1] - w[1]; vz[i] = V[i][2] - w[2]; f e = tipo == ROCAS ? 0.0f : 0.2f * H[i]; e2[i] = e * e + 1e-9f; h2[i] = H[i] * H[i]; }
}
static void gravedad(void) {
  local(); int n4 = (N + 3) & ~3; for (int i = N; i < n4; i++) { px[i] = 1e8f; py[i] = pz[i] = 1e8f; e2[i] = 1; h2[i] = 0; }
  const v128_t mag = wasm_i32x4_splat(0x5f1ffff9), k1 = wasm_f32x4_splat(0.703952253f), k2 = wasm_f32x4_splat(2.38924456f), holg = wasm_f32x4_splat(tipo == ROCAS ? 1.0f : 1.12f); f mf = m; int resto = N & 3;
  for (int i = 0; i < N; i++) {
    v128_t x = wasm_f32x4_splat(px[i]), y = wasm_f32x4_splat(py[i]), z = wasm_f32x4_splat(pz[i]), ei = wasm_f32x4_splat(e2[i]), hi = wasm_f32x4_splat(h2[i]);
    v128_t ax = wasm_f32x4_splat(0), ay = ax, az = ax, ph = ax; int c = 0, *vi = vec[i];
    for (int j = 0; j < n4; j += 4) {
      v128_t dx = wasm_f32x4_sub(wasm_v128_load(px + j), x), dy = wasm_f32x4_sub(wasm_v128_load(py + j), y), dz = wasm_f32x4_sub(wasm_v128_load(pz + j), z);
      v128_t r2 = wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx, dx), wasm_f32x4_mul(dy, dy)), wasm_f32x4_mul(dz, dz));
      int mk = wasm_i32x4_bitmask(wasm_f32x4_lt(r2, wasm_f32x4_mul(holg, wasm_f32x4_pmax(hi, wasm_v128_load(h2 + j)))));
      while (mk) { int b = __builtin_ctz(mk); mk &= mk - 1; if (j + b > i && j + b < N && c < MAXV) vi[c++] = j + b; }
      r2 = wasm_f32x4_add(r2, wasm_f32x4_add(ei, wasm_v128_load(e2 + j)));
      v128_t q = wasm_i32x4_sub(mag, wasm_u32x4_shr(r2, 1)); /* 1/raiz(r2) con error relativo menor que 7e-4, igual para i-j que para j-i */
      q = wasm_f32x4_mul(wasm_f32x4_mul(k1, q), wasm_f32x4_sub(k2, wasm_f32x4_mul(r2, wasm_f32x4_mul(q, q))));
      if (resto && j + 4 == n4) q = wasm_v128_and(q, wasm_i32x4_make(-1, resto > 1 ? -1 : 0, resto > 2 ? -1 : 0, 0));
      v128_t q3 = wasm_f32x4_mul(q, wasm_f32x4_mul(q, q));
      ax = wasm_f32x4_add(ax, wasm_f32x4_mul(dx, q3)); ay = wasm_f32x4_add(ay, wasm_f32x4_mul(dy, q3)); az = wasm_f32x4_add(az, wasm_f32x4_mul(dz, q3)); ph = wasm_f32x4_add(ph, q);
    }
#define SUMA(v) (wasm_f32x4_extract_lane(v, 0) + wasm_f32x4_extract_lane(v, 1) + wasm_f32x4_extract_lane(v, 2) + wasm_f32x4_extract_lane(v, 3))
    gx[i] = mf * SUMA(ax); gy[i] = mf * SUMA(ay); gz[i] = mf * SUMA(az); fi[i] = -mf * (SUMA(ph) - 1.0f / raizf(2 * e2[i])); nv[i] = c;
  }
}

/* ---- gas y liquido: SPH ---- */
static d fluido(void) {
  static f om[MAXN], sw[MAXN], sd[MAXN], ax[MAXN], ay[MAXN], az[MAXN], mu[MAXN], h1[MAXN], F[MAXN], cg[MAXN]; const f sg = 21.0 / (2 * PI), mf = m; f dtm = 1e9f, Hmax = 0.9f; rhoMax = 0;
  for (int i = 0; i < N; i++) { sw[i] = 1; sd[i] = 0; ax[i] = ay[i] = az[i] = mu[i] = 0; h1[i] = 1 / H[i]; }
  /* sw: suma de (1-q)^4(4q+1); sd: suma de su derivada respecto a H */
  for (int i = 0; i < N; i++) for (int a = 0; a < nv[i]; a++) { int j = vec[i][a]; f dx = px[j] - px[i], dy = py[j] - py[i], dz = pz[j] - pz[i], r2 = dx * dx + dy * dy + dz * dz, r = raizf(r2);
      if (r2 < h2[i]) { f q = r * h1[i], u = 1 - q, u3 = u * u * u; sw[i] += u3 * u * (4 * q + 1); sd[i] += 20 * q * q * u3; } if (r2 < h2[j]) { f q = r * h1[j], u = 1 - q, u3 = u * u * u; sw[j] += u3 * u * (4 * q + 1); sd[j] += 20 * q * q * u3; } }
  for (int i = 0; i < N; i++) { f nor = mf * sg * h1[i] * h1[i] * h1[i]; rho[i] = nor * sw[i]; om[i] = 1 + H[i] / (3 * rho[i]) * nor * h1[i] * (sd[i] - 3 * sw[i]); if (om[i] < 0.2f) om[i] = 0.2f; if (rho[i] > rhoMax) rhoMax = rho[i];
    if (tipo == LIQUIDO) { f x = rho[i] / (f)rho0, x3 = x * x * x; Ps[i] = x > 1 ? (f)B * (x3 * x3 * x - 1) : 0; cs[i] = raizf(7 * (f)(B / rho0) * (x > 1 ? x3 * x3 : 1)); }
    else { d p = Kp[i] * pow(rho[i], gam); Ps[i] = p; cs[i] = raizf((f)(gam * p / rho[i])); }
    F[i] = Ps[i] / (rho[i] * rho[i] * om[i]); cg[i] = 20 * sg * h1[i] * h1[i] * h1[i] * h1[i] * h1[i]; }
  for (int i = 0; i < N; i++) for (int a = 0; a < nv[i]; a++) { int j = vec[i][a]; f dx = px[i] - px[j], dy = py[i] - py[j], dz = pz[i] - pz[j], r2 = dx * dx + dy * dy + dz * dz, r = raizf(r2), gi = 0, gj = 0;
      if (r2 < h2[i]) { f u = 1 - r * h1[i]; gi = cg[i] * u * u * u; } if (r2 < h2[j]) { f u = 1 - r * h1[j]; gj = cg[j] * u * u * u; }
      f vr = dx * (vx[i] - vx[j]) + dy * (vy[i] - vy[j]) + dz * (vz[i] - vz[j]), pi = 0;
      if (vr < 0) { f hm = 0.25f * (H[i] + H[j]), w = -hm * vr / (r2 + 0.01f * hm * hm); pi = (f)alfa * (0.5f * (cs[i] + cs[j]) + 2 * w) * w / (0.5f * (rho[i] + rho[j])); if (w > mu[i]) mu[i] = w; if (w > mu[j]) mu[j] = w; }
      f k = mf * (F[i] * gi + F[j] * gj + 0.5f * pi * (gi + gj)); dx *= k; dy *= k; dz *= k; ax[i] += dx; ay[i] += dy; az[i] += dz; ax[j] -= dx; ay[j] -= dy; az[j] -= dz; }
  for (int i = 0; i < N; i++) { A[i][0] = ax[i]; A[i][1] = ay[i]; A[i][2] = az[i];
    f h = 0.5f * H[i], d1 = 0.3f * h / (cs[i] + 1.2f * mu[i] + 1e-6f), g = raizf(ax[i] * ax[i] + ay[i] * ay[i] + az[i] * az[i]), d2 = 0.3f * raizf(h / (g + 1e-9f)); if (tipo == LIQUIDO) d1 *= 1.6f; if (d1 < dtm) dtm = d1; if (d2 < dtm) dtm = d2; }
  f eta = 2.45; for (int i = 0; i < N; i++) { f hn = eta * (f)pow(m / rho[i], 1.0 / 3); hn = 0.5f * (H[i] + hn); H[i] = hn > Hmax ? Hmax : hn; }
  return dtm;
}

/* ---- rocas: contactos, en subpasos mas cortos ---- */
static void contactos(void) {
  d D = 2 * sR, mr = m / 2, cn = 2 * 0.35 * raiz(kR * mr), mu = 0.5;
  for (int i = 0; i < N; i++) A[i][0] = A[i][1] = A[i][2] = T[i][0] = T[i][1] = T[i][2] = 0;
  for (int i = 0; i < N; i++) for (int a = 0; a < nv[i]; a++) { int j = vec[i][a]; d dx[3], r2 = 0; for (int k = 0; k < 3; k++) { dx[k] = X[i][k] - X[j][k]; r2 += dx[k] * dx[k]; } if (r2 >= D * D || r2 == 0) continue;
      d r = raiz(r2), vn = 0, dv[3]; for (int k = 0; k < 3; k++) { dx[k] /= r; dv[k] = V[i][k] - V[j][k]; vn += dv[k] * dx[k]; }
      d fn = kR * (D - r) - cn * vn, w[3]; if (fn < 0) fn = 0; for (int k = 0; k < 3; k++) w[k] = (W[i][k] + W[j][k]) * r / 2; dv[0] -= w[1] * dx[2] - w[2] * dx[1]; dv[1] -= w[2] * dx[0] - w[0] * dx[2]; dv[2] -= w[0] * dx[1] - w[1] * dx[0]; d vt2 = 0; for (int k = 0; k < 3; k++) { dv[k] -= vn * dx[k]; vt2 += dv[k] * dv[k]; } d vt = raiz(vt2), ft = vt > 1e-12 ? cn * vt : 0; if (ft > mu * fn) ft = mu * fn; ft = vt > 1e-12 ? ft / vt : 0;
      for (int k = 0; k < 3; k++) { d q = (fn * dx[k] - ft * dv[k]) / m; A[i][k] += q; A[j][k] -= q; }
      /* par = brazo x fuerza, el mismo en las dos: asi se conserva el momento angular */
      d g = ft * r / 2 / (0.4 * m * sR * sR), p0 = g * (dx[1] * dv[2] - dx[2] * dv[1]), p1 = g * (dx[2] * dv[0] - dx[0] * dv[2]), p2 = g * (dx[0] * dv[1] - dx[1] * dv[0]); T[i][0] += p0; T[i][1] += p1; T[i][2] += p2; T[j][0] += p0; T[j][1] += p1; T[j][2] += p2; }
}

/* Que parte sigue unida por su propia gravedad, y donde esta. */
API void nucleo(void) {
  d c[6]; for (int it = 0; it < 4; it++) { d s = 0; for (int k = 0; k < 6; k++) c[k] = 0; for (int i = 0; i < N; i++) if (ligada[i]) { s++; for (int k = 0; k < 3; k++) { c[k] += X[i][k]; c[k + 3] += V[i][k]; } }
    if (s < 1) { mlig = 0; return; } for (int k = 0; k < 6; k++) nuc[k] = c[k] / s; mlig = s * m;
    int cambia = 0; for (int i = 0; i < N; i++) { d w = 0; for (int k = 0; k < 3; k++) { d q = V[i][k] - nuc[k + 3]; w += q * q; } int b = w / 2 + fi[i] < 0; if (b != ligada[i]) cambia++; ligada[i] = b; } if (!cambia) break; }
  d s = 0; for (int i = 0; i < N; i++) s += ligada[i]; mlig = s * m;
}

static void empuja(d h) { for (int i = 0; i < N; i++) for (int k = 0; k < 3; k++) V[i][k] += h * A[i][k]; }
static void empujaG(d h) { for (int i = 0; i < N; i++) { V[i][0] += h * gx[i]; V[i][1] += h * gy[i]; V[i][2] += h * gz[i]; } }
static void deriva(d h) {
  for (int i = 0; i < N; i++) kepler(X[i], V[i], h);
  d h6[6]; for (int k = 0; k < 6; k++) h6[k] = nuc[k]; kepler(h6, h6 + 3, h); for (int k = 0; k < 6; k++) nuc[k] = h6[k];
  if (Rabs > 0) for (int i = N - 1; i >= 0; i--) if (X[i][0] * X[i][0] + X[i][1] * X[i][1] + X[i][2] * X[i][2] < Rabs * Rabs) { borra(i); comido += m; }
  if (amort > 0) { d q = 1 / (1 + amort * h); for (int i = 0; i < N; i++) for (int k = 0; k < 3; k++) V[i][k] *= q; }
  /* acercamiento lento: el mismo impulso para todas, contra la velocidad del conjunto */
  if (freno > 0) { d r = raiz(nuc[0] * nuc[0] + nuc[1] * nuc[1] + nuc[2] * nuc[2]), v2 = nuc[3] * nuc[3] + nuc[4] * nuc[4] + nuc[5] * nuc[5], a = 1 / (2 / r - v2 / M); if (a <= aMeta) freno = 0; else { d q = h / (2 * freno); for (int k = 0; k < 3; k++) { d w = -q * nuc[k + 3]; for (int i = 0; i < N; i++) V[i][k] += w; nuc[k + 3] += w; } } }
  t += h;
}

/* Avanza n pasos o hasta tmax. Devuelve cuantos ha dado. */
API int avanza(int n, d tmax, d dtmax) {
  int s = 0;
  if (!listo) { nucleo(); gravedad(); if (tipo != ROCAS) dtp = fluido(); nucleo(); listo = 1; }
  for (; s < n && t < tmax && N > 1; s++) {
    if (tipo == ROCAS) { /* gravedad cada dt; contactos en subpasos */
      d sub = 0.2 / raiz(2 * kR / m), dt = 0.02; if (dt > dtmax) dt = dtmax; int ns = (int)(dt / sub) + 1; sub = dt / ns; dtp = dt; empujaG(dt / 2);
      for (int q = 0; q < ns; q++) { contactos(); empuja(sub); for (int i = 0; i < N; i++) for (int k = 0; k < 3; k++) W[i][k] += sub * T[i][k]; deriva(sub); } gravedad(); empujaG(dt / 2);
    } else { /* igual: gravedad cada DT y presion en 1, 2 o 3 subpasos. Los vecinos valen para todo DT. */
      d DT = 0.3 / raiz(4 * PI * rhoMax); if (DT > 3 * dtp) DT = 3 * dtp; if (DT > dtmax) DT = dtmax; int ns = (int)(DT / dtp * 0.999) + 1; d dt = DT / ns; empujaG(DT / 2);
      for (int q = 0; q < ns; q++) { empuja(dt / 2); deriva(dt); local(); dtp = fluido(); empuja(dt / 2); } gravedad(); empujaG(DT / 2);
    }
    if (s % 8 == 7) nucleo();
  }
  nucleo(); return s;
}

/* Para dibujar: posicion respecto al nucleo y densidad. */
API void salida(void) { for (int i = 0; i < N; i++) { sal[4 * i] = X[i][0] - nuc[0]; sal[4 * i + 1] = X[i][1] - nuc[1]; sal[4 * i + 2] = X[i][2] - nuc[2]; sal[4 * i + 3] = rho[i]; } }

/* Energia (interna no incluida para el liquido y las rocas) y momento angular, para comprobar. */
API d energia(int que) { d E = 0, L = 0; for (int i = 0; i < N; i++) { d r = raiz(X[i][0] * X[i][0] + X[i][1] * X[i][1] + X[i][2] * X[i][2]), v2 = V[i][0] * V[i][0] + V[i][1] * V[i][1] + V[i][2] * V[i][2]; E += m * (v2 / 2 + 0.5 * fi[i] - (M > 0 ? M / r : 0)); if (tipo == POLI) E += m * Kp[i] * pow(rho[i], gam - 1) / (gam - 1); L += m * (X[i][0] * V[i][1] - X[i][1] * V[i][0]); } return que ? L : E; }
