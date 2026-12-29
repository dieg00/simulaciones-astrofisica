/* Tres cuerpos (o cuatro) que se atraen segun Newton, con G = 1.
 *
 * Integrador de Taylor de orden 20: en cada paso se obtienen las derivadas de todas las posiciones por recurrencia
 * y se suma la serie. El paso sale de los dos ultimos terminos (Jorba y Zou, 2005, Experimental Mathematics 14, 99),
 * mirando cada pareja por separado, asi que se acorta solo cuando dos cuerpos se acercan.
 *
 * Posiciones y velocidades se guardan como suma de dos numeros (el valor y lo que se perdio al redondear). La distancia
 * entre dos cuerpos muy juntos sale asi con todas sus cifras aunque esten lejos del origen.
 *
 * Solo usa + - * / y raices, sin pow ni exp: el resultado es el mismo, bit a bit, en cualquier navegador.
 * El mapa de finales lo necesita, porque en una zona caotica cambiar la ultima cifra cambia el final.
 */
#define NM 4
#define K 20
typedef double f;
#define EXP __attribute__((visibility("default")))
#define raiz __builtin_sqrt

/* x, dx: posicion y su resto; v, dv: velocidad y el suyo */
typedef struct { f t, dt_, m[NM], x[NM][3], dx[NM][3], v[NM][3], dv[NM][3]; f n; } Est;
static Est E;                       /* el sistema en curso */
static f cx[NM][3][K + 1], cv[NM][3][K + 1]; /* series de Taylor */
static f sal[NM * 6];               /* posiciones y velocidades evaluadas */
static f inv[K + 2];
static f ut = 1;                    /* unidad de tiempo de las series: potencia de 2 cercana al tiempo de caida de la pareja mas junta */

EXP f *pEst(void) { return (f *)&E; }
EXP int tamEst(void) { return sizeof(Est) / sizeof(f); }
EXP f *pSal(void) { return sal; }

/* suma sin perder lo redondeado: (a, e) += b */
static inline void acumula(f *a, f *e, f b) { b += *e; f s = *a + b; *e = b - (s - *a); *a = s; }

/* 2^(j/4) */
static inline f pot4(int j) {
  static const f q[4] = {1.0, 1.189207115002721, 1.4142135623730951, 1.681792830507429};
  int e = j >> 2; union { unsigned long long u; f d; } w; w.u = (unsigned long long)(1023 + e) << 52; return w.d * q[j & 3];
}
static inline int expo(f a) { union { f d; unsigned long long u; } w; w.d = a; return (int)((w.u >> 52) & 2047) - 1023; }
static inline int divs(int a, int b) { return a >= 0 ? a / b : -((-a + b - 1) / b); }

/* Calcula las series y devuelve el paso. D: 2 si todo ocurre en un plano, 3 si no */
static inline __attribute__((always_inline)) f serie_(const int n, const int D) {
  f d[6][3][K + 1], s[6][K + 1], u[6][K + 1]; int pi[6], pj[6], np = 0;
  if (inv[1] == 0) for (int k = 1; k < K + 2; k++) inv[k] = 1.0 / k;
  for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (E.m[i] > 0 || E.m[j] > 0) { pi[np] = i; pj[np++] = j; }
  for (int i = 0; i < n; i++) for (int c = 0; c < D; c++) { cx[i][c][0] = E.x[i][c]; cv[i][c][0] = E.v[i][c]; }
  /* sin esta unidad, en un choque casi frontal las derivadas altas pasan de 10^308 */
  { int e = 4000; for (int p = 0; p < np; p++) { f r = 0; for (int c = 0; c < D; c++) { f q = (E.x[pj[p]][c] - E.x[pi[p]][c]) + (E.dx[pj[p]][c] - E.dx[pi[p]][c]); r += q * q; } int g = divs(3 * expo(r) - 2 * expo(E.m[pi[p]] + E.m[pj[p]]), 4); if (g < e) e = g; } if (e > 200) e = 200; if (e < -400) e = -400; ut = pot4(4 * e); }
  for (int k = 0; k < K; k++) {
    f a[NM][3] = {{0}};
    for (int p = 0; p < np; p++) {
      int i = pi[p], j = pj[p]; f sk = 0, uk = 0;
      for (int c = 0; c < D; c++) { d[p][c][k] = cx[j][c][k] - cx[i][c][k]; if (k == 0) d[p][c][0] += E.dx[j][c] - E.dx[i][c]; }
      for (int c = 0; c < D; c++) { const f *q = d[p][c]; f z = 0; for (int l = 0; l <= k; l++) z += q[l] * q[k - l]; sk += z; }
      s[p][k] = sk;
      if (k == 0) uk = 1.0 / (sk * raiz(sk));
      else { for (int l = 0; l < k; l++) uk += (-1.5 * (k - l) - l) * s[p][k - l] * u[p][l]; uk *= inv[k] / s[p][0]; }
      u[p][k] = uk;
      for (int c = 0; c < D; c++) { const f *q = d[p][c]; f z = 0; for (int l = 0; l <= k; l++) z += q[l] * u[p][k - l]; a[i][c] += E.m[j] * z; a[j][c] -= E.m[i] * z; }
    }
    for (int i = 0; i < n; i++) for (int c = 0; c < D; c++) { cx[i][c][k + 1] = cv[i][c][k] * ut * inv[k + 1]; cv[i][c][k + 1] = a[i][c] * ut * inv[k + 1]; }
  }
  /* radio de convergencia de cada pareja, redondeado hacia abajo a un cuarto de octava */
  int jm = 4000;
  for (int p = 0; p < np; p++) {
    f a = 0, b = 0; for (int c = 0; c < D; c++) { f q = cx[pj[p]][c][K] - cx[pi[p]][c][K], r = d[p][c][K - 1]; a += q * q; b += r * r; }
    int e0 = expo(s[p][0]), j1 = a > 0 ? divs(e0 - expo(a) - 1, K / 2) : 4000, j2 = b > 0 ? divs(2 * (e0 - expo(b) - 1), K - 1) : 4000;
    if (j1 < jm) jm = j1; if (j2 < jm) jm = j2;
  }
  if (jm > 60) jm = 60; if (jm < -400) jm = -400;
  return ut * pot4(jm) * 0.16; /* error relativo de cada paso: 0,16^20 = 10^-16 */
}
static f serie(int plano) { int n = (int)E.n; return n == 3 ? (plano ? serie_(3, 2) : serie_(3, 3)) : n == 4 ? serie_(4, 3) : serie_(2, 3); }
EXP f calculaSerie(void) { return serie(0); }

/* suma la serie sin el termino 0 */
static inline f cola(const f *c, f h) { h /= ut; f z = c[K]; for (int k = K - 1; k > 0; k--) z = z * h + c[k]; return z * h; }
static void da(f h, int D) { int n = (int)E.n; for (int i = 0; i < n; i++) for (int c = 0; c < D; c++) { acumula(&E.x[i][c], &E.dx[i][c], cola(cx[i][c], h)); acumula(&E.v[i][c], &E.dv[i][c], cola(cv[i][c], h)); } acumula(&E.t, &E.dt_, h); }

/* Un paso, sin pasar de tmax. Devuelve lo que ha avanzado; las series quedan listas para evalua() */
EXP f paso(f tmax) { f h = serie(0), q = tmax - E.t; if (h > q) h = q; da(h, 3); return h; }
/* Estado a una distancia h del principio del ultimo paso */
EXP void evalua(f h) { int n = (int)E.n; for (int i = 0; i < n; i++) for (int c = 0; c < 3; c++) { sal[i * 6 + c] = cx[i][c][0] + cola(cx[i][c], h); sal[i * 6 + 3 + c] = cv[i][c][0] + cola(cv[i][c], h); } }

/* Si un cuerpo se marcha para siempre devuelve su numero (1, 2 o 3), y si no, 0: los otros dos forman pareja,
 * el va mas deprisa que la velocidad de escape, se aleja y esta a mas de 10 veces el tamano de la pareja */
EXP int fuga(void) {
  for (int i = 0; i < 3; i++) {
    int j = (i + 1) % 3, k = (i + 2) % 3; f mp = E.m[j] + E.m[k], M = mp + E.m[i], r2 = 0, v2 = 0, R2 = 0, V2 = 0, RV = 0; if (mp <= 0) continue;
    for (int c = 0; c < 3; c++) { f r = E.x[k][c] - E.x[j][c], v = E.v[k][c] - E.v[j][c], R = E.x[i][c] - (E.m[j] * E.x[j][c] + E.m[k] * E.x[k][c]) / mp, V = E.v[i][c] - (E.m[j] * E.v[j][c] + E.m[k] * E.v[k][c]) / mp; r2 += r * r; v2 += v * v; R2 += R * R; V2 += V * V; RV += R * V; }
    if (RV <= 0 || R2 < 25 * r2) continue;
    f a = 1 / (2 / raiz(r2) - v2 / mp); if (a <= 0 || R2 < 400 * a * a) continue;
    if (V2 / 2 - M / raiz(R2) > 0) return i + 1;
  }
  return 0;
}

/* Tres masas iguales que se sueltan quietas: dos en (-1/2, 0) y (1/2, 0) y la tercera en (x, y).
 * Devuelve quien sale despedido (0 si nadie antes de tmax); el tiempo queda en sal[0] */
EXP int final_(f x, f y, f tmax) {
  Est z = {0}; E = z; E.n = 3; for (int i = 0; i < 3; i++) E.m[i] = 1;
  E.x[0][0] = -0.5; E.x[1][0] = 0.5; E.x[2][0] = x; E.x[2][1] = y; int q = 0, np = 0;
  while (E.t < tmax && np++ < 40000) { f h = serie(1); if (h < 1e-13) break; da(h, 2); if ((q = fuga())) break; }
  sal[0] = E.t; return q;
}
/* Una fila del mapa: 2 bytes por punto, quien se va y 255 (1 - t / tmax)^2 */
static unsigned char fila_[8192]; EXP unsigned char *pFila(void) { return fila_; }
EXP void fila(f x0, f dx, f y, int n, f tmax) { for (int i = 0; i < n; i++) { int q = final_(x0 + i * dx, y, tmax); f b = 1 - sal[0] / tmax; if (b < 0) b = 0; fila_[2 * i] = q; fila_[2 * i + 1] = (unsigned char)(255 * b * b); } }

/* Nube de asteroides sin masa en el sistema que gira con los dos cuerpos grandes (problema restringido circular).
 * Unidades: distancia, masa total y velocidad angular valen 1; el grande en (-mu, 0, 0) y el pequeno en (1 - mu, 0, 0). */
#define NN 4096
static f nx[NN][6]; static int nv[NN]; EXP f *pNube(void) { return &nx[0][0]; } EXP int *pViva(void) { return nv; }
static inline void ac(const f *q, f mu, f *o) {
  f a = q[0] + mu, b = q[0] - 1 + mu, yz = q[1] * q[1] + q[2] * q[2], r1 = a * a + yz, r2 = b * b + yz; r1 = (1 - mu) / (r1 * raiz(r1)); r2 = mu / (r2 * raiz(r2));
  o[0] = q[3]; o[1] = q[4]; o[2] = q[5]; o[3] = q[0] + 2 * q[4] - r1 * a - r2 * b; o[4] = q[1] - 2 * q[3] - (r1 + r2) * q[1]; o[5] = -(r1 + r2) * q[2];
}
/* choca1, choca2: radios de los dos cuerpos; lejos: distancia a la que se da por perdido */
EXP void nube(int n, f mu, f t, f choca1, f choca2, f lejos) {
  for (int i = 0; i < n; i++) if (nv[i] == 1) {
    f *q = nx[i], s = 0;
    while (s < t) {
      f a = q[0] + mu, b = q[0] - 1 + mu, yz = q[1] * q[1] + q[2] * q[2], r1 = a * a + yz, r2 = b * b + yz;
      if (r1 < choca1 * choca1) { nv[i] = 2; break; } if (r2 < choca2 * choca2) { nv[i] = 3; break; } if (r1 > lejos * lejos) { nv[i] = 4; break; }
      r1 = raiz(r1 * raiz(r1) / (1 - mu)); r2 = mu > 0 ? raiz(r2 * raiz(r2) / mu) : 1e9; f h = 0.05 * (r1 < r2 ? r1 : r2); if (h > 0.05) h = 0.05; if (h > t - s) h = t - s;
      f k1[6], k2[6], k3[6], k4[6], p[6]; ac(q, mu, k1); for (int c = 0; c < 6; c++) p[c] = q[c] + h / 2 * k1[c]; ac(p, mu, k2); for (int c = 0; c < 6; c++) p[c] = q[c] + h / 2 * k2[c]; ac(p, mu, k3); for (int c = 0; c < 6; c++) p[c] = q[c] + h * k3[c]; ac(p, mu, k4);
      for (int c = 0; c < 6; c++) q[c] += h / 6 * (k1[c] + 2 * k2[c] + 2 * k3[c] + k4[c]); s += h; if (h <= 0) break;
    }
  }
}
void *memset(void *d, int c, unsigned long n) { unsigned char *p = d; while (n--) *p++ = c; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { unsigned char *p = d; const unsigned char *q = s; while (n--) *p++ = *q++; return d; }
