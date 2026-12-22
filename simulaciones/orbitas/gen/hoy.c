/* Sistema solar real desde J2000 hacia atras (o adelante): guarda a,h,k,p,q en el sistema del plano invariable. uso: hoy estados.txt anos paso_dias cada_anos salida */
#include "../motor/motor.c"
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#include "elem.h"

int main(int c, char **v) {
  FILE *f = fopen(v[1], "r"); double T = atof(v[2]), p = atof(v[3]) / 365.25, cada = atof(v[4]); double s[8][7];
  for (int i = 0; i < 8; i++) for (int j = 0; j < 7; j++) if (fscanf(f, "%lf", &s[i][j]) != 1) return 1;
  int por = (int)(cada / fabs(p) + 0.5); p = (T < 0 ? -1 : 1) * cada / por;
  inicia(p, 1); for (int i = 0; i < 8; i++) anade(i, 1, s[i][0], i < 4 ? 5 : 1.3, s[i][1], s[i][2], s[i][3], s[i][4], s[i][5], s[i][6]); cierra();
  double e0 = energia(); FILE *o = fopen(v[5], "wb"); clock_t t0 = clock(); long N = (long)(fabs(T) / cada + 0.5);
  for (long k = 0; k <= N; k++) { double *y = estado(), z[41]; z[0] = t; for (int i = 0; i < 8; i++) elem5(y + 6 * i, G * (1 + M[i]), z + 1 + 5 * i); fwrite(z, 8, 41, o); if (k < N) avanza(por); if (N > 100 && k % (N / 10) == 0) { fprintf(stderr, "%.3g a  dE/E %.2e  %.0f s n=%d enc=%d\n", t, (energia() - e0) / e0, (double)(clock() - t0) / CLOCKS_PER_SEC, n, cerca); fflush(o); } }
  double *y = estado(); for (int i = 0; i < 8; i++) printf("%d %.7f %.7f %.7f\n", i, y[6 * i], y[6 * i + 1], y[6 * i + 2]);
}
