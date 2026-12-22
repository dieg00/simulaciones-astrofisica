/* Fase 2b: los choques siguen tras la inestabilidad. Jupiter y Saturno pasan de golpe a las orbitas con que salen de ella (js.txt, de la fase 3).
 * Fase 2: choques gigantes entre embriones tras disiparse el gas. Parte del estado final de la fase 1. uso: rocosos estado.est semilla salida MaFinal */
#include "../motor/motor.c"
#include "marcos.h"
int main(int c, char **v) {
  char f[200]; srand48(atoi(v[2])); inicia(0.025, 0); limites(0.12, 200); double T0 = carga(v[1]), fin = atof(v[4]) * 1e6;
  /* solo Jupiter y Saturno; los gigantes helados apenas influyen aqui */
  for (int i = n - 1; i >= 0; i--) { double r = sqrt(X[i]*X[i]+Y[i]*Y[i]+Z[i]*Z[i]); if ((ID[i] >= 3 && ID[i] <= 5) || (ID[i] >= 1000 && r > 5)) quita(i); }
  for (int i = 0; i < n; i++) if (ID[i] >= 100) { double q = 1 + 1e-7 * (azar() - 0.5); X[i] *= q; Y[i] *= q; } /* semilla: 15 km de diferencia */
  { for (int i = n - 1; i >= 0; i--) if (ID[i] <= 2) quita(i); FILE *g = fopen("out/js.txt", "r"); double b[6]; int na0 = na; static double q[2048][8]; int m = n; for (int i = 0; i < m; i++) { double a[8] = { ID[i], M[i], X[i], Y[i], Z[i], U[i], W[i], S[i] }; memcpy(q[i], a, 64); q[i][0] += 0; } double rr[2048]; memcpy(rr, R, sizeof rr); n = na = 0;
    for (int i = 0; i < na0; i++) { anade((int)q[i][0], 1, q[i][1], 3, q[i][2], q[i][3], q[i][4], q[i][5], q[i][6], q[i][7]); R[i] = rr[i]; }
    for (int i = 1; i <= 2; i++) { if (fscanf(g, "%lf %lf %lf %lf %lf %lf", b, b+1, b+2, b+3, b+4, b+5) != 6) return 1; double e = hypot(b[2], b[3]), vp = atan2(b[3], b[2]), si = hypot(b[4], b[5]), Om = atan2(b[5], b[4]), inc = 2 * asin(si), w = vp - Om, L = azar() * 2 * M_PI, E = L; for (int k = 0; k < 50; k++) E -= (E - e * sin(E) - L) / (1 - e * cos(E));
      double mu = G * (1 + b[0]), a = b[1], bb = sqrt(1 - e * e), x = a * (cos(E) - e), y = a * bb * sin(E), nn = sqrt(mu / a) / (1 - e * cos(E)), u = -nn * sin(E), v = nn * bb * cos(E), cw = cos(w), sw = sin(w), cO = cos(Om), sO = sin(Om), ci = cos(inc), si2 = sin(inc);
      anade(i, 1, b[0], 1.3, RX(x, y), RY(x, y), si2 * (sw * x + cw * y), RX(u, v), RY(u, v), si2 * (sw * u + cw * v)); } fclose(g);
    for (int i = na0; i < m; i++) { int k = anade((int)q[i][0], 0, q[i][1], 3, q[i][2], q[i][3], q[i][4], q[i][5], q[i][6], q[i][7]); R[k] = rr[i]; } }
  cierra(); sprintf(f, "%s.mar", v[3]); FILE *o = fopen(f, "wb"); marco(o, T0); clock_t ck = clock(); long q = 0;
  while (T0 + t < fin) { avanza(2000); q++; double tt = T0 + t - 4e6; int cad = tt < 2e6 ? 1 : tt < 1e7 ? 2 : 5; if (q % cad == 0) marco(o, T0);
    if (q % 5000 == 0) { double *y = estado(), e[5]; fprintf(stderr, "%.2f n=%d na=%d %.0fs |", (T0 + t) / 1e6, n, na, (double)(clock() - ck) / CLOCKS_PER_SEC); for (int i = 0; i < na; i++) { elem5(y + 6*i, G, e); fprintf(stderr, " %d:%.2f/%.2f m%.2f", ID[i], e[0], hypot(e[1], e[2]), M[i] / MT); } fprintf(stderr, "\n"); sprintf(f, "%s.suc", v[3]); listaSucesos(f, T0); sprintf(f, "%s.est", v[3]); guarda(f, T0); }
    int emb = 0; for (int i = 0; i < na; i++) emb += ID[i] >= 100; if (emb < 2) break; }
  sprintf(f, "%s.est", v[3]); guarda(f, T0); sprintf(f, "%s.suc", v[3]); listaSucesos(f, T0);
}
