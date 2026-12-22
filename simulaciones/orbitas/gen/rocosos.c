/* Fase 2: choques gigantes entre embriones tras disiparse el gas. Parte del estado final de la fase 1. uso: rocosos estado.est semilla salida MaFinal */
#include "../motor/motor.c"
#include "marcos.h"
int main(int c, char **v) {
  char f[200]; srand48(atoi(v[2])); inicia(0.025, 0); limites(0.12, 200); double T0 = carga(v[1]), fin = atof(v[4]) * 1e6;
  /* solo Jupiter y Saturno; los gigantes helados apenas influyen aqui */
  for (int i = n - 1; i >= 0; i--) { double r = sqrt(X[i]*X[i]+Y[i]*Y[i]+Z[i]*Z[i]); if ((ID[i] >= 3 && ID[i] <= 5) || (ID[i] >= 1000 && r > 5)) quita(i); }
  for (int i = 0; i < n; i++) if (ID[i] >= 100) { double q = 1 + 1e-7 * (azar() - 0.5); X[i] *= q; Y[i] *= q; } /* semilla: 15 km de diferencia */
  cierra(); sprintf(f, "%s.mar", v[3]); FILE *o = fopen(f, "wb"); marco(o, T0); clock_t ck = clock(); long q = 0;
  while (T0 + t < fin) { avanza(2000); q++; double tt = T0 + t - 4e6; int cad = tt < 2e6 ? 1 : tt < 1e7 ? 2 : 5; if (q % cad == 0) marco(o, T0);
    if (q % 5000 == 0) { double *y = estado(), e[5]; fprintf(stderr, "%.2f n=%d na=%d %.0fs |", (T0 + t) / 1e6, n, na, (double)(clock() - ck) / CLOCKS_PER_SEC); for (int i = 0; i < na; i++) { elem5(y + 6*i, G, e); fprintf(stderr, " %d:%.2f/%.2f m%.2f", ID[i], e[0], hypot(e[1], e[2]), M[i] / MT); } fprintf(stderr, "\n"); sprintf(f, "%s.suc", v[3]); listaSucesos(f, T0); sprintf(f, "%s.est", v[3]); guarda(f, T0); }
    int emb = 0; for (int i = 0; i < na; i++) emb += ID[i] >= 100; if (emb < 2) break; }
  sprintf(f, "%s.est", v[3]); guarda(f, T0); sprintf(f, "%s.suc", v[3]); listaSucesos(f, T0);
}
