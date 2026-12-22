/* Catálogo de cadenas de reacciones. Cada paso: r = lo que entra, p = lo que sale, id = tasa en datos.js,
 * de = núcleo cuya vida media se muestra, X = fracciones de masa supuestas para sus compañeros. */
const SOLAR = { p: .705, he4: .275, c12: .0030, n14: .0009, o16: .0084, ne20: .0019, mg24: .0008, si28: .0009 };
const COMPOS = {
  solar: { n: 'Como el Sol al nacer', X: SOLAR },
  helio: { n: 'Núcleo de helio', X: { he4: .98, n14: .013, c12: .001, ne20: .002, mg24: .001 } },
  carbono: { n: 'Carbono y oxígeno', X: { c12: .4, o16: .58, ne22: .02 } },
  neon: { n: 'Oxígeno y neón', X: { o16: .7, ne20: .27, mg24: .03 } },
};
const PP = { r: ['p', 'p'], p: ['d', 'e+', 'nu'], id: 'p p>d', de: 'p', X: { p: .35 },
  txt: 'Dos protones no forman un núcleo estable. Justo mientras se tocan, uno tiene que convertirse en neutrón por la fuerza débil. Es unas 10²³ veces menos probable que una fusión sin ese cambio, y por eso el Sol dura miles de millones de años.' };
const DP = { r: ['d', 'p'], p: ['he3', 'g'], id: 'd p>he3', de: 'd', X: { p: .35 },
  txt: 'Aquí no hay que cambiar ningún protón, así que el deuterio desaparece en segundos. La energía sale en un fotón gamma.' };
const H34 = { r: ['he3', 'he4'], p: ['be7', 'g'], id: 'he3 he4>be7', de: 'he3', X: { he4: .6 },
  txt: 'El helio-3 encuentra un helio-4 en lugar de otro helio-3. De aquí salen las ramas II y III.' };
const CADENAS = [
  { id: 'pp1', n: 'pp I', sitio: 'Centro del Sol', T: 15.6e6, rho: 150, ye: .68, comp: 'solar', nota: 'Convierte 4 protones en un helio-4. Los dos primeros pasos ocurren dos veces por cada helio.', pasos: [PP, DP,
    { r: ['he3', 'he3'], p: ['he4', 'p', 'p'], id: 'he3 he3>he4 p p', de: 'he3', X: { he3: 1e-5 }, txt: 'Los dos protones sobrantes vuelven al gas. El reparto de energía entre los tres fragmentos varía de un choque a otro; el dibujo muestra uno posible.' }] },
  { id: 'pp2', n: 'pp II', sitio: 'Centro del Sol', T: 15.6e6, rho: 150, ye: .68, comp: 'solar', nota: 'El helio-4 inicial actúa de catalizador: entra uno y salen dos.', pasos: [H34,
    { r: ['be7', 'e-'], p: ['li7', 'nu'], id: 'be7>li7', tipo: 'ec', de: 'be7', X: {}, txt: 'El berilio-7 atrapa un electrón del plasma: un protón pasa a neutrón y casi toda la energía se va con un neutrino.' },
    { r: ['li7', 'p'], p: ['he4', 'he4'], id: 'li7 p>he4 he4', de: 'li7', X: { p: .35 }, txt: 'El litio-7 se parte en dos helios que salen en direcciones opuestas con 8,7 MeV cada uno.' }] },
  { id: 'pp3', n: 'pp III', sitio: 'Centro del Sol', T: 15.6e6, rho: 150, ye: .68, comp: 'solar', nota: 'Muy rara, pero produce los neutrinos solares más energéticos, que se detectaron en Homestake y en Super-Kamiokande.', pasos: [H34,
    { r: ['be7', 'p'], p: ['b8', 'g'], id: 'be7 p>b8', de: 'be7', X: { p: .35 }, txt: 'Con carga 4 frente a carga 1, la barrera es mayor. En el Sol, el berilio-7 casi siempre atrapa antes un electrón.' },
    { r: ['b8'], p: ['he4', 'he4', 'e+', 'nu'], id: 'b8>he4 he4', tipo: 'beta', de: 'b8', X: {}, txt: 'El boro-8 se desintegra a un berilio-8 excitado, que se rompe al instante en dos helios.' }] },
  { id: 'cno', n: 'Ciclo CNO', sitio: 'Centro de una estrella de unas 10 masas solares', T: 32e6, rho: 8, ye: .85, comp: 'solar', nota: 'Otra vía para convertir 4 protones en helio-4. El carbono-12 del principio reaparece al final.', pasos: [
    { r: ['c12', 'p'], p: ['n13', 'g'], id: 'c12 p>n13', de: 'c12', X: { p: .7 }, txt: 'El carbono capta un protón. Con carga 6 la barrera es alta, así que el ciclo necesita más temperatura que la cadena pp.' },
    { r: ['n13'], p: ['c13', 'e+', 'nu'], id: 'n13>c13', tipo: 'beta', de: 'n13', X: {}, txt: 'Desintegración beta: un protón se vuelve neutrón. No hay choque ni barrera; solo hay que esperar.' },
    { r: ['c13', 'p'], p: ['n14', 'g'], id: 'c13 p>n14', de: 'c13', X: { p: .7 }, txt: 'Segunda captura de un protón.' },
    { r: ['n14', 'p'], p: ['o15', 'g'], id: 'n14 p>o15', de: 'n14', X: { p: .7 }, txt: 'Es el paso más lento del ciclo. Todo se atasca aquí, y por eso las estrellas convierten su carbono y su oxígeno en nitrógeno-14.' },
    { r: ['o15'], p: ['n15', 'e+', 'nu'], id: 'o15>n15', tipo: 'beta', de: 'o15', X: {}, txt: 'Segunda desintegración beta.' },
    { r: ['n15', 'p'], p: ['c12', 'he4'], id: 'n15 p>c12 he4', de: 'n15', X: { p: .7 }, txt: 'El núcleo formado se rompe en carbono-12 y helio-4. El carbono queda libre para empezar otra vuelta.' }] },
  { id: 'tresalfa', n: 'Triple alfa', sitio: 'Núcleo de una gigante roja', T: 1.5e8, rho: 1e4, ye: .5, comp: 'helio', nota: 'Tres helios forman carbono. Después, parte de ese carbono se convierte en oxígeno.', pasos: [
    { r: ['he4', 'he4'], p: ['be8'], res: .09184, de: null, X: {}, txt: 'El berilio-8 pesa un poco más que dos helios: se rompe casi en el acto. Solo sobrevive una fracción minúscula, en equilibrio con el helio.' },
    { r: ['be8', 'he4'], p: ['c12', 'g'], id: 'he4 he4 he4>c12', res: .2876, de: 'he4', X: { he4: .98 }, txt: 'Un tercer helio llega a tiempo. Funciona gracias a una resonancia: el carbono-12 tiene un nivel a 7,65 MeV, el estado de Hoyle, casi a la energía justa.' },
    { r: ['c12', 'he4'], p: ['o16', 'g'], id: 'c12 he4>o16', de: 'c12', X: { he4: .5 }, txt: 'Decide cuánto carbono y cuánto oxígeno quedan en el universo. Su tasa sigue siendo una de las más inciertas de la astrofísica.' }] },
  { id: 'carbono', n: 'Carbono', sitio: 'Estrella masiva, quema de carbono', T: 8.5e8, rho: 2e5, ye: .5, comp: 'carbono', nota: 'Dos carbonos tienen dos salidas principales, con probabilidades parecidas.', pasos: [
    { r: ['c12', 'c12'], p: ['ne20', 'he4'], id: 'c12 c12>he4 ne20', de: 'c12', X: { c12: .4 }, txt: 'Dos cargas de 6 se repelen con una barrera de casi 9 MeV. Hacen falta cientos de millones de kelvin.' },
    { r: ['c12', 'c12'], p: ['na23', 'p'], id: 'c12 c12>na23 p', de: 'c12', X: { c12: .4 }, txt: 'La otra salida: sodio-23 y un protón, que enseguida reacciona con otro núcleo.' },
    { r: ['na23', 'p'], p: ['ne20', 'he4'], id: 'na23 p>he4 ne20', de: 'na23', X: { p: 1e-10 }, txt: 'El protón liberado destruye parte del sodio. Al final queda sobre todo neón, además de sodio y magnesio.' }] },
  { id: 'neon', n: 'Neón', sitio: 'Estrella masiva, quema de neón', T: 1.5e9, rho: 4e6, ye: .5, comp: 'neon', nota: 'Los fotones ya son capaces de romper núcleos. El resultado neto: 2 ²⁰Ne pasan a ¹⁶O + ²⁴Mg.', pasos: [
    { r: ['ne20', 'g'], p: ['o16', 'he4'], id: 'ne20>he4 o16', tipo: 'foto', de: 'ne20', X: {}, txt: 'Un fotón gamma arranca un helio al neón. Esta reacción absorbe energía en lugar de darla.' },
    { r: ['ne20', 'he4'], p: ['mg24', 'g'], id: 'he4 ne20>mg24', de: 'ne20', X: { he4: 1e-7 }, txt: 'Otro neón capta el helio liberado y devuelve más energía de la que costó arrancarlo.' }] },
  { id: 'oxigeno', n: 'Oxígeno', sitio: 'Estrella masiva, quema de oxígeno', T: 2e9, rho: 1e7, ye: .5, comp: 'neon', nota: 'Produce silicio, azufre y fósforo.', pasos: [
    { r: ['o16', 'o16'], p: ['si28', 'he4'], id: 'o16 o16>he4 si28', de: 'o16', X: { o16: .7 }, txt: 'Dos oxígenos, con carga 8 cada uno. La barrera supera los 14 MeV.' },
    { r: ['o16', 'o16'], p: ['p31', 'p'], id: 'o16 o16>p p31', de: 'o16', X: { o16: .7 }, txt: 'La salida más frecuente: fósforo-31 y un protón.' }] },
  { id: 'silicio', n: 'Silicio a hierro', sitio: 'Últimos días de una estrella masiva', T: 3.5e9, rho: 5e7, ye: .5, comp: 'neon', nota: 'Los fotones rompen parte del silicio y el resto capta los helios uno a uno hasta el níquel-56. Más allá, fusionar deja de dar energía. En la estrella, casi todos estos pasos están en equilibrio con sus inversos.', pasos: [
    { r: ['si28', 'g'], p: ['mg24', 'he4'], id: 'si28>he4 mg24', tipo: 'foto', de: 'si28', X: {}, txt: 'Dos silicios no llegan a fusionarse: su barrera es demasiado alta. En su lugar, los fotones rompen unos y alimentan a otros.' },
    ...[['si28', 's32', 'he4 si28>s32'], ['s32', 'ar36', 'he4 s32>ar36'], ['ar36', 'ca40', 'ar36 he4>ca40'], ['ca40', 'ti44', 'ca40 he4>ti44'], ['ti44', 'cr48', 'he4 ti44>cr48'], ['cr48', 'fe52', 'cr48 he4>fe52'], ['fe52', 'ni56', 'fe52 he4>ni56']]
      .map(([a, b, id]) => ({ r: [a, 'he4'], p: [b, 'g'], id, de: a, X: { he4: 1e-6 }, txt: b === 'ni56' ? 'Fin del camino: el níquel-56 está casi en la cima de la curva de energía de enlace.' : 'Un helio más: dos protones y dos neutrones.' })),
    { r: ['ni56', 'e-'], p: ['co56', 'nu', 'g'], id: 'ni56>co56', tipo: 'ec', de: 'ni56', X: {}, txt: 'Ya expulsado por la supernova, el níquel-56 decae y la hace brillar durante semanas. La tasa mostrada es la de laboratorio.' },
    { r: ['co56', 'e-'], p: ['fe56', 'nu', 'g'], id: 'co56>fe56', tipo: 'ec', de: 'co56', X: {}, txt: 'El cobalto-56 decae a hierro-56, a veces emitiendo un positrón. Buena parte del hierro que conoces nació así.' }] },
  { id: 'neutrones', n: 'Más allá del hierro', sitio: 'Gigante roja, proceso s (100 millones de neutrones por cm³)', T: 9e7, rho: 1e3, ye: .5, comp: 'helio', nn: 1e8, nota: 'Los elementos más pesados que el hierro se forman sobre todo captando neutrones, que no sienten la barrera.', pasos: [
    { r: ['fe58', 'n'], p: ['fe59', 'g'], id: 'fe58 n>fe59', de: 'fe58', X: { n: 1 }, txt: 'El neutrón no tiene carga: no hay barrera de Coulomb. Lo que escasea son los neutrones.' },
    { r: ['fe59'], p: ['co59', 'e-', 'anu'], id: 'fe59>co59', tipo: 'beta', de: 'fe59', X: {}, txt: 'Con neutrones de más, uno se convierte en protón y nace un elemento nuevo: cobalto. Repitiendo estos dos pasos se llega hasta el plomo.' }] },
];
