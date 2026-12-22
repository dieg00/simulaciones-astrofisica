/* Fase 1: disco de gas. Gran Viraje (Walsh et al. 2011) con calendario de migracion impuesto. uso: disco semilla salida [Ma finales] */
#include "../motor/motor.c"
#include "marcos.h"
static double lerp(double a, double b, double x) { return x < 0 ? a : x > 1 ? b : a + (b - a) * x; }
int main(int c, char **v) {
  int sem = atoi(v[1]); double fin = c > 3 ? atof(v[3]) * 1e6 : 4e6, T0 = 2.0e6; char f[200]; srand48(sem); inicia(0.025, 0); limites(0.15, 300); ponTol(getenv("TOL") ? atof(getenv("TOL")) : 1e-12, getenv("KV") ? atof(getenv("KV")) : 0.08);
  double m0[5] = { 20, 10, 5, 5, 5 }, a0[5] = { 3.5, 4.6, 6.2, 8.4, 11 }, mf[5] = { 317.83, 95.16, 15, 14.54, 17.15 };
  double af = 5.45, raz[5] = { 1, 1.3125, 1.3125 * 1.3125, 1.3125 * 1.3125 * 1.59, 1.3125 * 1.3125 * 1.59 * 1.3125 };
  for (int i = 0; i < 5; i++) kep(i + 1, 1, m0[i] * MT, 1.3, a0[i], 0.002, 0.001);
  int ne = getenv("SOLO") ? 0 : 26; for (int i = 0; i < ne; i++) { double u = (i + azar()) / ne, a = 0.55 + (2.9 - 0.55) * u; kep(100 + i, 1, 1.85 / ne * MT * (a < 0.75 ? 0.6 : 1), 3, a, ray(0.005), ray(0.0025)); }
  int npl = getenv("SOLO") ? 0 : 120; for (int i = 0; i < npl; i++) kep(1000 + i, 0, 1.85 / npl * MT, 3, 0.55 + 2.45 * azar(), ray(0.01), ray(0.005));
  cierra(); ponGas(1);
  sprintf(f, "%s.mar", v[2]); FILE *o = fopen(f, "wb"); marco(o, T0); clock_t ck = clock(); int q = 0;
  while (T0 + t < fin) { if (getenv("PR") && t > atof(getenv("PR"))) { fprintf(stderr, "%s %s %.1f us/paso, pares %.3f, bs %.3f n=%d\n", getenv("TOL"), getenv("KV"), (double)(clock() - ck) / CLOCKS_PER_SEC * 1e6 / cuPaso, (double)cuPar / cuPaso, (double)cuBS / cuPaso, n); return 0; }
    double ma = (T0 + t) / 1e6, gasf = 0.2 * exp(-(ma - 2.0) / 0.8) * (ma > 3.5 ? lerp(1, 0, (ma - 3.5) / 0.45) : 1), aj;
    double cJ = lerp(0, 1, (ma - 2.0) / 0.2); M[0] = MT * m0[0] * pow(mf[0] / m0[0], cJ); double tm = 2.2, tv = 2.3;
    aj = ma < tm ? 3.5 : ma < tv ? lerp(3.5, 1.5, (ma - tm) / (tv - tm)) : af - (af - 1.5) * exp(-(ma - tv - 0.01) / 0.35); if (aj < 1.5) aj = 1.5;
    M[1] = MT * (ma < tm ? lerp(10, 30, (ma - 2.0) / 0.2) : ma < tv ? lerp(30, 60, (ma - tm) / 0.1) : lerp(60, mf[1], (ma - tv) / 1.2));
    for (int i = 2; i < 5; i++) M[i] = MT * lerp(5, mf[i], (ma - tv) / 1.5);
    double as[5]; as[0] = aj; as[1] = aj * raz[1]; /* Saturno va siempre justo detras, en 3:2 */
    double x = ma < tv ? 0 : (aj - 1.5) / (af - 1.5); for (int i = 2; i < 5; i++) as[i] = lerp(a0[i], af * raz[i], x);
    double Sg = 1700 * gasf * 1.496e13 * 1.496e13 / 1.98841e33; double *y = estado();
    disco(1.4e-9 * gasf * 1.496e13, 0.04);
    for (int i = 0; i < n; i++) { double r = sqrt(y[6*i]*y[6*i]+y[6*i+1]*y[6*i+1]);
      if (ID[i] <= 5) { int k = ID[i] - 1; TA[i] = k < 2 ? 5e3 : 1e4; AT[i] = as[k]; TE[i] = k ? 4e3 : 1e4; TI[i] = 1e4; double rj = 1.3; R[i] = cbrt(3 * M[i] * 1.98841e33 / (4 * M_PI * rj)) / 1.496e13; }
      else if (i < na) { double tw = pow(r, 1.5) / 6.2832 / M[i] / Sg * 2.56e-6; if (r > 0.75 * as[0]) tw *= 5; TE[i] = tw / 0.78; TI[i] = tw / 0.544; }
      else DR[i] = 2.5e-8; }
    avanza(256); if (++q % 1 == 0 && (int)((T0 + t) / 5000) != (int)((T0 + t - 5.5) / 5000)) { marco(o, T0); if (((int)((T0 + t) / 5000)) % 40 == 0) { fprintf(stderr, "%.2f n=%d na=%d %.0fs J %.3f S %.3f\n", (T0 + t) / 1e6, n, na, (double)(clock() - ck) / CLOCKS_PER_SEC, as[0], as[1]); sprintf(f, "%s.suc", v[2]); listaSucesos(f, T0); } }
  }
  sprintf(f, "%s.est", v[2]); guarda(f, T0); sprintf(f, "%s.suc", v[2]); listaSucesos(f, T0);
}
