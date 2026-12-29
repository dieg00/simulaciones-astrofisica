/* Con la masa del Sol, la unidad astronomica y G = 1, la unidad de tiempo son 58,13 dias (un año / 2 pi) y la de velocidad, 29,78 km/s.
 * De los parametros astrodinamicos del JPL (ssd.jpl.nasa.gov/astro_par.html): GM del Sol y definicion de la ua. */
export const UA = 149597870.7, GMS = 132712440041.279419, UT = Math.sqrt(UA ** 3 / GMS), DIA = 86400 / UT, ANO = 365.25 * DIA, KMS = UA / UT; // km, km3/s2, s; dia y año en unidades de tiempo; km/s por unidad
export const GM = { tierra: 398600.435507, luna: 4902.800118, jupiter: 126712764.1 }; export const MT = GM.tierra / GMS, ML = GM.luna / GMS, MJ = GM.jupiter / GMS;
export const RSOL = 695700 / UA; // radio nominal del Sol (IAU 2015) en ua
/* Luminosidad de una estrella de la secuencia principal, en soles. Ley aproximada: L = M^3,5 */
export const luz = (m) => m ** 3.5;
/* Temperatura de equilibrio en kelvin de un planeta oscuro que gira rapido: 278,3 K a 1 ua del Sol, sin atmosfera ni reflejo */
export const temperatura = (flujo) => 278.3 * flujo ** 0.25;
