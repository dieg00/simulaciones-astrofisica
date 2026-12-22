/* Fase 3: cadena resonante de cinco gigantes + disco exterior de planetesimales -> inestabilidad.
 * uso: gigantes semilla salida masaDisco npl [Ma max]   Configuracion de Nesvorny y Morbidelli (2012): 3:2, 3:2, 2:1, 3:2 */
#include "../motor/motor.c"
#include "marcos.h"
int main(int c, char **v) {
  int sem = atoi(v[1]), np0 = atoi(v[4]); double md = atof(v[3]), tm = c > 5 ? atof(v[5]) * 1e6 : 100e6; char f[200]; srand48(sem); inicia(0.4, 0); int det = getenv("DET") != 0; limites(1, 1000);
  double m[5] = { 317.83, 95.16, 15, 14.54, 17.15 }, rz[4] = { 1.5, 1.5, 2, 1.5 }, a[5] = { 5.45 };
  for (int i = 1; i < 5; i++) a[i] = a[i - 1] * pow(rz[i - 1] , 2.0 / 3);
  for (int i = 0; i < 5; i++) kep(i + 1, 1, m[i] * MT, i < 2 ? 1.0 : 1.5, a[i] * (1 + 0.012 * i), 0.002, 0.002);
  cierra(); ponGas(1); disco(0, 0.05);
  for (int i = 0; i < 5; i++) { TA[i] = i ? 4e5 : 5e4; AT[i] = i ? a[i] * (1 - 0.012 * i) : a[0]; TE[i] = i < 2 ? 1e4 : 3e3; TI[i] = 2e4; }
  double fin = 6e5 + 2e5 * azar(); while (t < fin) avanza(1000);
  ponGas(0); double *y = estado(), e[5], P0 = 0; char lin[400] = ""; for (int i = 0; i < 5; i++) { elem5(y + 6 * i, G * (1 + M[i]), e); double P = pow(e[0], 1.5); char b[60]; sprintf(b, " %.2f(e%.3f r%.3f)", e[0], hypot(e[1], e[2]), i ? P / P0 : 0); strcat(lin, b); P0 = P; }
  double ae = e[0]; if (n < 5) { printf("%d cadena rota\n", sem); return 0; }
  double s[5][9]; for (int i = 0; i < 5; i++) { s[i][0] = M[i]; for (int j = 0; j < 6; j++) s[i][j + 1] = y[6 * i + j]; }
  inicia(0.5, 0); for (int i = 0; i < 5; i++) anade(i + 1, 1, s[i][0], i < 2 ? 1.0 : 1.5, s[i][1], s[i][2], s[i][3], s[i][4], s[i][5], s[i][6]);
  double r0 = ae + (getenv("DELTA") ? atof(getenv("DELTA")) : 1.0), r1 = 30; for (int i = 0; i < np0; i++) kep(1000 + i, 0, md / np0 * MT, 1, r0 + (r1 - r0) * azar(), ray(0.01), ray(0.005)); /* Sigma ~ 1/r */
  cierra(); sprintf(f, "%s.mar", v[2]); FILE *o = fopen(f, "wb"); double e0 = energia(); double tins = -1; clock_t ck = clock(); long q = 0; const char *fz = "ok"; marco(o, 0);
  if (getenv("CLON")) { fclose(o); inicia(0.5, 0); limites(1, 1000); double T1 = carga(getenv("CLON")); double q = 1 + 1e-9 * (sem + azar()); X[0] *= q; cierra(); ponT(T1); sprintf(f, "%s.mar", v[2]); o = fopen(f, "wb"); marco(o, 0); lin[0] = 0; } /* clon: 100 m de diferencia en Jupiter */
  while (t < tm) { if (getenv("PUNTO") && q % 1000 == 0) { sprintf(f, "%s.t%d", v[2], (int)(t / 1e6)); guarda(f, 0); }
    avanza(2000); q++; if (na < 5 && tins < 0) tins = t; if (det || q % 20 == 0) { if (!det) { int k = n; n = na; marco(o, 0); n = k; } else if (tins < 0 || t < tins + 2e6 ? q % 2 == 0 : q % 50 == 0) marco(o, 0); }
    if (na < 4) { fz = "pocos"; break; } double *y = estado(), e[5]; elem5(y, G * (1 + M[0]), e); if (ID[0] != 1 || ID[1] != 2) { fz = "sinJS"; break; }
    if (tins < 0 && t > 25e6) { fz = "tranquilo"; break; }
    if (tins >= 0 && t > tins + 1e5 && t < tins + 2e6) { double w[5]; elem5(y + 6, G * (1 + M[1]), w); if (w[0] > 11.5 || w[0] < 7.2 || e[0] < 4.6 || e[0] > 5.6) { fz = "S lejos"; break; } }
    if (tins >= 0 && t > tins + 5e6) { int mal = 0; for (int i = 2; i < na; i++) { elem5(y + 6 * i, G, e); if (e[0] < 12 || e[0] > 34) mal = 1; } elem5(y + 6, G, e); if (e[0] < 8.3 || e[0] > 10.6) mal = 1; if (mal) { fz = "hielo"; break; } }
  }
  y = estado(); printf("%d %s t=%.1f ins=%.2f n=%d %.0fs |%s | ", sem, fz, t / 1e6, tins / 1e6, n, (double)(clock() - ck) / CLOCKS_PER_SEC, lin); for (int i = 0; i < na; i++) { elem5(y + 6 * i, G, e); printf(" %d:%.2f e%.3f i%.1f", ID[i], e[0], hypot(e[1], e[2]), 2 * asin(hypot(e[3], e[4])) * 57.3); } printf("\n");
  sprintf(f, "%s.est", v[2]); guarda(f, 0); sprintf(f, "%s.suc", v[2]); listaSucesos(f, 0); (void)e0;
}
