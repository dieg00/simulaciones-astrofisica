/*
 * motor.c - integrador de N cuerpos para la historia orbital del sistema solar.
 *
 * Mapa de Wisdom y Holman en coordenadas heliocentricas democraticas, con
 * tratamiento hibrido de los encuentros cercanos (Chambers 1999): la fuerza
 * entre dos cuerpos se reparte con una funcion K(r) entre el paso simplectico
 * y una integracion directa de Bulirsch y Stoer de los cuerpos implicados.
 *
 * Unidades: UA, ano juliano, masa solar. G = 4 pi^2 aprox. (constante de Gauss).
 * Los cuerpos 0..na-1 se atraen todos entre si; los na..n-1 (planetesimales)
 * sienten a los primeros y los empujan, pero no se atraen entre ellos.
 *
 * El mismo archivo se compila a nativo (historia de referencia) y a
 * WebAssembly (laboratorio de la pagina).
 */
#ifdef __wasm__
#define EXP __attribute__((visibility("default")))
static inline double sqrt_(double x) { return __builtin_sqrt(x); }
#else
#include <math.h>
#define EXP
static inline double sqrt_(double x) { return __builtin_sqrt(x); }
#ifdef __AVX512F__
#include <immintrin.h>
#endif
#endif
#define ABS(x) __builtin_fabs(x)
#ifdef __wasm__
#define VEC _Pragma("clang loop vectorize(enable) interleave(disable)")
#else
#define VEC _Pragma("clang loop vectorize(enable) interleave_count(1) vectorize_predicate(enable)")
#endif
#define NM 2048
#define G (0.01720209895 * 0.01720209895 * 365.25 * 365.25)
#define C2 (63241.077 * 63241.077) /* (UA/ano)^2 */
#define TRES (1.0 / 3.0)

#pragma clang fp reassociate(on) contract(fast)
typedef double V[NM + 40] __attribute__((aligned(64)));
static V X, Y, Z, U, W, S, M, R, RC, AX, AY, AZ, X0, Y0, Z0, U0, W0, S0; /* U,W,S: velocidad baricentrica */
static V TA, AT, TE, TI, DR;  /* gas: tiempo de seguimiento, a objetivo, amortiguacion de e, de i, rozamiento */
static int ID[NM], ENC[NM];
static int n, na, rel, gas, frescas;
static double msol = 1, t, h, dt, rmin = 0.02, rmax = 1000, kvel = 0.08;
static double rho0, hrel, tol = 1e-12; static long cuBS, cuPar, cuPaso;
static double EV[4 * 4096]; static int nev; /* sucesos: tiempo, tipo (1 choque, 2 expulsion, 3 Sol), id superviviente, id perdido */

static double raiz3(double x) { double y = x > 1 ? x : 1; if (x <= 0) return 0; for (int k = 0; k < 600; k++) { double d = (y - x / (y * y)) * TRES; y -= d; if (ABS(d) < 1e-15 * y) break; } return y; }

EXP void inicia(double paso, int conRel) { n = na = nev = frescas = 0; t = 0; h = dt = paso; rel = conRel; gas = 0; msol = 1; }
EXP void limites(double a, double b) { rmin = a; rmax = b; }
EXP void ponPaso(double p) { h = dt = p; }
EXP void ponTol(double a, double k) { tol = a; kvel = k; }
EXP void ponT(double a) { t = a; }
EXP double tiempo(void) { return t; }
EXP int cuantos(void) { return n; }
EXP int activos(void) { return na; }
EXP int sucesos(void) { return nev; }
EXP double *pSucesos(void) { return EV; }
EXP int *pID(void) { return ID; }
EXP double *pM(void) { return M; }
EXP double *campo(int k) { double *v[] = { X, Y, Z, U, W, S, M, R, TA, AT, TE, TI, DR }; return v[k]; }
EXP void ponGas(int g) { gas = g; }
EXP void ponMasaSol(double m) { msol = m; }

/* Anade un cuerpo con posicion y velocidad heliocentricas; hay que llamar a cierra() al terminar. rho en g/cm3 */
EXP int anade(int id, int activo, double m, double rho, double x, double y, double z, double u, double w, double s) {
  int i = n++; if (activo) na = n;
  ID[i] = id; M[i] = m; X[i] = x; Y[i] = y; Z[i] = z; U[i] = u; W[i] = w; S[i] = s;
  R[i] = raiz3(3 * m * 1.98841e33 / (4 * 3.14159265358979 * rho)) / 1.495978707e13;
  TA[i] = TE[i] = TI[i] = DR[i] = 0; return i;
}
static void rcrit(int i) {
  double r = sqrt_(X[i] * X[i] + Y[i] * Y[i] + Z[i] * Z[i]), v2 = U[i] * U[i] + W[i] * W[i] + S[i] * S[i];
  double a = 1 / (2 / r - v2 / (G * msol)); if (!(a > 0) || a > 1e3) a = r;
  double rh = a * raiz3(M[i] / (3 * msol)), rv = kvel * sqrt_(G * msol / a) * ABS(h);
  RC[i] = 3 * rh > rv ? 3 * rh : rv; if (RC[i] < 2 * R[i]) RC[i] = 2 * R[i];
}
EXP void cierra(void) { /* pasa a velocidades baricentricas */
  double mt = msol, a = 0, b = 0, c = 0;
  for (int i = 0; i < n; i++) { mt += M[i]; a += M[i] * U[i]; b += M[i] * W[i]; c += M[i] * S[i]; }
  for (int i = 0; i < n; i++) { rcrit(i); U[i] -= a / mt; W[i] -= b / mt; S[i] -= c / mt; }
  frescas = 0;
}
static void vsol(double *v) { double a = 0, b = 0, c = 0; for (int i = 0; i < n; i++) { a += M[i] * U[i]; b += M[i] * W[i]; c += M[i] * S[i]; } v[0] = -a / msol; v[1] = -b / msol; v[2] = -c / msol; }

/* ---- Deriva kepleriana con variables universales, en bloque ---- */
static int kepler1(double mu, double *x, double *y, double *z, double *u, double *w, double *s, double d, int prof) {
  double r0 = sqrt_(*x * *x + *y * *y + *z * *z), v2 = *u * *u + *w * *w + *s * *s, eta = *x * *u + *y * *w + *z * *s;
  double b = 2 * mu / r0 - v2, q = d / r0, g1 = 0, g2 = 0, g3 = 0, r = r0; int ok = 0;
  q -= q * q * eta / (2 * r0);
  for (int k = 0; k < 14; k++) {
    double p = b * q * q; if (ABS(p) > 1.5 || p != p) break;
    double c3 = (1 - p / 20 * (1 - p / 42 * (1 - p / 72 * (1 - p / 110 * (1 - p / 156 * (1 - p / 210 * (1 - p / 272 * (1 - p / 342)))))))) / 6;
    double c2 = (1 - p / 12 * (1 - p / 30 * (1 - p / 56 * (1 - p / 90 * (1 - p / 132 * (1 - p / 182 * (1 - p / 240 * (1 - p / 306)))))))) / 2;
    g3 = c3 * q * q * q; g2 = c2 * q * q; g1 = q - b * g3; double g0 = 1 - b * g2;
    double f = r0 * g1 + eta * g2 + mu * g3 - d; r = r0 * g0 + eta * g1 + mu * g2; double dq = f / r; q -= dq;
    if (ABS(dq) < 1e-15 * ABS(q)) { ok = 1; break; } if (k > 5 && ABS(dq) < 1e-13 * ABS(q)) { ok = 1; break; }
  }
  if (!ok) { if (prof > 24) return 0; return kepler1(mu, x, y, z, u, w, s, d / 2, prof + 1) && kepler1(mu, x, y, z, u, w, s, d / 2, prof + 1); }
  double f = 1 - mu * g2 / r0, g = d - mu * g3, fp = -mu * g1 / (r0 * r), gp = 1 - mu * g2 / r;
  double a = *x, c = *y, e = *z; *x = f * a + g * *u; *y = f * c + g * *w; *z = f * e + g * *s;
  *u = fp * a + gp * *u; *w = fp * c + gp * *w; *s = fp * e + gp * *s; return 1;
}
static V RES;
static void deriva(double d) {
  double mu = G * msol;
  VEC for (int i = 0; i < n; i++) {
    double x = X[i], y = Y[i], z = Z[i], u = U[i], w = W[i], s = S[i];
    double r0 = sqrt_(x * x + y * y + z * z), ri = 1 / r0, b = 2 * mu * ri - (u * u + w * w + s * s), eta = x * u + y * w + z * s;
    double q = d * ri, g1, g2, g3, r, dq, p; q -= q * q * eta * ri * 0.5;
#define IT p = b * q * q; g3 = q * q * q * (1. / 6 - p * (1. / 120 - p * (1. / 5040 - p * (1. / 362880 - p * (1. / 39916800 - p * (1. / 6227020800. - p * (1. / 1307674368000.))))))); \
    g2 = q * q * (0.5 - p * (1. / 24 - p * (1. / 720 - p * (1. / 40320 - p * (1. / 3628800 - p * (1. / 479001600 - p * (1. / 87178291200.))))))); g1 = q - b * g3; \
    r = r0 * (1 - b * g2) + eta * g1 + mu * g2; dq = (r0 * g1 + eta * g2 + mu * g3 - d) / r; q -= dq;
    IT IT IT IT
    double ult = dq * dq; IT
    double mal = (ABS(p) < 0.6 ? 0. : 1.) + (ult < 1e-15 * q * q ? 0. : 1.); RES[i] = mal;
    double f = 1 - mu * g2 * ri, g = d - mu * g3, fp = -mu * g1 * ri / r, gp = 1 - mu * g2 / r;
    X0[i] = x; Y0[i] = y; Z0[i] = z; U0[i] = u; W0[i] = w; S0[i] = s;
    X[i] = f * x + g * u; Y[i] = f * y + g * w; Z[i] = f * z + g * s; U[i] = fp * x + gp * u; W[i] = fp * y + gp * w; S[i] = fp * z + gp * s;
  }
  for (int i = 0; i < n; i++) if (!(RES[i] == 0)) {
    X[i] = X0[i]; Y[i] = Y0[i]; Z[i] = Z0[i]; U[i] = U0[i]; W[i] = W0[i]; S[i] = S0[i];
    if (!kepler1(mu, X + i, Y + i, Z + i, U + i, W + i, S + i, d, 0)) X[i] = 1e9;
  }
}

/* ---- Interacciones: K(y) = y^2/(2y^2-2y+1), y = (r-0.1rc)/(0.9rc) ---- */
static int cerca; static short PI[60000], PJ[60000]; static int np;
static V CF;
static void fuerzas(void) {
#pragma clang fp reassociate(on) contract(fast) reciprocal(on)
  VEC for (int i = 0; i < n; i++) AX[i] = AY[i] = AZ[i] = 0;
  for (int i = 0; i < na; i++) {
    for (int j = n; j < n + 8; j++) CF[j] = 0;
    double xi = X[i], yi = Y[i], zi = Z[i], mi = G * M[i], ax = 0, ay = 0, az = 0, rci = RC[i] * RC[i], hay = 0;
#ifdef __AVX512F__ /* mismo bucle que abajo, con raiz inversa rapida mas dos pasos de Newton */
    { __m512d x_ = _mm512_set1_pd(xi), y_ = _mm512_set1_pd(yi), z_ = _mm512_set1_pd(zi), m_ = _mm512_set1_pd(mi), g_ = _mm512_set1_pd(G), rr = _mm512_set1_pd(rci), sx = _mm512_setzero_pd(), sy = sx, sz = sx, un = _mm512_set1_pd(1), me = _mm512_set1_pd(0.5), tm = _mm512_set1_pd(1.5); int ha = 0;
      for (int j = (i + 1) & ~7; j < n; j += 8) { __mmask8 k = n - j >= 8 ? 255 : (1 << (n - j)) - 1; if (j <= i) k &= 255 << (i + 1 - j);
        __m512d dx = _mm512_sub_pd(_mm512_maskz_loadu_pd(k, X + j), x_), dy = _mm512_sub_pd(_mm512_maskz_loadu_pd(k, Y + j), y_), dz = _mm512_sub_pd(_mm512_maskz_loadu_pd(k, Z + j), z_);
        __m512d r2 = _mm512_fmadd_pd(dx, dx, _mm512_fmadd_pd(dy, dy, _mm512_fmadd_pd(dz, dz, _mm512_set1_pd(1e-30)))), rj = _mm512_maskz_loadu_pd(k, RC + j); rj = _mm512_mul_pd(rj, rj);
        __mmask8 o = _mm512_mask_cmp_pd_mask(k, r2, _mm512_max_pd(rj, rr), _CMP_LT_OQ); ha |= o; _mm512_mask_storeu_pd(CF + j, k, _mm512_maskz_mov_pd(o, un));
        __m512d q = _mm512_rsqrt14_pd(r2), h2 = _mm512_mul_pd(r2, me); q = _mm512_mul_pd(q, _mm512_fnmadd_pd(h2, _mm512_mul_pd(q, q), tm)); q = _mm512_mul_pd(q, _mm512_fnmadd_pd(h2, _mm512_mul_pd(q, q), tm));
        q = _mm512_mul_pd(q, _mm512_mul_pd(q, q)); __m512d a = _mm512_mul_pd(m_, q), b = _mm512_mul_pd(g_, _mm512_mul_pd(_mm512_maskz_loadu_pd(k, M + j), q));
        _mm512_mask_storeu_pd(AX + j, k, _mm512_fnmadd_pd(a, dx, _mm512_load_pd(AX + j))); _mm512_mask_storeu_pd(AY + j, k, _mm512_fnmadd_pd(a, dy, _mm512_load_pd(AY + j))); _mm512_mask_storeu_pd(AZ + j, k, _mm512_fnmadd_pd(a, dz, _mm512_load_pd(AZ + j)));
        sx = _mm512_fmadd_pd(b, dx, sx); sy = _mm512_fmadd_pd(b, dy, sy); sz = _mm512_fmadd_pd(b, dz, sz); }
      ax = _mm512_reduce_add_pd(sx); ay = _mm512_reduce_add_pd(sy); az = _mm512_reduce_add_pd(sz); hay = ha; }
#else
    VEC for (int j = i + 1; j < n; j++) { /* fuerza completa; los pares dentro de rc se corrigen despues */
      double dx = X[j] - xi, dy = Y[j] - yi, dz = Z[j] - zi, r2 = dx * dx + dy * dy + dz * dz + 1e-30;
      double rj = RC[j] * RC[j], rc = rci > rj ? rci : rj, o = r2 < rc ? 1. : 0.; CF[j] = o; hay += o;
      double ir = 1 / sqrt_(r2), q = ir * ir * ir, a = mi * q, b = G * M[j] * q;
      AX[j] -= a * dx; AY[j] -= a * dy; AZ[j] -= a * dz; ax += b * dx; ay += b * dy; az += b * dz;
    }
#endif
    AX[i] += ax; AY[i] += ay; AZ[i] += az;
    if (hay > 0) for (int l = (i + 1) & ~7; l < n; l += 8) if (CF[l] + CF[l + 1] + CF[l + 2] + CF[l + 3] + CF[l + 4] + CF[l + 5] + CF[l + 6] + CF[l + 7] > 0) for (int j = l > i ? l : i + 1; j < l + 8 && j < n; j++) if (CF[j] > 0) {
      double dx = X[j] - xi, dy = Y[j] - yi, dz = Z[j] - zi, r2 = dx * dx + dy * dy + dz * dz + 1e-30, r = sqrt_(r2), rc = RC[i] > RC[j] ? RC[i] : RC[j];
      double y = (r - 0.1 * rc) / (0.9 * rc); y = y < 0 ? 0 : (y > 1 ? 1 : y); double q = (y * y / (2 * y * y - 2 * y + 1) - 1) / (r2 * r), a = mi * q, b = G * M[j] * q;
      AX[j] -= a * dx; AY[j] -= a * dy; AZ[j] -= a * dz; AX[i] += b * dx; AY[i] += b * dy; AZ[i] += b * dz;
    }
  }
  if (rel) for (int i = 0; i < n; i++) { /* precesion relativista, potencial de Nobili y Roxburgh (1986) */
    double r2 = X[i] * X[i] + Y[i] * Y[i] + Z[i] * Z[i], q = 6 * G * G * msol * msol / (C2 * r2 * r2);
    AX[i] -= q * X[i]; AY[i] -= q * Y[i]; AZ[i] -= q * Z[i];
  }
  frescas = 1;
}
static void patada(double d) { VEC for (int i = 0; i < n; i++) { U[i] += d * AX[i]; W[i] += d * AY[i]; S[i] += d * AZ[i]; } }
static void salto(double d) { double v[3]; vsol(v); double a = -d * v[0], b = -d * v[1], c = -d * v[2]; VEC for (int i = 0; i < n; i++) { X[i] += a; Y[i] += b; Z[i] += c; } }

/* ---- Gas: migracion impuesta, amortiguacion por mareas del disco, rozamiento ---- */
EXP void disco(double rho, double aspecto) { rho0 = rho; hrel = aspecto; }
static void efectoGas(double d) {
  double v[3]; vsol(v); double mu = G * msol;
  for (int i = 0; i < n; i++) {
    double x = X[i], y = Y[i], z = Z[i], u = U[i] - v[0], w = W[i] - v[1], s = S[i] - v[2], r2 = x * x + y * y + z * z, r = sqrt_(r2);
    double du = 0, dw = 0, ds = 0;
    if (TA[i] > 0) { double a = 1 / (2 / r - (u * u + w * w + s * s) / mu), q = 0.5 * (AT[i] - a) / a / TA[i]; du += q * u; dw += q * w; ds += q * s; }
    if (TE[i] > 0) { double q = -2 * (x * u + y * w + z * s) / (r2 * TE[i]); du += q * x; dw += q * y; ds += q * z; }
    if (TI[i] > 0) ds += -2 * s / TI[i];
    if (DR[i] > 0 && rho0 > 0) { /* gas algo mas lento que Kepler; densidad ~ r^-2.25 con altura h/r = hrel r^0.25 */
      double rc2 = x * x + y * y, rc = sqrt_(rc2), hh = hrel * sqrt_(sqrt_(rc)) * rc, zz = z / hh; if (zz * zz < 40) {
        double vk = sqrt_(mu / rc) * (1 - 1.5 * hrel * hrel * sqrt_(rc)), gu = -vk * y / rc, gw = vk * x / rc;
        double p = 0.5 * zz * zz, ex = 1; { double k = p / 64; k = 1 + k + k * k / 2 + k * k * k / 6; for (int j = 0; j < 6; j++) k *= k; ex = 1 / k; }
        double rho = rho0 / (rc2 * sqrt_(sqrt_(rc))) * ex, a = u - gu, b = w - gw, q = DR[i] * rho * sqrt_(a * a + b * b + s * s); q = q / (1 + q * ABS(d));
        du -= q * a; dw -= q * b; ds -= q * s; } }
    U[i] += d * du; W[i] += d * dw; S[i] += d * ds;
  }
}

/* ---- Encuentros: Bulirsch-Stoer sobre el grupo afectado ---- */
#define NG 256
static int gi[NG], ng; static short qa[8192], qb[8192]; static int nq; static double qk[8192];
static void deriv(const double *y, double *f) {
  double mu = G * msol;
  for (int k = 0; k < ng; k++) { const double *p = y + 6 * k; double r2 = p[0] * p[0] + p[1] * p[1] + p[2] * p[2], q = -mu / (r2 * sqrt_(r2)); double *g = f + 6 * k;
    g[0] = p[3]; g[1] = p[4]; g[2] = p[5]; g[3] = q * p[0]; g[4] = q * p[1]; g[5] = q * p[2]; }
  for (int k = 0; k < nq; k++) { int a = qa[k], b = qb[k]; const double *p = y + 6 * a, *o = y + 6 * b; double dx = o[0] - p[0], dy = o[1] - p[1], dz = o[2] - p[2], r2 = dx * dx + dy * dy + dz * dz, r = sqrt_(r2), rc = qk[k];
    if (r >= rc) continue; double yy = (r - 0.1 * rc) / (0.9 * rc); if (yy < 0) yy = 0; double e = 2 * yy * yy - 2 * yy + 1, K = yy * yy / e;
    double q = G * (1 - K) / (r2 * r), ma = M[gi[a]], mb = M[gi[b]];
    f[6 * a + 3] += q * mb * dx; f[6 * a + 4] += q * mb * dy; f[6 * a + 5] += q * mb * dz; f[6 * b + 3] -= q * ma * dx; f[6 * b + 4] -= q * ma * dy; f[6 * b + 5] -= q * ma * dz; }
}
static double BY[NG * 6], BF[NG * 6], B1[NG * 6], B2[NG * 6], BG[NG * 6], TT[8][NG * 6];
static double bs(double *y, double d) { /* un paso; devuelve el error relativo */
  int N = ng * 6; double err = 1; static const int nn[8] = { 2, 4, 6, 8, 10, 12, 14, 16 };
  deriv(y, BF);
  for (int k = 0; k < 8; k++) {
    double hh = d / nn[k]; for (int i = 0; i < N; i++) { B1[i] = y[i]; B2[i] = y[i] + hh * BF[i]; }
    for (int m = 1; m < nn[k]; m++) { deriv(B2, BG); for (int i = 0; i < N; i++) { double q = B1[i] + 2 * hh * BG[i]; B1[i] = B2[i]; B2[i] = q; } }
    deriv(B2, BG); double T[8]; err = 0;
    for (int i = 0; i < N; i++) { double c = 0.5 * (B1[i] + B2[i] + hh * BG[i]); for (int j = 0; j < k; j++) { double q = (double)nn[k] / nn[k - 1 - j], p = TT[j][i]; TT[j][i] = c; T[j] = p; c = c + (c - p) / (q * q - 1); }
      if (k) { double esc = i % 6 < 3 ? 1 : 6, e = ABS(c - TT[k - 1][i]) / esc; if (e > err) err = e; } TT[k][i] = c; }
    if (k > 1 && err < tol) { for (int i = 0; i < N; i++) y[i] = TT[k][i]; return err; }
  }
  return 1 + err;
}
static void anota(int tipo, int a, int b) { if (nev < 4096) { double *e = EV + 4 * nev++; e[0] = t; e[1] = tipo; e[2] = a; e[3] = b; } }
static int BORRA[NM];
static void grupo(double d) {
  double hecho = 0, p = d; for (int k = 0; k < ng; k++) { int i = gi[k]; double *y = BY + 6 * k; y[0] = X0[i]; y[1] = Y0[i]; y[2] = Z0[i]; y[3] = U0[i]; y[4] = W0[i]; y[5] = S0[i]; }
  for (int it = 0; it < 20000 && ABS(d - hecho) > 1e-13 * ABS(d); it++) {
    if (ABS(p) > ABS(d - hecho)) p = d - hecho; /* no saltarse un choque: limitar el paso al tiempo de cruce */
    for (int k = 0; k < nq; k++) { double *a = BY + 6 * qa[k], *b = BY + 6 * qb[k]; if (BORRA[gi[qa[k]]] || BORRA[gi[qb[k]]]) continue; double dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], du = b[3] - a[3], dw = b[4] - a[4], ds = b[5] - a[5];
      double r2 = dx * dx + dy * dy + dz * dz, v2 = du * du + dw * dw + ds * ds, l = sqrt_(r2 / (v2 + 1e-30)) * 0.5, mn = 0.3 * (R[gi[qa[k]]] + R[gi[qb[k]]]) / sqrt_(v2 + 1e-30); if (l < mn) l = mn; if (ABS(p) > l) p = p > 0 ? l : -l; }
    double e = bs(BY, p); cuBS++; if (e >= 1) { p *= 0.4; continue; } hecho += p; p *= e < tol * 1e-2 ? 3 : 1.5;
    for (int k = 0; k < nq; k++) { int ia = gi[qa[k]], ib = gi[qb[k]]; if (BORRA[ia] || BORRA[ib]) continue; double *a = BY + 6 * qa[k], *b = BY + 6 * qb[k], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = R[ia] + R[ib];
      if (dx * dx + dy * dy + dz * dz < q * q) { /* fusion perfecta */
        int g = M[ia] >= M[ib] ? ia : ib, c = g == ia ? ib : ia; double *o = g == ia ? a : b, *w = g == ia ? b : a, mt = M[g] + M[c];
        if (mt > 0) for (int j = 0; j < 6; j++) o[j] = (M[g] * o[j] + M[c] * w[j]) / mt;
        R[g] = raiz3(R[g] * R[g] * R[g] + R[c] * R[c] * R[c]); M[g] = mt; M[c] = 0; BORRA[c] = 1; anota(1, ID[g], ID[c]); w[0] = 500 + c; w[1] = 0; w[2] = 0; w[3] = 0; w[4] = 0.2; w[5] = 0; } }
  }
  for (int k = 0; k < ng; k++) { int i = gi[k]; double *y = BY + 6 * k; X[i] = y[0]; Y[i] = y[1]; Z[i] = y[2]; U[i] = y[3]; W[i] = y[4]; S[i] = y[5]; }
}
static void encuentros(double d) {
  np = 0;
  for (int i = 0; i < na; i++) { /* distancia minima con interpolacion cubica entre los extremos del paso */
    double rci = RC[i] * RC[i], hay = 0, d2 = d * d * 0.125;
    CF[i] = 0; for (int j = n; j < n + 8; j++) CF[j] = 0; VEC for (int j = (i + 1) & ~7; j < n; j++) { /* criba rapida y conservadora */
      double ax = X0[j] - X0[i], ay = Y0[j] - Y0[i], az = Z0[j] - Z0[i], bx = X[j] - X[i], by = Y[j] - Y[i], bz = Z[j] - Z[i];
      double va = U0[j] - U0[i], vb = W0[j] - W0[i], vc = S0[j] - S0[i], wa = U[j] - U[i], wb = W[j] - W[i], wc = S[j] - S[i], rj = RC[j] * RC[j];
      double r0 = ax * ax + ay * ay + az * az, r1 = bx * bx + by * by + bz * bz, m = r0 < r1 ? r0 : r1, v = va * va + vb * vb + vc * vc + wa * wa + wb * wb + wc * wc;
      double o = m < 2.42 * (rci > rj ? rci : rj) + d2 * v * 2 ? 1. : 0.; CF[j] = o; hay += o;
    }
    if (hay > 0) for (int l = (i + 1) & ~7; l < n; l += 8) if (CF[l] + CF[l + 1] + CF[l + 2] + CF[l + 3] + CF[l + 4] + CF[l + 5] + CF[l + 6] + CF[l + 7] > 0) for (int j = l > i ? l : i + 1; j < l + 8 && j < n; j++) if (CF[j] > 0) {
      double ax = X0[j] - X0[i], ay = Y0[j] - Y0[i], az = Z0[j] - Z0[i], bx = X[j] - X[i], by = Y[j] - Y[i], bz = Z[j] - Z[i];
      double va = U0[j] - U0[i], vb = W0[j] - W0[i], vc = S0[j] - S0[i], wa = U[j] - U[i], wb = W[j] - W[i], wc = S[j] - S[i];
      double rc = 1.1 * (RC[i] > RC[j] ? RC[i] : RC[j]), m = 1e99; /* polinomio de Hermite muestreado */
      for (int k = 0; k <= 8; k++) { double q = k / 8.0, q2 = q * q, q3 = q2 * q, h1 = 2 * q3 - 3 * q2 + 1, h2 = (q3 - 2 * q2 + q) * d, h3 = 1 - h1, h4 = (q3 - q2) * d;
        double cx = h1 * ax + h2 * va + h3 * bx + h4 * wa, cy = h1 * ay + h2 * vb + h3 * by + h4 * wb, cz = h1 * az + h2 * vc + h3 * bz + h4 * wc, r = cx * cx + cy * cy + cz * cz; if (r < m) m = r; }
      double lim = rc + sqrt_(va * va + vb * vb + vc * vc) * ABS(d) / 16;
      if (m < lim * lim && np < 60000) { PI[np] = i; PJ[np++] = j; }
    }
  }
  cuPaso++; cuPar += np; cerca = np; if (!np) return;
  static int g[NM]; for (int i = 0; i < n; i++) g[i] = -1; /* grupos conexos */
  for (int k = 0; k < np; k++) { int a = PI[k], b = PJ[k]; if (g[a] < 0) g[a] = a; if (g[b] < 0) g[b] = b; int p = a, q = b; while (g[p] != p) p = g[p]; while (g[q] != q) q = g[q]; if (p != q) g[p > q ? p : q] = p > q ? q : p; }
  for (int i = 0; i < n; i++) if (g[i] >= 0) { int p = i; while (g[p] != p) p = g[p]; g[i] = p; }
  static short lug[NM];
  for (int c = 0; c < n; c++) if (g[c] == c) {
    ng = nq = 0; for (int i = c; i < n && ng < NG; i++) if (g[i] == c) { lug[i] = ng; gi[ng++] = i; }
    for (int k = 0; k < np && nq < 8192; k++) if (g[PI[k]] == c && (ng < NG || (gi[lug[PI[k]]] == PI[k] && gi[lug[PJ[k]]] == PJ[k]))) { qa[nq] = lug[PI[k]]; qb[nq] = lug[PJ[k]]; qk[nq++] = RC[PI[k]] > RC[PJ[k]] ? RC[PI[k]] : RC[PJ[k]]; }
    grupo(d);
  }
}
static void quita(int i) {
#define MV(v) v[k] = v[k + 1];
  for (int k = i; k < n - 1; k++) { MV(X) MV(Y) MV(Z) MV(U) MV(W) MV(S) MV(M) MV(R) MV(RC) MV(TA) MV(AT) MV(TE) MV(TI) MV(DR) MV(ID) MV(BORRA) }
  BORRA[n - 1] = 0; n--; if (i < na) na--; frescas = 0;
}
static void limpia(void) {
  int cambio = 0;
  for (int i = n - 1; i >= 0; i--) {
    double r2 = X[i] * X[i] + Y[i] * Y[i] + Z[i] * Z[i]; int tipo = 0;
    if (BORRA[i]) { quita(i); cambio = 1; continue; }
    if (r2 < rmin * rmin) tipo = 3; else if (r2 > rmax * rmax || r2 != r2) tipo = 2;
    else if (r2 > 1e4) { double v = U[i] * U[i] + W[i] * W[i] + S[i] * S[i]; if (0.5 * v > 1.0 * G * msol / sqrt_(r2) && X[i] * U[i] + Y[i] * W[i] + Z[i] * S[i] > 0 && r2 > 9e4) tipo = 2; }
    if (tipo) { anota(tipo, -1, ID[i]); quita(i); cambio = 1; }
  }
  if (cambio) { double a = 0, b = 0, c = 0, m = msol; double v[3]; vsol(v); (void)a; (void)b; (void)c; (void)m; for (int i = 0; i < n; i++) rcrit(i); }
}
EXP int avanza(int pasos) {
  double d = h; if (d != dt) d = dt;
  for (int k = 0; k < pasos; k++) {
    if (!frescas) fuerzas();
    if (gas && (k & 7) == 0) efectoGas(8 * d); /* sus tiempos son miles de veces mayores que el paso */
    patada(d / 2); salto(d / 2); deriva(d); encuentros(d); salto(d / 2);
    t += d; limpia();
    fuerzas(); patada(d / 2); 
    if ((k & 1023) == 0) { for (int i = 0; i < n; i++) rcrit(i); frescas = 0; }
  }
  return n;
}
/* Energia total (para las pruebas); el potencial relativista no se incluye */
EXP double energia(void) {
  double v[3], e = 0; vsol(v); e = 0.5 * msol * (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  for (int i = 0; i < n; i++) { e += 0.5 * M[i] * (U[i] * U[i] + W[i] * W[i] + S[i] * S[i]) - G * msol * M[i] / sqrt_(X[i] * X[i] + Y[i] * Y[i] + Z[i] * Z[i]);
    if (i < na) for (int j = i + 1; j < n; j++) { double a = X[i] - X[j], b = Y[i] - Y[j], c = Z[i] - Z[j]; e -= G * M[i] * M[j] / sqrt_(a * a + b * b + c * c); } }
  return e;
}
/* Estado heliocentrico (posicion y velocidad) de todos los cuerpos en OUT: 6 por cuerpo */
static double OUT[6 * NM];
EXP double *estado(void) { double v[3]; vsol(v); for (int i = 0; i < n; i++) { double *o = OUT + 6 * i; o[0] = X[i]; o[1] = Y[i]; o[2] = Z[i]; o[3] = U[i] - v[0]; o[4] = W[i] - v[1]; o[5] = S[i] - v[2]; } return OUT; }
