/* Escena 3D de una reacción: nucleones, partículas ligeras, destello, barrera y onda. */
import { THREE, Visor, Paisaje, gas, halo, RMAX } from './mundo.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), min1 = u => Math.max(0, Math.min(1, u)), suave = u => u * u * (3 - 2 * u), C = c => new THREE.Color(c);
const CP = C('#ff5a2c'), CN = C('#7f9bd0'), CF = C('#fff3d0').multiplyScalar(2.2), CT = C('#8f7cff');

const formas = {};
export function forma(A) { // empaqueta A esferas de radio 1
  if (formas[A]) return formas[A]; let s = A * 7919 + 1; const az = () => (s = s * 16807 % 2147483647) / 2147483647 - .5, q = Array.from({ length: A }, () => V3(az() * 4, az() * 4, az() * 4)), d = V3();
  const aparta = m0 => { for (let i = 0; i < A; i++) for (let j = 0; j < i; j++) { d.subVectors(q[i], q[j]); const l = d.length() || .01; if (l < m0) { d.multiplyScalar((m0 - l) / 2 / l); q[i].add(d); q[j].sub(d); } } };
  for (let it = 0; it < 260; it++) { for (const a of q) a.multiplyScalar(.965); aparta(1.72); } for (let it = 0; it < 60; it++) aparta(1.72);
  const m = V3(); q.forEach(a => m.addScaledVector(a, 1 / A)); q.forEach(a => a.sub(m)); q.sort((a, b) => a.y - b.y || a.x - b.x);
  return formas[A] = { q, R: Math.max(...q.map(a => a.length())) + 1 };
}
export const tipos = (Z, A) => Array.from({ length: A }, (_, i) => Math.floor((i + 1) * Z / A) > Math.floor(i * Z / A) ? 'p' : 'n');

export class Choque {
  constructor(lienzo, capa) {
    const v = this.v = new Visor(lienzo, capa, { pos: [6.5, 8.2, 21], mira: [3.6, 1.9, 0], azim: 1.15 }), tex = halo(); v.esc.fog = new THREE.FogExp2('#0d0b0f', .012);
    this.pai = new Paisaje(v.esc); this.gas = gas(420, [46, 20, 34], tex); v.esc.add(this.gas);
    this.mb = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshPhysicalMaterial({ roughness: .3, metalness: .05, clearcoat: 1, clearcoatRoughness: .16, sheen: .3 }), 80); this.mb.frustumCulled = false; this.mb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); v.esc.add(this.mb);
    this.luz = new THREE.PointLight('#ffd08a', 0, 0, 1.4); v.esc.add(this.luz);
    const sp = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; v.esc.add(s); return s; };
    this.fl = sp('#ffe2ac'); this.onda = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec3 n,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);p=m.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float a;varying vec3 n,p;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(-p))),3.5);gl_FragColor=vec4(vec3(1.,.75,.4)*f*a,1.);}' })); this.onda.visible = false; v.esc.add(this.onda);
    // paquetes de onda de los fotones, trazas de neutrinos, electrones y positrones
    const pts = []; for (let i = 0; i <= 160; i++) { const x = i / 160 * 3.6 - 1.8; pts.push(V3(x, Math.sin(x * 7.5) * .42 * Math.exp(-x * x * 1.3), 0)); }
    const gf = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, .05, 8), mf = new THREE.MeshBasicMaterial({ color: C('#ffcf4d').multiplyScalar(2.4) });
    this.fot = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(gf, mf); m.visible = false; v.esc.add(m); return m; });
    this.nu = new THREE.Mesh(new THREE.CylinderGeometry(.045, .004, 5, 8).rotateZ(-Math.PI / 2).translate(-2.5, 0, 0), new THREE.MeshBasicMaterial({ color: C('#a99bff').multiplyScalar(1.8), transparent: true, opacity: .85 })); this.nu.visible = false; v.esc.add(this.nu);
    this.el = new THREE.Mesh(new THREE.SphereGeometry(.24, 24, 18), new THREE.MeshStandardMaterial({ roughness: .3 })); this.el.visible = false; v.esc.add(this.el); this.elH = sp('#ffffff');
    this.m4 = new THREE.Matrix4(); this.q4 = new THREE.Quaternion(); this.ej = V3(.35, 1, .2).normalize(); this.giro = 0;
  }
  arranca(A, d) { // d: { par, tun, E, N, nom }
    this.d = d; const At = A.re.reduce((s, n) => s + d.N[n].A, 0), rn = this.rn = Math.max(.42, Math.min(.86, .86 - .125 * Math.log(At / 2)));
    A.nn = A.re.flatMap((n, g) => { const t = tipos(d.N[n].Z, d.N[n].A); return forma(d.N[n].A).q.map((q, i) => ({ t: t[i], g, q, x: null, col: (t[i] === 'p' ? CP : CN).clone(), f: 0 })); });
    this.R = A.re.map(n => forma(d.N[n].A).R * rn); this.pai.pon(d.par, d.tun, d.E, d.par ? (this.R[0] + this.R[1]) * .95 : 1);
    this.y = d.par ? this.pai.hE + .3 + .5 * Math.max(...this.R) : 2.4; this.O = V3(0, this.y, 0); A.sale = null;
    const s = (d.par ? .6 * (this.pai.hE - 1.2) + .3 * Math.max(0, this.R[0] - 1) : 0) - (this.sube || 0); this.sube = (this.sube || 0) + s; const v = this.v; for (const q of [v.cam.position, v.con.target, v.ini.p, v.ini.t]) q.y += s;
  }
  separa(A) { // reparte los nucleones entre los productos y elige direcciones que conservan el momento
    const { N } = this.d, ms = A.p.p.filter(n => n in N), Zt = ms.reduce((s, n) => s + N[n].Z, 0); let so = A.nn.filter(q => q.t === 'p').length - Zt;
    for (const q of A.nn) { if (so > 0 && q.t === 'p') { q.t = 'n'; q.f = 1; so--; } else if (so < 0 && q.t === 'n') { q.t = 'p'; q.f = 1; so++; } }
    const li = { p: A.nn.filter(q => q.t === 'p'), n: A.nn.filter(q => q.t === 'n') };
    ms.forEach((n, g) => { const t = tipos(N[n].Z, N[n].A); forma(N[n].A).q.forEach((o, i) => { const q = li[t[i]].pop(); q.g = g; q.q = o; }); });
    const v = ms.map((n, i) => Math.sqrt((A.en[i] || 0) / N[n].A)), vm = Math.max(...v, 1e-9), e = 6.6, D = (x, y, z) => V3(x, y, z).normalize();
    const uno = A.p.p.length > ms.length; let dir;
    if (ms.length === 3) dir = [D(-1, .12, 0), D(.5, .5, .72), D(.5, -.22, -.8)]; else if (ms.length === 2) dir = [D(-.8, -.26, -.45), D(.8, .26, .45)]; else dir = [D(-.8, -.1, -.4)];
    A.sale = { pr: ms.map((n, i) => ({ n, dir: dir[i], d: ms.length === 1 ? .5 : uno ? 2.6 : A.p.tipo === 'foto' ? [.9, 4][i] : e * v[i] / vm })), li: A.p.p.filter(n => !(n in N)).map(n => ({ n, dir: n === 'g' ? (A.p.p.length > 2 ? D(.3, .8, .4) : D(.8, .32, .4)) : n[0] === 'e' ? D(.75, .42, .5) : D(.8, .16, -.7) })) };
    if (ms.length > 1) for (const s of A.sale.pr) if (s.dir.y < 0) s.d = Math.min(s.d, Math.max(1.2, (this.y - .4) / -s.dir.y));
  }
  pinta(A, dt, S, tx) {
    const { par, tun, N, nom, energia, T } = this.d, v = this.v, f = A.fase, u = min1(A.t / A.dur[f]), j = f === 'junto', O = this.O, p = A.p, Qn = tx.Q; v.empieza(); this.giro += dt * .55; this.pai.u.t.value += dt * 5;
    this.gas.anda(dt * (.35 + .5 * Math.log10(T / 1e6)));
    // centros de cada grupo
    const ce = [O.clone()]; let xb = null;
    if (f === 'sale') { ce.length = 0; const e = 1 - (1 - u) ** 1.7; for (const s of A.sale.pr) ce.push(O.clone().addScaledVector(s.dir, s.d * e)); }
    else if (A.re.length === 2) { const x1 = RMAX * .93, xt = Math.max(this.pai.rt, this.pai.rc0), xc = this.pai.rc0; xb = f === 'viene' ? x1 + (xt - x1) * (1 - (1 - u) ** 1.8) : f === 'vuelve' ? xt + (x1 - xt) * u ** 1.8 : f === 'tunel' ? xt + (xc - xt) * suave(u) : xc * (1 - Math.min(1, u * 3)); ce.push(V3(xb, this.y, 0)); }
    const tunel = f === 'tunel' && par && par.zz && tun.rc > par.R, fo = j ? forma(A.nn.length).q : null, k = 1 - Math.exp(-dt * (j ? 9 : 18)), P = V3(), c = C('#000'); this.q4.setFromAxisAngle(this.ej, this.giro);
    A.nn.forEach((q, i) => {
      P.copy(j ? fo[i] : q.q).applyQuaternion(this.q4).multiplyScalar(this.rn * (j ? 1 + .09 * Math.sin(A.t * 27 + i * 1.7) * (1 - u) : 1)).add(j ? O : ce[q.g]);
      if (!q.x) q.x = P.clone(); else if (f === 'viene' || f === 'vuelve' || tunel) q.x.copy(P); else q.x.lerp(P, k);
      q.f = Math.max(0, q.f - dt * .6); q.col.lerp(q.t === 'p' ? CP : CN, 1 - Math.exp(-dt * 3)); c.copy(q.col); if (q.f) c.lerp(CF, q.f * .8); if (tunel && q.g === 1) c.lerp(CT, .55 + .25 * Math.sin(A.t * 14 + i)); if (j) c.lerp(CF, .3 * suave(u));
      const r = this.rn * (1 + q.f * .25); this.m4.makeScale(r, r, r).setPosition(q.x); this.mb.setMatrixAt(i, this.m4); this.mb.setColorAt(i, c);
    });
    this.mb.count = A.nn.length; this.mb.instanceMatrix.needsUpdate = true; if (this.mb.instanceColor) this.mb.instanceColor.needsUpdate = true;
    // destello
    const pot = Qn > 0 ? Math.min(1.6, .45 + .3 * Math.log2(1 + Qn)) : .12, br = j ? u * u * .6 : f === 'sale' ? Math.exp(-u * 8) : 0; this.luz.position.copy(O).add(V3(0, .3, 1.5)); this.luz.intensity = 60 * br * pot; this.pai.u.luz.value = br * pot * .8;
    this.fl.visible = br > .01; this.fl.position.copy(O); this.fl.scale.setScalar((5 + 9 * br) * (.5 + pot * .6)); this.fl.material.opacity = Math.min(1, br * 1.1) * pot * .75;
    this.onda.visible = f === 'sale' && u < .3 && Qn > 0; if (this.onda.visible) { this.onda.position.copy(O); this.onda.scale.setScalar(1 + 8 * (1 - (1 - u / .3) ** 2)); this.onda.material.uniforms.a.value = .55 * pot * (1 - u / .3) ** 2; }
    // partículas ligeras
    this.fot.forEach(m => m.visible = false); this.nu.visible = this.el.visible = this.elH.visible = false; const eje = V3(1, 0, 0), apunta = (m, P, d) => { m.visible = true; m.position.copy(P); m.quaternion.setFromUnitVectors(eje, d); };
    const elec = (P, t) => { const col = t === 'e+' ? '#ff5fa8' : '#3fb8ff'; this.el.visible = this.elH.visible = true; this.el.position.copy(P); this.elH.position.copy(P); this.elH.scale.setScalar(1.9); this.el.material.color.set(col); this.el.material.emissive.set(col).multiplyScalar(.7); this.elH.material.color.set(col); };
    if (p.tipo === 'ec' && f === 'viene') { const P = V3(13 * (1 - u), this.y, 3 * (1 - u)); elec(P, 'e-'); v.et('e', 'electrón', P.clone().add(V3(0, .75, 0)), '#58c4ff'); }
    if (p.tipo === 'foto' && f === 'viene') { const P = V3(14 * (1 - u), this.y, 4 * (1 - u)); apunta(this.fot[0], P, V3(-14, 0, -4).normalize()); v.et('e', 'fotón γ de más de ' + energia(-Qn), P.clone().add(V3(0, .95, 0)), '#ffd95c'); }
    if (f === 'sale') for (const l of A.sale.li) {
      if (l.n === 'g') { const P = O.clone().addScaledVector(l.dir, 1.5 + 21 * u); apunta(this.fot[0], P, l.dir); if (u < .75) v.et('g', 'fotón γ' + (A.en.g ? '  ' + energia(A.en.g) : ''), O.clone().addScaledVector(l.dir, 1.5 + 9 * u).add(V3(0, 1, 0)), '#ffd95c'); }
      else if (l.n[0] === 'e') {
        const P = O.clone().addScaledVector(l.dir, 6 * Math.min(1, u * 2.1)), w = (u - .58) / .42;
        if (l.n === 'e+' && w > 0) { const e = V3(.55, .75, -.35).normalize(); for (const s of [0, 1]) apunta(this.fot[s + 1], P.clone().addScaledVector(e, (s ? -1 : 1) * (1.2 + 15 * w)), s ? e.clone().negate() : e); this.elH.visible = true; this.elH.position.copy(P); this.elH.material.color.set('#ffe7b0'); this.elH.scale.setScalar(7 * Math.exp(-w * 7)); v.et('e', 'se aniquila: 2 fotones de 511 keV', P.clone().add(V3(0, .3, 0)), '#ffd95c'); }
        else { elec(P, l.n); v.et('e', (l.n === 'e+' ? 'positrón' : 'electrón') + (A.en.e ? '  ' + energia(A.en.e) : ''), P.clone().add(V3(0, .75, 0)), l.n === 'e+' ? '#ff7dba' : '#58c4ff'); }
      } else { apunta(this.nu, O.clone().addScaledVector(l.dir, 2 + 24 * u), l.dir); if (u < .8) v.et('n', (l.n === 'anu' ? 'antineutrino' : 'neutrino') + (A.en.nu ? '  ' + energia(A.en.nu) : ''), O.clone().addScaledVector(l.dir, 2 + 8 * u).add(V3(0, -.6, 0)), '#a99bff'); }
    }
    // etiquetas
    if (f === 'sale') ce.forEach((c, i) => { const s = A.sale.pr[i], e = A.en[i], ab = s.dir.y < 0; v.et('c' + i, nom(s.n) + (e > .0005 ? '  ' + energia(e) : ''), c.clone().add(V3(0, (ab ? -1 : 1) * (forma(N[s.n].A).R * this.rn + .5), 0)), '#f3eeea', 'gr'); });
    else if (!j) A.re.forEach((n, i) => v.et('c' + i, nom(n), ce[i].clone().add(V3(0, this.R[i] + .55, 0)), '#f3eeea', 'gr'));
    else v.et('c0', tx.junto, O.clone().add(V3(0, forma(A.nn.length).R * this.rn + .7, 0)), '#f3eeea', 'gr');
    if (par && par.zz) {
      const pa = this.pai; if (f !== 'sale' && !j) v.et('cima', 'Cima de la barrera: ' + energia(par.alto), V3(-pa.rc0 - 1.2, pa.h(par.alto) + .45, 0), '#ff9a78', 'pe');
      v.et('E', 'Energía del choque: ' + energia(S.E), V3(RMAX * .8, pa.hE - .75, 1.5), '#fff0cf', 'pe');
      if (tun.rc > par.R && pa.rt - pa.rc0 > 2.4) v.et('zp', 'zona prohibida: ' + tx.num(tun.rc - par.R, 2) + ' fm', V3((pa.rc0 + pa.rt) / 2, pa.hE * .45, .1), '#ffb59a', 'pe');
    } else if (par) v.et('zp', 'Sin barrera: el neutrón no tiene carga', V3(7, .2, 2), '#a9bbdb', 'pe');
    const ob = f === 'junto' ? .72 : f === 'sale' ? .72 + .28 * suave(min1(u * 1.4)) : f === 'tunel' ? 1 - .28 * suave(u) : 1; v.acerca += (ob - v.acerca) * (1 - Math.exp(-dt * 4));
    v.pinta();
  }
}
