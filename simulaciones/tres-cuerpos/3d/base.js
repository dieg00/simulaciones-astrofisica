/* Camara, luz, estrellas de fondo, astros, estelas y flechas. Aqui no se calcula fisica. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { THREE };
export const esTactil = matchMedia('(pointer:coarse)').matches;
/* De ejes de la simulacion (el plano de las orbitas es xy) a los de la escena (el suelo es xz) */
export const aEscena = (x, y, z, o = new THREE.Vector3()) => o.set(x, z, -y);

const RUIDO = /* glsl */`
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ruido(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s/.94;}`;
const TIPOS = { estrella: 0, roca: 1, tierra: 2, gas: 3 };
const ASTRO_V = 'varying vec3 vP,vN,vW;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const ASTRO_F = /* glsl */`varying vec3 vP,vN,vW;uniform vec3 uC,uSol;uniform float uTipo,uT;${RUIDO}
void main(){ vec3 p=normalize(vP),n=normalize(vN),v=normalize(cameraPosition-vW),c=uC; float m=max(dot(n,v),0.);
  if(uTipo<.5){ float f=fbm(p*4.+vec3(fbm(p*3.+uT*.05))*2.); gl_FragColor=vec4(mix(uC,vec3(1.,.97,.92),.35+.4*m)*(.75+.8*f)*(.6+.8*m),1.); return; }
  if(uTipo<1.5) c=uC*(.55+.7*fbm(p*3.))*(.8+.4*fbm(p*11.));
  else if(uTipo<2.5){ float g=fbm(p*2.2+1.7); c=mix(vec3(.04,.16,.4),mix(vec3(.2,.38,.14),vec3(.6,.5,.3),smoothstep(.5,.72,fbm(p*4.))),smoothstep(.52,.56,g)); c=mix(c,vec3(.9),max(smoothstep(.86,.93,abs(p.y)),smoothstep(.55,.75,fbm(p*vec3(3.,6.,3.)+9.))*.75)); }
  else { float w=fbm(p*vec3(3.,9.,3.)); c=uC*mix(.62,1.2,sin(p.y*19.+w*2.6)*.5+.5); }
  float d=dot(n,uSol); gl_FragColor=vec4(c*(smoothstep(-.1,1.,d)*1.5+.14)+pow(1.-m,3.)*uC*.35*smoothstep(-.3,.6,d),1.); }`;
let HALO; const halo = () => HALO ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [r, a] of [[0, 1], [0.1, 0.5], [0.3, 0.13], [0.6, 0.03], [1, 0]]) g.addColorStop(r, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
const esfera = new THREE.SphereGeometry(1, 48, 32);
/* Un astro: esfera y, si es una estrella, su resplandor. radio en unidades de la escena */
export function astro(tipo, color, radio) {
  const g = new THREE.Group(), m = new THREE.Mesh(esfera, new THREE.ShaderMaterial({ vertexShader: ASTRO_V, fragmentShader: ASTRO_F, uniforms: { uC: { value: new THREE.Color() }, uSol: { value: new THREE.Vector3(0.5, 0.6, 0.6).normalize() }, uTipo: { value: 0 }, uT: { value: 0 } } })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(h, m);
  g.u = m.material.uniforms; g.pinta = (t, c, r) => { g.u.uTipo.value = TIPOS[t]; g.u.uC.value.set(c); h.material.color.set(c); h.visible = t === 'estrella'; g.radio = r; m.scale.setScalar(r); h.scale.setScalar(r * 9); g.color = c; }; g.pinta(tipo, color, radio); return g;
}
export function linea(n, color, op = 0.5) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })); l.frustumCulled = false; l.pon = (f) => { const p = g.attributes.position; for (let i = 0; i < n; i++) p.setXYZ(i, ...f(i / (n - 1))); p.needsUpdate = true; }; return l; }

/* Estelas: M hilos de N puntos con su instante. Cada tramo es un rectangulo de ancho fijo en pixeles que se apaga con el tiempo.
 * Los puntos van en anillo; el sombreador esconde los tramos que no tocan mirando sus instantes, y corta el ultimo donde esta el astro. */
const EST_V = /* glsl */`attribute vec4 pa,pb;uniform float uT,uVent,uAncho,uMin;uniform vec2 uRes;varying float vA;varying float vL;
void main(){ vec4 a=pa,b=pb; float ini=uT-uVent; if(a.w<-1e8||b.w<=a.w||a.w>=uT||b.w<=ini){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(b.w>uT) b=mix(a,b,(uT-a.w)/(b.w-a.w)); if(a.w<ini) a=mix(a,b,(ini-a.w)/(b.w-a.w));
  vec4 A=projectionMatrix*modelViewMatrix*vec4(a.xyz,1.),C=projectionMatrix*modelViewMatrix*vec4(b.xyz,1.); if(A.w<.01||C.w<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 d=(C.xy/C.w-A.xy/A.w)*uRes; float l=length(d); d=l>1e-6?d/l:vec2(1.,0.); vec4 q=position.x<.5?A:C; q.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x-.5)*.6)*uAncho/uRes*q.w; gl_Position=q;
  float e=clamp(1.-(uT-(position.x<.5?a.w:b.w))/uVent,0.,1.); vA=mix(e*e,1.,uMin); vL=position.y; }`;
const EST_F = 'uniform vec3 uC;uniform float uOp;varying float vA,vL;void main(){gl_FragColor=vec4(uC,uOp*vA*smoothstep(1.,.35,abs(vL)));}';
export const resolucion = new THREE.Vector2(1, 1);
export class Estela {
  constructor(color, N, M = 1) {
    this.N = N; this.M = M; this.L = N + 2; const D = this.D = new Float32Array(4 * (this.L * M + 1)).fill(-1e9), ib = this.ib = new THREE.InstancedInterleavedBuffer(D, 4, 1); ib.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('pa', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('pb', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = this.L * M;
    this.u = { uT: { value: 0 }, uVent: { value: 1 }, uAncho: { value: esTactil ? 1.3 : 1.6 }, uMin: { value: 0 }, uRes: { value: resolucion }, uC: { value: new THREE.Color(color) }, uOp: { value: 0.9 } };
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: EST_V, fragmentShader: EST_F, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.o.frustumCulled = false; this.i = new Int32Array(M);
  }
  vacia() { this.D.fill(-1e9); this.i.fill(0); this.ib.needsUpdate = true; }
  mete(x, y, z, t, c = 0) { const i = this.i[c], b = 4 * (c * this.L), D = this.D, o = b + 4 * i; D[o] = x; D[o + 1] = z; D[o + 2] = -y; D[o + 3] = t; if (i === 0) for (let k = 0; k < 4; k++) D[b + 4 * this.N + k] = D[o + k]; this.i[c] = (i + 1) % this.N; this.ib.needsUpdate = true; }
}
/* Flechas: un solo dibujo para todas. pon(origen, vector, color) */
export function flechas(n, grosor = 0.012) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), k = new THREE.ConeGeometry(2.6, 1, 12).translate(0, 0.5, 0), mat = new THREE.MeshBasicMaterial({ toneMapped: false }), a = new THREE.InstancedMesh(g, mat, n), b = new THREE.InstancedMesh(k, mat, n), G = new THREE.Group(); a.frustumCulled = b.frustumCulled = false; G.add(a, b);
  const q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), s = new THREE.Vector3(), o = new THREE.Vector3(), c = new THREE.Color(); G.n = 0; G.empieza = () => { G.n = 0; };
  G.pon = (p, v, col, gr = 1) => { const L = v.length(); if (G.n >= n || !(L > 1e-4)) return; const i = G.n++, w = grosor * gr, t = Math.min(w * 6, L * 0.55); q.setFromUnitVectors(Y, d.copy(v).divideScalar(L)); M.compose(p, q, s.set(w, L - t, w)); a.setMatrixAt(i, M); M.compose(o.copy(p).addScaledVector(d, L - t), q, s.set(w, t, w)); b.setMatrixAt(i, M); c.set(col); a.setColorAt(i, c); b.setColorAt(i, c); };
  G.termina = () => { a.count = b.count = G.n; for (const x of [a, b]) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; } }; return G;
}
/* En pantallas tactiles baja la resolucion si no llega a unos 28 cuadros por segundo */
const nitidez = { max: esTactil ? 1.5 : 2, n: 0, s: 0, mide(dt, aplica) { if (!esTactil || dt <= 0 || (dt >= 0.1 && !this.n)) return; this.s += dt; if (++this.n < 45) return; const m = this.s / this.n; this.n = this.s = 0; if (m > 0.036 && this.max > 0.8) { this.max = Math.max(0.75, this.max * 0.8); aplica(); } } };
export function crearBase(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); gl.toneMapping = THREE.NeutralToneMapping;
  const esc = new THREE.Scene(); esc.background = new THREE.Color('#08070a'); const cam = new THREE.PerspectiveCamera(32, 1, 0.01, 400), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.minDistance = 0.3; ctl.maxDistance = 60; ctl.rotateSpeed = 0.7; ctl.zoomSpeed = 0.8; ctl.enablePan = false;
  { const n = 1100, p = new Float32Array(3 * n), c = new Float32Array(3 * n); for (let i = 0; i < n; i++) { const z = 2 * Math.random() - 1, a = 6.2832 * Math.random(), r = Math.sqrt(1 - z * z), b = 0.1 + 0.5 * Math.random() ** 5, t = Math.random(); p.set([200 * r * Math.cos(a), 200 * z, 200 * r * Math.sin(a)], 3 * i); c.set([b * (0.85 + 0.15 * t), b * 0.92, b * (1.05 - 0.2 * t)], 3 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const e = new THREE.Points(g, new THREE.PointsMaterial({ size: esTactil ? 1.5 : 1.8, sizeAttenuation: false, vertexColors: true, depthWrite: false })); e.renderOrder = -20; esc.add(e); }
  const comp = new EffectComposer(gl), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.5, 0.8); comp.addPass(new RenderPass(esc, cam)); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W = 1, H = 1; const v = new THREE.Vector3(), B = { gl, esc, cam, ctl, bloom, W: 1, H: 1 };
  const aplica = () => { const d = Math.min(devicePixelRatio || 1, nitidez.max); gl.setPixelRatio(d); gl.setSize(W, H, false); comp.setPixelRatio(d); comp.setSize(W, H); bloom.setSize(W * d / 2, H * d / 2); resolucion.set(W, H); };
  /* x, y: cuanto se corre el centro para dejar sitio a los paneles, en pixeles */
  B.medir = (w, h, x, y) => { W = B.W = w; H = B.H = h; cam.aspect = w / h; const util = Math.min((w - 2 * Math.abs(x)) / h, 1.6), alto = 1 - 2 * Math.abs(y) / h; cam.fov = 2 * Math.atan(Math.tan(16 * Math.PI / 180) * Math.max(1 / alto, 1.15 / util)) * 180 / Math.PI; cam.setViewOffset(w, h, x, y, w, h); cam.updateProjectionMatrix(); aplica(); };
  B.cuadro = (dt) => { ctl.update(); comp.render(); nitidez.mide(dt, aplica); };
  B.proyecta = (p) => { v.copy(p).project(cam); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z]; };
  B.vista = (x, y, z) => { cam.position.set(x, y, z); ctl.target.set(0, 0, 0); ctl.update(); };
  B.acerca = (f) => { v.copy(cam.position).sub(ctl.target); const d = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, v.length() * f)); cam.position.copy(ctl.target).add(v.setLength(d)); };
  B.enPixeles = (L, p) => L * H / (2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.distanceTo(p)); return B;
}
