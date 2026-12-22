/* a, e cos(varpi), e sen(varpi), sen(i/2) cos(Omega), sen(i/2) sen(Omega) a partir del estado heliocentrico */
#include <math.h>
static void elem5(const double *s, double mu, double *o) {
  double x = s[0], y = s[1], z = s[2], u = s[3], v = s[4], w = s[5], r = sqrt(x*x+y*y+z*z), v2 = u*u+v*v+w*w, a = 1 / (2 / r - v2 / mu);
  double hx = y*w-z*v, hy = z*u-x*w, hz = x*v-y*u, H = sqrt(hx*hx+hy*hy+hz*hz), ex = (v*hz-w*hy)/mu-x/r, ey = (w*hx-u*hz)/mu-y/r, ez = (u*hy-v*hx)/mu-z/r;
  double e = sqrt(ex*ex+ey*ey+ez*ez), i = acos(hz / H), Om = atan2(hx, -hy), co = cos(Om), so = sin(Om), nx = co, ny = so;
  double cw = ex*nx+ey*ny, sw = (ez / (sin(i) + 1e-300)); if (sin(i) < 1e-7) { Om = 0; cw = ex; sw = ey; } double om = atan2(sw, cw), vp = Om + om;
  o[0] = a; o[1] = e * cos(vp); o[2] = e * sin(vp); o[3] = sin(i / 2) * cos(Om); o[4] = sin(i / 2) * sin(Om);
}
