/* Marcos de salida: t, n y por cuerpo id, m, a, h, k, p, q en float; y estado completo para continuar */
#include "elem.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
static void marco(FILE *o, double t0) { double *y = estado(), e[5]; int q = 0; float *b = malloc(28 * (n + 1)); for (int i = 0; i < n; i++) { elem5(y + 6 * i, G * (msol + M[i]), e); if (!(e[0] > 0) || e[0] > 2000) continue; float *f = b + 7 * q++; f[0] = ID[i]; f[1] = M[i]; for (int j = 0; j < 5; j++) f[2 + j] = e[j]; }
  float c[2] = { (float)((t0 + t) / 1e6), q }; fwrite(c, 4, 2, o); fwrite(b, 28, q, o); fflush(o); free(b); }
static void guarda(const char *f, double t0) { FILE *o = fopen(f, "wb"); double c[3] = { t0 + t, n, na }; fwrite(c, 8, 3, o); double *y = estado(); for (int i = 0; i < n; i++) { double b[9] = { ID[i], M[i], R[i], y[6*i], y[6*i+1], y[6*i+2], y[6*i+3], y[6*i+4], y[6*i+5] }; fwrite(b, 8, 9, o); } fclose(o); }
static double carga(const char *f) { FILE *o = fopen(f, "rb"); double c[3], b[9]; if (!o || !fread(c, 24, 1, o)) exit(1); for (int i = 0; i < c[1]; i++) { if (!fread(b, 72, 1, o)) exit(1); int k = anade((int)b[0], i < c[2], b[1], 3, b[3], b[4], b[5], b[6], b[7], b[8]); R[k] = b[2]; } fclose(o); return c[0]; }
static double azar(void) { return drand48(); }
static double ray(double s) { return s * sqrt(-2 * log(1 - azar())); }
static int kep(int id, int act, double m, double rho, double a, double e, double inc) { /* angulos al azar */
  double mu = G * msol, L = azar() * 2 * M_PI, w = azar() * 2 * M_PI, Om = azar() * 2 * M_PI, E = L; for (int k = 0; k < 50; k++) E -= (E - e * sin(E) - L) / (1 - e * cos(E));
  double b = sqrt(1 - e * e), x = a * (cos(E) - e), y = a * b * sin(E), nn = sqrt(mu / a) / (1 - e * cos(E)), u = -nn * sin(E), v = nn * b * cos(E);
  double cw = cos(w), sw = sin(w), cO = cos(Om), sO = sin(Om), ci = cos(inc), si = sin(inc);
#define RX(p, q) (cO * (cw * p - sw * q) - sO * ci * (sw * p + cw * q))
#define RY(p, q) (sO * (cw * p - sw * q) + cO * ci * (sw * p + cw * q))
#define RZ(p, q) (si * (sw * p + cw * q))
  return anade(id, act, m, rho, RX(x, y), RY(x, y), RZ(x, y), RX(u, v), RY(u, v), RZ(u, v)); }
#define MT 3.0034896e-6
static void listaSucesos(const char *f, double t0) { FILE *o = fopen(f, "w"); for (int i = 0; i < nev; i++) fprintf(o, "%.6f %d %d %d\n", (t0 + EV[4*i]) / 1e6, (int)EV[4*i+1], (int)EV[4*i+2], (int)EV[4*i+3]); fclose(o); }
