/* Carta de núcleos en 3D: columnas (abundancia) y arcos con partículas (reacciones por segundo). */
import { THREE, Visor, RoundedBoxGeometry } from './mundo.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), SEG = 18, MAXA = 110, MAXP = 900;
export class Mapa {
  constructor(lienzo, capa, nucs, color, nom) { // nucs: [{ n, Z, N, estable }]
    this.nucs = nucs; this.nom = nom; const v = this.v = new Visor(lienzo, capa, { fov: 19, ancho: 2.1, pos: [21.5, 22.5, 22.9], mira: [.2, .9, .2], brillo: .4 });
    this.po = nucs.map(q => V3((q.N - 7) * 1.12, 0, (7 - q.Z) * 1.12)); this.al = nucs.map(() => .1); this.ob = nucs.map(() => .1);
    const g = new RoundedBoxGeometry(1, 1, 1, 4, .09).translate(0, .5, 0); this.co = nucs.map((q, i) => { const c = new THREE.Color(color(q.n)), m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: c, roughness: .32, clearcoat: .8, clearcoatRoughness: .25, emissive: c, emissiveIntensity: 0 })); m.position.copy(this.po[i]); m.userData.i = i; v.esc.add(m); return m; });
    const re = new THREE.GridHelper(17.92, 16, '#3a353b', '#29252b'); re.position.set(-.0, -.01, 0); v.esc.add(re);
    this.ar = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .62, depthWrite: false }), MAXA * SEG); this.pu = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6b0').multiplyScalar(2) }), MAXP); this.ar.frustumCulled = this.pu.frustumCulled = false; v.esc.add(this.ar, this.pu);
    this.mar = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.12, 1, 1.12).translate(0, .5, 0)), new THREE.LineBasicMaterial({ color: '#ffffff' })); v.esc.add(this.mar); this.arcos = []; this.t = 0; this.X = [];
  }
  pon(X, arcos, sel) { this.X = X; this.arcos = arcos; this.sel = sel; this.ob = X.map(x => .08 + 4.6 * Math.max(0, (Math.log10(x + 1e-99) + 10) / 10) ** 1.8); }
  toca(ev) { const b = this.v.lienzo.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((ev.clientX - b.left) / b.width * 2 - 1, 1 - (ev.clientY - b.top) / b.height * 2), this.v.cam); const h = r.intersectObjects(this.co)[0]; return h ? this.nucs[h.object.userData.i].n : null; }
  pinta(dt, mueve = true) {
    const v = this.v; v.empieza(); if (mueve) this.t += dt; const k = 1 - Math.exp(-dt * 7), ej = V3(0, 0, 1), q = new THREE.Quaternion(), m = new THREE.Matrix4(), c = new THREE.Color(); let na = 0, np = 0;
    this.co.forEach((o, i) => { this.al[i] += (this.ob[i] - this.al[i]) * k; o.scale.set(1, this.al[i], 1); const p = Math.max(0, Math.min(1, (this.al[i] - .08) / 4.6)); o.material.emissiveIntensity = .05 + .3 * p; o.material.transparent = p < .02; o.material.opacity = p < .02 ? .42 : 1; });
    for (const { a, b, q: g } of this.arcos) {
      if (na >= MAXA * SEG) break; const A = this.po[a].clone().setY(this.al[a] + .05), B = this.po[b].clone().setY(this.al[b] + .05), M = A.clone().lerp(B, .5); M.y = Math.max(A.y, B.y) + .7 + .28 * Math.hypot(A.x - B.x, A.z - B.z); const cu = new THREE.QuadraticBezierCurve3(A, M, B), w = .012 + .06 * g * g; let P = cu.getPoint(0);
      for (let i = 1; i <= SEG; i++) { const Q = cu.getPoint(i / SEG), d = Q.clone().sub(P), L = d.length() || 1e-4; q.setFromUnitVectors(ej, d.divideScalar(L)); m.compose(P.clone().lerp(Q, .5), q, V3(w, w, L * 1.02)); this.ar.setMatrixAt(na, m); this.ar.setColorAt(na++, c.setRGB(.5, .32, .14).multiplyScalar(.35 + 1.1 * g)); P = Q; }
      const n = Math.ceil(1 + 7 * g * g); for (let i = 0; i < n && np < MAXP; i++) { const s = .03 + .075 * g; m.makeScale(s, s, s).setPosition(cu.getPoint((this.t * (.12 + .4 * g) + i / n) % 1)); this.pu.setMatrixAt(np++, m); }
    }
    this.ar.count = na; this.pu.count = np; this.ar.instanceMatrix.needsUpdate = this.pu.instanceMatrix.needsUpdate = true; if (this.ar.instanceColor) this.ar.instanceColor.needsUpdate = true;
    const s = this.nucs.findIndex(n => n.n === this.sel); this.mar.position.copy(this.po[s]); this.mar.scale.y = this.al[s] + .06;
    const cajas = this.nucs.map((n, i) => new THREE.Box3(V3(-.46, 0, -.46), V3(.46, this.al[i] - .02, .46)).translate(this.po[i])), ra = new THREE.Ray(), ho = V3();
    const tapada = (P, i) => { ra.origin.copy(v.cam.position); ra.direction.subVectors(P, ra.origin); const L = ra.direction.length(); ra.direction.divideScalar(L); return cajas.some((b, j) => j !== i && ra.intersectBox(b, ho) && ho.distanceTo(ra.origin) < L - .05); };
    this.nucs.forEach((n, i) => { if (v.w < 500 && n.n !== this.sel && !(this.X[i] > 1e-4)) return; if (n.n !== this.sel && tapada(this.po[i].clone().setY(this.al[i] + .12), i)) return; v.et(n.n, this.nom(n.n), this.po[i].clone().add(V3(0, this.al[i] + .12, 0)), n.n === this.sel || this.X[i] > 1e-4 ? '#ffffff' : '#c9c0be', n.n === this.sel ? 'gr' : ''); });
    v.et('N', 'más neutrones ↗', V3(1, 0, 8), '#b9b0ae', 'pe'); v.et('Z', '↖ más protones', V3(-7.6, 0, -4), '#b9b0ae', 'pe'); v.pinta();
  }
}
