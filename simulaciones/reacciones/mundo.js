/* Piezas 3D compartidas: visor (cámara, luces, resplandor, etiquetas), relieve de la barrera y onda. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };

// En pantallas tactiles se dibujan menos pixeles, y aun menos si el aparato no llega a unos 30 cuadros por segundo
const TACTIL = matchMedia('(pointer:coarse)').matches;
const nitidez = { max: TACTIL ? 1.5 : 2, n: 0, s: 0,
  mide(dt, aplica) { if (!TACTIL || dt <= 0 || dt >= 0.1 && !this.n) return; this.s += dt; if (++this.n < 45) return; const m = this.s / this.n; this.n = this.s = 0; if (m > 0.036 && this.max > 0.8) { this.max = Math.max(0.75, this.max * 0.8); aplica(); } } };

export class Visor {
  constructor(lienzo, capa, { fov = 36, pos, mira, brillo = .55, azim = Infinity, ancho = 1.55 }) {
    this.lienzo = lienzo; this.capa = capa; this.ets = new Map(); this.dcha = 0; this.ancho = ancho;
    const r = this.r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.esc = new THREE.Scene(); this.esc.background = new THREE.Color('#0d0b0f');
    const pm = new THREE.PMREMGenerator(r); this.esc.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.esc.environmentIntensity = .38; pm.dispose();
    this.cam = new THREE.PerspectiveCamera(fov, 1, .1, 400); this.cam.position.set(...pos);
    const c = this.con = new OrbitControls(this.cam, lienzo); c.target.set(...mira); c.enableDamping = true; c.dampingFactor = .07; c.enablePan = false; c.enableZoom = false; c.minPolarAngle = .25; c.maxPolarAngle = 1.5; c.minAzimuthAngle = -azim; c.maxAzimuthAngle = azim;
    lienzo.style.touchAction = 'pan-y'; this.ini = { p: this.cam.position.clone(), t: c.target.clone() }; this.zoom = 1; this.acerca = 1;
    lienzo.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.zum(Math.exp(e.deltaY * .004)); }, { passive: false });
    const sol = new THREE.DirectionalLight('#fff1dc', 2.4); sol.position.set(-6, 14, 10); const fr = new THREE.DirectionalLight('#7f9cff', 1.5); fr.position.set(10, 5, -12); this.esc.add(sol, fr);
    { // pellizco para acercar
      const dd = new Map(), sep = () => { const [a, b] = [...dd.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, fin = e => dd.delete(e.pointerId);
      lienzo.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') dd.set(e.pointerId, [e.clientX, e.clientY]); });
      lienzo.addEventListener('pointermove', e => { if (!dd.has(e.pointerId)) return; const a = dd.size === 2 && sep(); dd.set(e.pointerId, [e.clientX, e.clientY]); if (a) this.zum(a / Math.max(sep(), 1)); });
      for (const t of ['pointerup', 'pointercancel']) lienzo.addEventListener(t, fin);
    }
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.comp.addPass(new RenderPass(this.esc, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), brillo, .55, .82); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
  }
  zum(f) { this.zoom = Math.max(.35, Math.min(2.2, this.zoom * f)); }
  centra() { this.cam.position.copy(this.ini.p); this.con.target.copy(this.ini.t); this.zoom = 1; this.escAnt = 1; }
  medida() {
    const w = this.lienzo.clientWidth, h = this.lienzo.clientHeight; if (!w || (w === this.w && h === this.h && this.dAnt === this.dcha)) return; this.w = w; this.h = h; this.dAnt = this.dcha;
    const d = Math.min(devicePixelRatio || 1, nitidez.max); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.comp.setPixelRatio(d); this.comp.setSize(w, h);
    this.cam.aspect = w / h; this.cam.setViewOffset(w, h, this.dcha / 2, 0, w, h); this.cam.updateProjectionMatrix();
    this.base = Math.max(1, this.ancho / ((w - this.dcha) / h)); // en pantallas estrechas la cámara se aleja
  }
  et(id, s, p, color = '#f3eeea', cl = '') { this.nuevas.set(id, { s, p, color, cl }); }
  empieza() { this.nuevas = new Map(); this.medida(); }
  pinta() {
    const e = this.zoom * this.acerca * (this.base || 1); this.con.update();
    const o = this.cam.position.clone().sub(this.con.target).multiplyScalar(e / (this.escAnt || 1)); this.escAnt = e; this.cam.position.copy(this.con.target).add(o); this.cam.lookAt(this.con.target); this.cam.updateMatrixWorld();
    this.comp.render(); { const t = performance.now(), dt = (t - (this.tAnt || t)) / 1000; this.tAnt = t; if (dt < .5) nitidez.mide(dt, () => { this.w = 0; }); }
    for (const [id, el] of this.ets) if (!this.nuevas.has(id)) { el.remove(); this.ets.delete(id); }
    const v = new THREE.Vector3();
    for (const [id, n] of this.nuevas) {
      let el = this.ets.get(id); if (!el) { el = document.createElement('span'); this.capa.append(el); this.ets.set(id, el); }
      if (el._s !== n.s) { el.textContent = el._s = n.s; el._w = 0; } if (el._c !== n.cl) el.className = el._c = n.cl; el.style.color = n.color;
      v.copy(n.p).project(this.cam); if (!el._w) el._w = el.offsetWidth; const m = el._w / 2 + 6, x = (v.x + 1) / 2 * this.w, y = (1 - v.y) / 2 * this.h;
      el.style.display = v.z > 1 || y < 0 || y > this.h ? 'none' : ''; el.style.transform = `translate(${Math.max(m, Math.min(this.w - this.dcha - m, x)).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
}

export function halo() { // textura de resplandor suave
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.2, .55], [.5, .16], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

export function gas(n, caja, tex) { // plasma de fondo: puntos con movimiento térmico
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3), v = [], az = () => Math.random() - .5, col = [new THREE.Color('#ff8a5c'), new THREE.Color('#ffd9a0'), new THREE.Color('#7f9cff')];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) p[3 * i + k] = az() * caja[k]; p[3 * i + 1] += caja[1] * .22; v.push([az(), az(), az()]); col[i % 5 ? i % 2 : 2].clone().multiplyScalar(.25 + Math.random() * .75).toArray(c, 3 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const o = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size: .34, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 })); o.frustumCulled = false;
  o.anda = dt => { for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const m = caja[k] / 2, c0 = k === 1 ? caja[1] * .22 : 0; let q = p[3 * i + k] + v[i][k] * dt; if (q > c0 + m) q -= 2 * m; if (q < c0 - m) q += 2 * m; p[3 * i + k] = q; } g.attributes.position.needsUpdate = true; };
  return o;
}

export const RMAX = 15, ALTO = 5, NR = 1024;
const polar = (n, m, a0, a1) => { // malla polar; x guarda el radio normalizado y el ángulo
  const p = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) p.push(i / n, a0 + (a1 - a0) * j / m, 0);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
};
export class Paisaje { // barrera de Coulomb en relieve (V en altura, escala logarítmica) y onda calculada encima
  constructor(esc) {
    this.g = new THREE.Group(); esc.add(this.g); this.dat = new Float32Array(NR * 4);
    this.tex = new THREE.DataTexture(this.dat, NR, 1, THREE.RGBAFormat, THREE.FloatType); this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter;
    const u = this.u = { d: { value: this.tex }, hE: { value: 1 }, t: { value: 0 }, luz: { value: 0 }, rc: { value: 5 }, r0: { value: 2 } };
    const lee = `uniform sampler2D d; vec4 lee(float q){float x=clamp(q,0.,1.)*${NR - 1}.;int i=int(x);return mix(texelFetch(d,ivec2(i,0),0),texelFetch(d,ivec2(min(i+1,${NR - 1}),0),0),fract(x));}`;
    const vR = `${lee} varying vec3 w;varying float q;void main(){q=position.x;float r=q*${RMAX}.;w=vec3(cos(position.y)*r,lee(q).w,-sin(position.y)*r);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
    this.rel = new THREE.Mesh(polar(720, 120, 0, Math.PI), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: vR, fragmentShader: `
      uniform float hE,luz,r0;varying vec3 w;varying float q;
      void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,cameraPosition-w)<0.)n=-n;
      float r=length(w.xz),f=smoothstep(-.04,.04,w.y-hE),k=clamp(w.y/${ALTO}.,0.,1.);
      vec3 c=mix(vec3(.020,.028,.060),mix(vec3(.17,.028,.012),vec3(.95,.25,.07),pow(k,1.7)),f);
      float di=max(dot(n,normalize(vec3(-.4,.75,.5))),0.),es=pow(max(dot(reflect(-normalize(cameraPosition-w),n),normalize(vec3(-.4,.6,.7))),0.),24.);
      c=c*(.35+1.1*di)+es*.10*vec3(1.,.8,.6);
      float a=w.y*4.,l=1.-smoothstep(0.,1.4,abs(fract(a-.5)-.5)/max(fwidth(a),1e-4));c+=l*mix(vec3(.03,.045,.10),vec3(.34,.10,.03),f);
      float e=1.-smoothstep(0.,1.6,abs(w.y-hE)/max(fwidth(w.y),1e-4));c+=e*vec3(1.1,.95,.7)*step(r0,r);
      c+=luz*vec3(1.,.72,.34)*1.6/(1.+.35*r*r);
      float s=1.-smoothstep(.72,1.,q);gl_FragColor=vec4(c,s);}`, transparent: true }));
    this.on = new THREE.Mesh(polar(900, 128, 0, Math.PI * 2), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: `${lee}
      uniform float hE,t;varying float a,q;varying vec3 w;void main(){q=position.x;vec4 s=lee(q);float r=q*${RMAX}.;a=s.x*cos(t)+s.y*sin(t);w=vec3(cos(position.y)*r,hE+.34*a,-sin(position.y)*r);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `
      varying float a,q;varying vec3 w;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));vec3 v=normalize(cameraPosition-w);float f=pow(1.-abs(dot(n,v)),2.);float m=abs(a);
      vec3 c=mix(vec3(.16,.10,.42),vec3(.62,.52,1.25),clamp(.5+.28*a,0.,1.));float al=(.04+.22*smoothstep(0.,1.4,m)+.25*f*smoothstep(0.,.3,m))*(1.-smoothstep(.75,1.,q));gl_FragColor=vec4(c,al);}` }));
    this.rel.frustumCulled = this.on.frustumCulled = false; this.on.renderOrder = 3;
    const lin = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });
    this.per = new THREE.Mesh(new THREE.BufferGeometry(), lin(new THREE.Color('#ff7a45').multiplyScalar(1.5))); this.cara = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ff6a35', transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false }));
    this.g.add(this.rel, this.on, this.cara, this.per);
    const su = this.su = new THREE.Mesh(new THREE.CircleGeometry(26, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float luz;varying vec3 w;void main(){float r=length(w.xz),a=r/2.5,l=1.-smoothstep(0.,1.3,abs(fract(a-.5)-.5)/fwidth(a));float t=atan(w.z,w.x)*12./3.14159,m=(1.-smoothstep(0.,1.3,abs(fract(t-.5)-.5)/fwidth(t)))*smoothstep(1.,4.,r);float s=1.-smoothstep(8.,25.,r);gl_FragColor=vec4(vec3(.30,.30,.42)*max(l,m)+luz*vec3(1.,.7,.3)*2./(1.+.4*r*r),s*(.35*max(l,m)+min(.7,luz*1.4/(1.+.25*r*r))));}' })); su.position.y = -.02; esc.add(su);
  }
  pon(par, tun, E, rc0) { // rc0: radio de contacto en el dibujo
    this.g.visible = !!par; if (!par) return; this.rel.visible = this.per.visible = this.cara.visible = !!par.zz;
    const L = Math.log(tun.fin / par.R), lo = Math.min(E, par.alto || E) * .25, hi = Math.max(par.alto, E * 1.3); this.rc0 = rc0; this.L = L; this.par = par;
    this.h = v => par.zz ? ALTO * Math.max(0, Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo)) : .8; const hE = this.hE = this.h(E);
    let k = 0; for (let i = 0; i < NR; i++) {
      const w = i / (NR - 1) * RMAX, r = w < rc0 ? par.R : par.R * Math.exp((w - rc0) / (RMAX - rc0) * L); while (k < tun.r.length - 2 && tun.r[k + 1] < r) k++;
      const f = Math.max(0, Math.min(1, (r - tun.r[k]) / (tun.r[k + 1] - tun.r[k]))); const z = w < rc0 ? w / rc0 : 1;
      this.dat[4 * i] = z * (tun.re[k] + f * (tun.re[k + 1] - tun.re[k])); this.dat[4 * i + 1] = z * (tun.im[k] + f * (tun.im[k + 1] - tun.im[k]));
      this.dat[4 * i + 3] = w < rc0 || !par.zz ? 0 : this.h(par.alto * par.R / r);
    }
    this.tex.needsUpdate = true; this.u.hE.value = hE; this.u.r0.value = rc0; this.rt = this.rho(Math.max(tun.rc, par.R));
    if (par.zz) {
      const pts = [], caras = []; for (const s of [-1, 1]) { const q = [new THREE.Vector3(s * rc0, 0, 0)]; for (let i = 0; i <= 120; i++) { const w = rc0 + (RMAX * .86 - rc0) * i / 120, r = par.R * Math.exp((w - rc0) / (RMAX - rc0) * L); q.push(new THREE.Vector3(s * w, this.h(par.alto * par.R / r), 0)); } pts.push(q); const sh = new THREE.Shape(q.map(v => new THREE.Vector2(v.x, v.y)).concat(new THREE.Vector2(s * RMAX * .86, 0))); caras.push(new THREE.ShapeGeometry(sh)); }
      const un = l => { const p = [], ix = []; let b = 0; for (const g of l) { p.push(...g.attributes.position.array); for (const i of g.index.array) ix.push(i + b); b += g.attributes.position.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
      this.per.geometry.dispose(); this.per.geometry = un(pts.map(q => { const c = new THREE.CurvePath(); for (let i = 1; i < q.length; i++) if (q[i].distanceTo(q[i - 1]) > 1e-5) c.add(new THREE.LineCurve3(q[i - 1], q[i])); return new THREE.TubeGeometry(c, 260, .035, 6); })); this.cara.geometry.dispose(); this.cara.geometry = un(caras);
    }
  }
  rho(r) { return r <= this.par.R ? this.rc0 * r / this.par.R : this.rc0 + (RMAX - this.rc0) * Math.log(r / this.par.R) / this.L; }
}
