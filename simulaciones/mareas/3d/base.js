/* Lo comun a las cuatro escenas: camara, luz, estrellas, planetas que se deforman y flechas. No calcula fisica. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { THREE };

export const RUIDO = /* glsl */`
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ruido(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s/.97;}`;
/* Cada punto sube A (3 cos2 - 1)/2 respecto a la esfera, siendo el angulo el que forma con el astro que tira */
const PLANETA_V = /* glsl */`uniform vec3 uE1,uE2;uniform float uA1,uA2,uBase;varying vec3 vP,vN,vW;varying float vH;
void main(){ vP=position; vec3 d=normalize(mat3(modelMatrix)*position); float c1=dot(d,uE1),c2=dot(d,uE2); vH=uA1*(1.5*c1*c1-.5)+uA2*(1.5*c2*c2-.5);
  vN=normalize(d-3.*uA1*c1*(uE1-c1*d)-3.*uA2*c2*(uE2-c2*d)); vec4 m=vec4(modelMatrix[3].xyz+length(modelMatrix[0].xyz)*d*(1.+uBase+vH),1.); vW=m.xyz; gl_Position=projectionMatrix*viewMatrix*m; }`;
export const TIPOS = { mapa: 0, roca: 1, jupiter: 2, saturno: 3, marte: 4, io: 5, hielo: 6, estrella: 7, luna: 8 };
const PLANETA_F = /* glsl */`varying vec3 vP,vN,vW;varying float vH;uniform vec3 uC,uSol;uniform float uTipo,uT,uCalor,uAmb;uniform sampler2D uMapa;${RUIDO}
void main(){ vec3 p=normalize(vP),n=normalize(vN),v=normalize(cameraPosition-vW),c=uC; float d=dot(n,uSol),esp=0.;
  if(uTipo<.5){ vec2 q=vec2(atan(-p.z,p.x)/6.2831853+.5,-asin(clamp(p.y,-1.,1.))/3.14159265+.5); vec4 t=textureGrad(uMapa,q,vec2(dFdx(p.x),dFdx(p.y))*.2,vec2(dFdy(p.x),dFdy(p.y))*.2); c=t.rgb*(.72+.5*fbm(p*11.)); esp=1.-t.a; }
  else if(uTipo<1.5){ c=uC*(.55+.75*fbm(p*3.))*(.75+.5*fbm(p*9.)); }
  else if(uTipo<2.5){ float w=fbm(p*vec3(3.,9.,3.)+vec3(uT*.01,0.,0.)),b=sin(p.y*19.+w*2.6)*.5+.5,e=sin(p.y*43.+w*3.)*.5+.5; c=mix(uC*.62,uC*1.25,b*.75+e*.25); vec2 m=vec2((atan(p.z,p.x)-.6)*1.1,(p.y+.36)*3.4); c=mix(c,vec3(.72,.24,.1),smoothstep(.34,.2,length(m))*.85); }
  else if(uTipo<3.5){ float w=fbm(p*vec3(2.,6.,2.)); c=uC*(.8+.16*sin(p.y*17.+w)+.12*sin(p.y*41.+w*2.)); c=mix(c,uC*vec3(.75,.8,.95),smoothstep(.7,.95,abs(p.y))); }
  else if(uTipo<4.5){ float g=fbm(p*2.6+4.); c=mix(vec3(.75,.33,.15),vec3(.3,.13,.08),smoothstep(.45,.62,g))*(.7+.55*fbm(p*10.)); c=mix(c,vec3(.95),smoothstep(.93,.96,abs(p.y)+.12*(g-.5))); }
  else if(uTipo<5.5){ float g=fbm(p*3.2+2.),h=fbm(p*8.+9.); c=mix(vec3(.93,.8,.36),vec3(.8,.46,.16),smoothstep(.42,.66,g)); c=mix(c,vec3(.95,.93,.8),smoothstep(.55,.7,h)*.6); float o=smoothstep(.70,.75,ruido(p*7.)); c=mix(c,vec3(.12,.05,.03),o); }
  else if(uTipo<6.5){ c=mix(uC,vec3(.93,.9,.86),smoothstep(.42,.62,fbm(p*2.+1.)))*(.7+.5*fbm(p*8.)); }
  else if(uTipo<7.5){ float m=max(dot(n,v),0.),f=fbm(p*5.+vec3(fbm(p*4.+uT*.05))*2.+uT*.03); gl_FragColor=vec4(uC*(1.+.7*f)*(.5+.7*m),1.); return; }
  else { float mar=smoothstep(.5,.6,fbm(p*2.1+vec3(1.3,0.,.4))),k=ruido(p*14.)*.5+ruido(p*29.)*.5; c=mix(vec3(.66,.64,.61),vec3(.33,.33,.35),mar)*(.72+.5*k); }
  float luz=smoothstep(-.1,1.,d); vec3 o=c*(luz*1.55+uAmb); o+=esp*pow(max(dot(reflect(-uSol,n),v),0.),40.)*.5*vec3(1.,.95,.85);
  float r=pow(1.-max(dot(n,v),0.),3.); if(uTipo<.5||(uTipo>1.5&&uTipo<3.5)) o+=r*mix(vec3(.25,.5,1.),uC,step(1.,uTipo))*.5*smoothstep(-.35,.5,d);
  if(uCalor>0.){ float g=fbm(p*4.+uT*.03),q=smoothstep(.66-.4*uCalor,.82,g+uCalor*.2); o=mix(o,mix(vec3(.35,.03,.01),vec3(2.2,.75,.16),q)*(.45+.6*g),min(uCalor*1.1,1.)*(.2+.8*q)); }
  gl_FragColor=vec4(o,1.); }`;
/* capa de agua: mas clara donde sube la marea */
const AGUA_F = /* glsl */`varying vec3 vP,vN,vW;varying float vH;uniform vec3 uSol;uniform float uTope;
void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vW); float d=smoothstep(-.35,1.,dot(n,uSol)),r=pow(1.-max(dot(n,v),0.),2.),h=clamp(vH/max(uTope,1e-5),-1.,1.); vec3 c=mix(vec3(.03,.13,.36),vec3(.2,.66,.95),smoothstep(-.6,1.,h)); vec3 o=c*(.3+1.1*d)+pow(max(dot(reflect(-uSol,n),v),0.),60.)*.7; gl_FragColor=vec4(o+r*vec3(.12,.35,.6)*(.3+d),clamp(.3+.25*max(h,0.)+.55*r,0.,.92)); }`;
const unif = () => ({ uE1: { value: new THREE.Vector3(1, 0, 0) }, uE2: { value: new THREE.Vector3(1, 0, 0) }, uA1: { value: 0 }, uA2: { value: 0 }, uBase: { value: 0 }, uSol: { value: new THREE.Vector3(0.6, 0.3, 0.7).normalize() }, uT: { value: 0 } });
const esfera = new THREE.SphereGeometry(1, 96, 64);
export function planeta(tipo, color = '#ffffff', mapa = null) {
  const m = new THREE.Mesh(esfera, new THREE.ShaderMaterial({ vertexShader: PLANETA_V, fragmentShader: PLANETA_F, uniforms: { ...unif(), uC: { value: new THREE.Color(color) }, uTipo: { value: TIPOS[tipo] }, uCalor: { value: 0 }, uAmb: { value: 0.12 }, uMapa: { value: mapa } } })); m.frustumCulled = false;
  if (tipo === 'estrella') m.material.uniforms.uC.value.multiplyScalar(1.6); m.u = m.material.uniforms; return m;
}
export function agua() { const m = new THREE.Mesh(esfera, new THREE.ShaderMaterial({ vertexShader: PLANETA_V, fragmentShader: AGUA_F, transparent: true, depthWrite: false, uniforms: { ...unif(), uTope: { value: 0.1 } } })); m.frustumCulled = false; m.renderOrder = 2; m.u = m.material.uniforms; return m; }
/* Continentes de Natural Earth sobre un mapa de longitud y latitud. El canal alfa vale 0 en el mar. */
export function mapaTierra(datos) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), q = new Int16Array(datos.buffer); x.beginPath();
  for (const v of [-1, 0, 1]) for (let i = 0; i < q.length;) { const n = q[i++]; for (let k = 0; k < n; k++, i += 2) x[k ? 'lineTo' : 'moveTo']((q[i] / 36000 + 0.5 + v) * W, (0.5 - q[i + 1] / 18000) * H); x.closePath(); } // repetido a los lados, por lo que cruza el meridiano 180
  const g = x.createLinearGradient(0, 0, 0, H); for (const [lat, col] of [[90, '#e8edf0'], [72, '#cfd6d2'], [64, '#77806a'], [50, '#5a7044'], [36, '#7f7f4c'], [27, '#b69a64'], [17, '#a8925a'], [8, '#46703a'], [-5, '#3b6b34'], [-18, '#7e8148'], [-27, '#ab8d58'], [-38, '#6f7d4a'], [-55, '#7b8468'], [-62, '#e6ecef'], [-90, '#f2f5f6']]) g.addColorStop((90 - lat) / 180, col);
  x.fillStyle = g; x.fill('evenodd');
  // el mar, debajo; se marca con alfa casi 0 pero conserva su color
  const d = x.getImageData(0, 0, W, H).data; for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] / 255; [9, 34, 74].forEach((m, j) => { d[i + j] = d[i + j] * k + m * (1 - k); }); }
  const T = new THREE.DataTexture(new Uint8Array(d.buffer), W, H); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T;
}
let HALO; const halo = () => HALO ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.5)'); g.addColorStop(0.35, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
export const brillo = (col, op = 1) => new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: col, opacity: op, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
export function linea(n, color, op = 0.5, rayas = false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); const o = { color, transparent: true, opacity: op, depthWrite: false }; const l = new THREE.Line(g, rayas ? new THREE.LineDashedMaterial({ ...o, dashSize: 0.03, gapSize: 0.022 }) : new THREE.LineBasicMaterial(o)); l.frustumCulled = false; l.pon = (f) => { const p = g.attributes.position; for (let i = 0; i < n; i++) p.setXYZ(i, ...f(i / (n - 1))); p.needsUpdate = true; if (rayas) l.computeLineDistances(); }; return l; }
/* Flechas: un solo dibujo para todas. pon(i, origen, vector, color) */
export function flechas(n, grosor = 0.012) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), k = new THREE.ConeGeometry(2.6, 1, 10).translate(0, 0.5, 0), mat = new THREE.MeshBasicMaterial({ toneMapped: false }), a = new THREE.InstancedMesh(g, mat, n), b = new THREE.InstancedMesh(k, mat, n), G = new THREE.Group(); a.frustumCulled = b.frustumCulled = false; G.add(a, b);
  const q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), s = new THREE.Vector3(), o = new THREE.Vector3(), c = new THREE.Color(); G.n = 0; G.empieza = () => { G.n = 0; };
  G.pon = (p, v, col, gr = 1) => { const L = v.length(); if (G.n >= n || L < 1e-4) return; const i = G.n++, w = grosor * gr, t = Math.min(w * 6, L * 0.55); q.setFromUnitVectors(Y, d.copy(v).divideScalar(L)); M.compose(p, q, s.set(w, L - t, w)); a.setMatrixAt(i, M); M.compose(o.copy(p).addScaledVector(d, L - t), q, s.set(w, t, w)); b.setMatrixAt(i, M); c.set(col); a.setColorAt(i, c); b.setColorAt(i, c); };
  G.termina = () => { a.count = b.count = G.n; for (const x of [a, b]) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; } }; return G;
}

const TACTIL = matchMedia('(pointer:coarse)').matches;
export const esTactil = TACTIL;
const nitidez = { max: TACTIL ? 1.5 : 2, n: 0, s: 0, mide(dt, aplica) { if (!TACTIL || dt <= 0 || (dt >= 0.1 && !this.n)) return; this.s += dt; if (++this.n < 45) return; const m = this.s / this.n; this.n = this.s = 0; if (m > 0.036 && this.max > 0.8) { this.max = Math.max(0.75, this.max * 0.8); aplica(); } } };
export function crearBase(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); gl.toneMapping = THREE.NeutralToneMapping;
  const esc = new THREE.Scene(); esc.background = new THREE.Color('#08070a'); const cam = new THREE.PerspectiveCamera(32, 1, 0.01, 400), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.minDistance = 0.4; ctl.maxDistance = 40; ctl.rotateSpeed = 0.7; ctl.zoomSpeed = 0.8; ctl.enablePan = false;
  { const n = 1500, p = new Float32Array(3 * n), c = new Float32Array(3 * n); for (let i = 0; i < n; i++) { const z = 2 * Math.random() - 1, a = 6.2832 * Math.random(), r = Math.sqrt(1 - z * z), b = 0.12 + 0.6 * Math.random() ** 5, t = Math.random(); p.set([200 * r * Math.cos(a), 200 * z, 200 * r * Math.sin(a)], 3 * i); c.set([b * (0.85 + 0.15 * t), b * 0.92, b * (1.05 - 0.2 * t)], 3 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const e = new THREE.Points(g, new THREE.PointsMaterial({ size: TACTIL ? 1.6 : 2, sizeAttenuation: false, vertexColors: true, depthWrite: false })); e.renderOrder = -20; esc.add(e); }
  const comp = new EffectComposer(gl), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.85); comp.addPass(new RenderPass(esc, cam)); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W = 1, H = 1, ox = 0, oy = 0; const v = new THREE.Vector3(), B = { gl, esc, cam, ctl, bloom, W: 1, H: 1 };
  const aplica = () => { const d = Math.min(devicePixelRatio || 1, nitidez.max); gl.setPixelRatio(d); gl.setSize(W, H, false); comp.setPixelRatio(d); comp.setSize(W, H); bloom.setSize(W * d / 2, H * d / 2); B.px = d; };
  /* ox, oy: cuanto se corre el centro para dejar sitio a los paneles, en pixeles */
  B.medir = (w, h, x, y) => { W = B.W = w; H = B.H = h; ox = x; oy = y; cam.aspect = w / h; const util = Math.min((w - 2 * Math.abs(x)) / h, 1.6), alto = 1 - 2 * Math.abs(y) / h; cam.fov = 2 * Math.atan(Math.tan(16 * Math.PI / 180) * Math.max(1 / alto, 1.15 / util)) * 180 / Math.PI; cam.setViewOffset(w, h, x, y, w, h); cam.updateProjectionMatrix(); aplica(); };
  B.cuadro = (dt) => { ctl.update(); comp.render(); nitidez.mide(dt, aplica); };
  B.proyecta = (p) => { v.copy(p).project(cam); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z]; };
  B.vista = (x, y, z) => { cam.position.set(x, y, z); ctl.target.set(0, 0, 0); ctl.update(); };
  B.acerca = (f) => { v.copy(cam.position).sub(ctl.target); const d = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, v.length() * f)); cam.position.copy(ctl.target).add(v.setLength(d)); };
  /* pixeles que mide una longitud situada en p */
  B.enPixeles = (L, p) => L * H / (2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.distanceTo(p)); return B;
}
