/* Escena 3D: dibuja la estrella que calcula motor.js. Recibe perfiles radiales ya resueltos como texturas. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// En pantallas tactiles se dibujan menos pixeles, y aun menos si el aparato no llega a unos 30 cuadros por segundo
const TACTIL = matchMedia('(pointer:coarse)').matches;
export const nitidez = { max: TACTIL ? 1.5 : 2, n: 0, s: 0,
  mide(dt, aplica) { if (!TACTIL || dt <= 0 || dt >= 0.1 && !this.n) return; this.s += dt; if (++this.n < 45) return; const m = this.s / this.n; this.n = this.s = 0; if (m > 0.036 && this.max > 0.8) { this.max = Math.max(0.75, this.max * 0.8); aplica(); } } };
export const NP = 1024; // resolucion radial de las texturas

const RUIDO = /* glsl */`
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ruido(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s/.9375;}
// celdas de conveccion: distancia al borde entre las dos celdas mas proximas
float celdas(vec3 x,float t){vec3 n=floor(x),f=fract(x);float a=8.,b=8.;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(i,j,k),o=h3(n+g);o=.5+.42*sin(t+6.2831*o);vec3 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
  return sqrt(b)-sqrt(a);}
`;
const VERT = /* glsl */`varying vec3 vP;varying vec3 vN;varying vec3 vV;
void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=-m.xyz;gl_Position=projectionMatrix*m;}`;
// Parte retirada: un octante (corte 1) o media estrella (corte 2)
const QUITADO = /* glsl */`uniform int uCorte;bool quitado(vec3 p){return uCorte==1?(p.x>0.&&p.y>0.&&p.z>0.):uCorte==2?p.z>0.:false;}`;

const SUPERFICIE = /* glsl */`
varying vec3 vP;varying vec3 vN;varying vec3 vV;uniform float uT,uCel,uCon;uniform vec3 uCal,uFri;${QUITADO}${RUIDO}
void main(){ if(quitado(vP))discard; vec3 p=normalize(vP);
  vec3 w=vec3(fbm(p*2.6+uT*.02),fbm(p*2.6+9.-uT*.017),fbm(p*2.6+17.))-.5;
  float c=celdas(p*uCel+w*1.6,uT*.32),g=smoothstep(0.,.5,c),b=fbm(p*uCel*2.6+w*4.+uT*.06)*.6+fbm(p*uCel*9.+w*6.)*.4,m=fbm(p*1.7+w*2.+uT*.015);
  float k=mix(.5,clamp(g*.72+b*.4-.06,0.,1.),uCon)+(m-.5)*(.18+.35*uCon);
  float mu=clamp(dot(normalize(vN),normalize(vV)),0.,1.);
  vec3 col=mix(uFri,uCal,clamp(k,0.,1.))*(.4+.6*mu)*1.5; // oscurecimiento del limbo de la atmosfera gris: (2+3mu)/5
  gl_FragColor=vec4(col,1.);}`;
const CARA = /* glsl */`
varying vec3 vP;uniform sampler2D uA,uB;uniform float uT,uCen,uSel,uBri;uniform vec3 uCal;${QUITADO}${RUIDO}
void main(){ float r=length(vP); if(r>1.||r<uCen*.985)discard;
  if(uCorte==1&&min(vP.x,min(vP.y,vP.z))<-1e-4)discard;
  vec4 a=texture2D(uA,vec2(r,.5)),b=texture2D(uB,vec2(r,.5)); vec3 c=a.rgb;
  vec3 q=vP*8.*pow(max(r,.02),-.5);
  if(b.r>.01){ vec3 w=vec3(fbm(q+vec3(0.,0.,uT*.12)),fbm(q.yzx+5.-uT*.1),fbm(q.zxy+9.+uT*.08));
    float f=fbm(q*.9+2.6*w+uT*.07); c*=1.+b.r*(smoothstep(.25,.75,f)-.5)*1.15; }
  else c*=.93+.14*ruido(vP*70.);
  if(uCorte==1){ vec3 s=vP+step(abs(vP),vec3(1e-3))*9.; float d=min(s.x,min(s.y,s.z)); c*=mix(.5,1.,smoothstep(0.,.34*max(r,.12),d)); }
  c*=1.-.55*b.g;
  float e=a.a; c+=vec3(1.,.8,.5)*pow(e,1.6)*uBri*(.8+.4*fbm(q*1.6-uT*.25));
  c=mix(c,uCal*1.5,smoothstep(.982,.996,r));
  float l=abs(r-uSel),an=fwidth(r)*1.6; c=mix(c,vec3(1.7,1.6,1.35),1.-smoothstep(an*.6,an*1.6,l));
  gl_FragColor=vec4(c,1.);}`;
const NUCLEO = /* glsl */`
varying vec3 vP;varying vec3 vN;varying vec3 vV;uniform float uT,uE,uCv;uniform vec3 uC;${RUIDO}
void main(){ vec3 p=normalize(vP); float mu=clamp(dot(normalize(vN),normalize(vV)),0.,1.);
  float n=fbm(p*5.+vec3(fbm(p*4.+uT*.1),fbm(p*4.+3.-uT*.08),0.)*2.);
  vec3 c=uC*(.45+.75*mu)*(1.+(n-.5)*(.35+uCv)); c+=vec3(1.,.8,.5)*uE*(.25+n*.9)*(.5+.5*mu);
  c+=uC*pow(1.-mu,3.)*.8; gl_FragColor=vec4(c,1.);}`;
const HALO = /* glsl */`varying vec3 vN;varying vec3 vV;uniform vec3 uCal;uniform float uH;
void main(){float m=clamp(-dot(normalize(vN),normalize(vV)),0.,1.);float k=clamp(m/.625,0.,1.);gl_FragColor=vec4(uCal*(pow(k,9.)*.9+pow(k,3.)*.16)*uH,1.);}`;

// Gas expulsado: cascara delgada, mas brillante en el borde porque alli la vista atraviesa mas gas
const GAS = /* glsl */`varying vec3 vP;varying vec3 vN;varying vec3 vV;uniform float uT,uOp,uGr;uniform vec3 uG;${RUIDO}
void main(){vec3 p=normalize(vP);float mu=abs(dot(normalize(vN),normalize(vV)));vec3 w=vec3(fbm(p*2.2+uT*.012),fbm(p*2.2+7.),fbm(p*2.2+13.))-.5;
  float n=fbm(p*uGr+w*3.2),h=pow(clamp(1.-abs(n-.5)*3.4,0.,1.),2.2),b=.35/(mu+.16)+.12;
  gl_FragColor=vec4(uG*uOp*b*(.22+1.1*h)*smoothstep(0.,.1,mu),1.);}`;

// Color de un cuerpo negro (ajuste de T. Helland), con la saturacion algo realzada
export function cuerpoNegro(T, real = 1.7) {
  const t = Math.min(Math.max(T, 1200), 40000) / 100, c = (v) => Math.min(Math.max(v, 0), 255) / 255;
  const k = [t <= 66 ? 1 : c(329.7 * Math.pow(t - 60, -0.1332)), t <= 66 ? c(99.47 * Math.log(t) - 161.1) : c(288.1 * Math.pow(t - 60, -0.0755)), t >= 66 ? 1 : t <= 19 ? 0 : c(138.5 * Math.log(t - 10) - 305)];
  return k.map((v) => Math.pow(v, 2.2 * real));
}

export function crearEscena(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1;
  const esc = new THREE.Scene(); esc.background = new THREE.Color('#08070a');
  const cam = new THREE.PerspectiveCamera(32, 1, 0.004, 200); cam.position.set(2.75, 1.95, 3.35);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.enablePan = false; ctl.minDistance = 0.02; ctl.maxDistance = 14; ctl.rotateSpeed = 0.7;
  const dat = (lin) => { const t = new THREE.DataTexture(new Float32Array(NP * 4), NP, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; return t; };
  const suave = !!gl.getContext().getExtension('OES_texture_float_linear'), A = dat(suave), B = dat(suave); // los iPhone no interpolan texturas de 32 bits: sin esto saldrian negras
  const U = { uT: { value: 0 }, uCorte: { value: 1 }, uCal: { value: new THREE.Color(1, 1, 1) }, uFri: { value: new THREE.Color(1, 1, 1) }, uCel: { value: 20 }, uCon: { value: 1 },
    uA: { value: A }, uB: { value: B }, uCen: { value: 0 }, uSel: { value: 0.1 }, uBri: { value: 1.7 }, uC: { value: new THREE.Color() }, uE: { value: 0 }, uCv: { value: 0 }, uH: { value: 0.8 } };
  const mat = (f, x) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: U, ...x });
  const astro = new THREE.Group(); esc.add(astro); // todo lo que cambia de tamano con el radio de la estrella
  const sup = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), mat(SUPERFICIE)); astro.add(sup);
  // caras del corte: geometria con la posicion ya girada, para que el sombreador trabaje en coordenadas de la estrella
  const disco = (rx, ry) => { const g = new THREE.CircleGeometry(1.002, 160); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return new THREE.Mesh(g, mat(CARA, { side: THREE.DoubleSide })); };
  const cz = disco(0, 0), cx = disco(0, Math.PI / 2), cy = disco(-Math.PI / 2, 0); astro.add(cz, cx, cy);
  const nuc = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), mat(NUCLEO)); astro.add(nuc);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.28, 96, 64), mat(HALO, { side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); astro.add(halo);
  const gas = [1, 0.7].map((r, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GAS, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, uniforms: { uT: U.uT, uOp: { value: 0 }, uGr: { value: i ? 3.2 : 4.5 }, uG: { value: new THREE.Color() } } })); m.userData.r = r; m.visible = false; m.frustumCulled = false; esc.add(m); return m; });
  { // cielo de fondo, decorativo
    const n = 2600, p = new Float32Array(3 * n), c = new Float32Array(3 * n); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const u = 2 * az() - 1, f = 6.2832 * az(), q = Math.sqrt(1 - u * u), b = Math.pow(az(), 5) * 0.9 + 0.08, k = cuerpoNegro(3500 + 9000 * az(), 0.6); p.set([80 * q * Math.cos(f), 80 * u, 80 * q * Math.sin(f)], 3 * i); c.set(k.map((v) => v * b), 3 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    esc.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true })));
  }
  // neutrinos: trazos que nacen donde hay reacciones y cruzan la estrella sin chocar
  const NN = 260, nu = { r: new Float32Array(NN), v: new Float32Array(NN), d: [] , cdf: null }, gp = new Float32Array(NN * 6), gc = new Float32Array(NN * 6);
  const gn = new THREE.BufferGeometry(); gn.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gn.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  const lin = new THREE.LineSegments(gn, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lin.frustumCulled = false; astro.add(lin);
  const nace = (i, disperso) => {
    const u = Math.random(), c = nu.cdf; let a = 0, b = NP - 1; if (c) while (b - a > 1) { const m = (a + b) >> 1; if (c[m] < u) a = m; else b = m; }
    const z = 2 * Math.random() - 1, f = 6.2832 * Math.random(), q = Math.sqrt(1 - z * z); nu.d[i] = [q * Math.cos(f), z, q * Math.sin(f)]; nu.r[i] = a / NP + (disperso ? Math.random() * 2.4 : 0); };
  for (let i = 0; i < NN; i++) nace(i, true);

  const comp = new EffectComposer(gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  comp.addPass(new RenderPass(esc, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.95); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W = 4, Hh = 4, hueco = [0, 0, 0, 0], giro = true, movida = 0;
  const encuadra = () => { // centra la estrella en la zona libre de paneles: [arriba, derecha, abajo, izquierda]
    const [t, r, b, l] = hueco, w = Math.max(W - l - r, 50), h = Math.max(Hh - t - b, 50); cam.aspect = W / Hh;
    cam.fov = 2 * Math.atan(Math.tan(13.6 * Math.PI / 180) * Hh / Math.min(h, w * 0.96)) * 180 / Math.PI;
    cam.setViewOffset(W, Hh, (r - l) / 2, (b - t) / 2, W, Hh); };
  ctl.addEventListener('start', () => { giro = false; });
  const v3 = new THREE.Vector3(), ray = new THREE.Raycaster();
  return {
    U, A, B, cam, ctl, gl,
    tam(w, h, hu) { W = w; Hh = h; hueco = hu; const d = Math.min(devicePixelRatio || 1, nitidez.max); gl.setPixelRatio(d); gl.setSize(w, h, false); comp.setPixelRatio(d); comp.setSize(w, h); encuadra(); },
    corte(c) { U.uCorte.value = c; cz.visible = c > 0; cx.visible = cy.visible = c === 1; nuc.visible = c > 0 && U.uCen.value > 0; },
    nucleo(r, c, e, cv) { U.uCen.value = r; nuc.scale.setScalar(Math.max(r, 1e-3)); nuc.visible = r > 0 && U.uCorte.value > 0; U.uC.value.setRGB(...c); U.uE.value = e; U.uCv.value = cv; },
    superficie(T, cel, con) { U.uCal.value.setRGB(...cuerpoNegro(T * 1.06)); U.uFri.value.setRGB(...cuerpoNegro(T * (1 - 0.14 * con - 0.04))).multiplyScalar(1 - (cel > 14 ? 0.36 : 0.62) * con); U.uCel.value = cel; U.uCon.value = con; },
    neutrinos(cdf) { nu.cdf = cdf; lin.visible = !!cdf; },
    girar(v) { if (v !== undefined) giro = v; return giro; },
    vista(x, y, z) { giro = false; cam.position.set(x, y, z); ctl.update(); },
    acerca(f) { giro = false; cam.position.multiplyScalar(f).clampLength(ctl.minDistance, ctl.maxDistance); },
    gas(tipo, r, op) { // tipo: 'planetaria' o 'supernova'
      gas.forEach((m, i) => { m.visible = !!tipo && op > 0.01; if (!m.visible) return; m.scale.setScalar(r * m.userData.r); m.material.uniforms.uOp.value = op;
        m.material.uniforms.uG.value.setRGB(...(tipo === 'supernova' ? (i ? [0.35, 0.6, 1.3] : [1.5, 0.55, 0.22]) : (i ? [0.18, 0.95, 0.8] : [1.1, 0.24, 0.26]))); }); },
    escala(v) { astro.scale.setScalar(v); },
    // radio aparente en pixeles de una esfera centrada, y su centro
    silueta(v) { const d = cam.position.length(), c = this.proyecta([0, 0, 0]); return [c[0], c[1], v >= d ? 1e5 : Hh / 2 / Math.tan(cam.fov * Math.PI / 360) * v / Math.sqrt(d * d - v * v)]; },
    proyecta(p) { v3.set(...p).multiplyScalar(astro.scale.x).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * Hh]; },
    // radio (0..1) del punto de la estrella que hay bajo el cursor, o -1
    radioEn(x, y) {
      ray.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / Hh * 2 }, cam); const o = ray.ray.origin.clone().divideScalar(astro.scale.x), d = ray.ray.direction, c = U.uCorte.value; let mejor = Infinity, rad = -1;
      const b = o.dot(d), q = b * b - o.lengthSq() + 1; if (q < 0) return -1;
      for (const t of [-b - Math.sqrt(q), -b + Math.sqrt(q)]) { const p = o.clone().addScaledVector(d, t); const fuera = c === 1 ? p.x > 0 && p.y > 0 && p.z > 0 : c === 2 && p.z > 0; if (!fuera && t > 0 && t < mejor) { mejor = t; rad = 1; } }
      const ejes = c === 1 ? ['x', 'y', 'z'] : c === 2 ? ['z'] : [];
      for (const e of ejes) { const t = -o[e] / d[e]; if (!(t > 0 && t < mejor)) continue; const p = o.clone().addScaledVector(d, t); if (p.length() > 1) continue; if (c === 1 && ejes.some((k) => k !== e && p[k] < 0)) continue; mejor = t; rad = p.length(); }
      return rad; },
    cuadro(t, dt) {
      U.uT.value = t; if (giro) { const a = Math.sin(t * 0.16) * 0.28 + 0.69, r = cam.position.length(), y = cam.position.y, h = Math.sqrt(Math.max(r * r - y * y, 0.01)); movida += (a - movida) * 0.02; if (!this._g) { movida = Math.atan2(cam.position.x, cam.position.z); this._g = 1; } cam.position.set(h * Math.sin(movida), y, h * Math.cos(movida)); } else this._g = 0;
      ctl.update();
      if (lin.visible) { for (let i = 0; i < NN; i++) { nu.r[i] += dt * 0.55; if (nu.r[i] > 2.5) nace(i); const r = nu.r[i], d = nu.d[i], f = Math.max(0, 1 - r / 2.5) * 0.5; for (let k = 0; k < 3; k++) { gp[6 * i + k] = d[k] * r; gp[6 * i + 3 + k] = d[k] * (r + 0.13); } gc.set([0, 0, 0, 0.9 * f, 1.5 * f, 2 * f], 6 * i); } gn.attributes.position.needsUpdate = gn.attributes.color.needsUpdate = true; }
      comp.render(); nitidez.mide(dt, () => this.tam(W, Hh, hueco)); },
  };
}
