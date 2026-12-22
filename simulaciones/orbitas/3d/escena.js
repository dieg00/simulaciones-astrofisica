/* Escena 3D. No calcula fisica: recibe elementos orbitales (a, e cos w, e sen w, sen(i/2) cos O, sen(i/2) sen O) y los dibuja. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const RUIDO = /* glsl */`
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ruido(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s/.97;}`;

// Escala: distancia en pantalla = K r^g. Con g = 1 es proporcional.
const ESCALA = /* glsl */`uniform vec2 uEsc; vec3 lugar(vec3 p){float r=length(p);p*=uEsc.x*pow(max(r,1e-4),uEsc.y-1.);return vec3(p.x,p.z,-p.y);}`;
const ORBITA_V = /* glsl */`
attribute vec2 aE; uniform vec4 uA; uniform float uQ,uGr,uM; uniform vec2 uRes; varying float vD; varying float vS; varying float vE; ${ESCALA}
vec3 punto(float E){ float a=uA.x,h=uA.y,k=uA.z,p=uA.w,q=uQ,e=min(sqrt(h*h+k*k),.9999),c=sqrt(max(0.,1.-p*p-q*q));
  float cw=e>1e-9?h/e:1.,sw=e>1e-9?k/e:0.,x=a*(cos(E)-e),y=a*sqrt(1.-e*e)*sin(E),X=cw*x-sw*y,Y=sw*x+cw*y;
  return lugar(X*vec3(1.-2.*q*q,2.*p*q,-2.*q*c)+Y*vec3(2.*p*q,1.-2.*p*p,2.*p*c)); }
void main(){ float E=uM-aE.x; vec4 P=projectionMatrix*viewMatrix*vec4(punto(E),1.),Q=projectionMatrix*viewMatrix*vec4(punto(E+.02),1.);
  vec2 d=(Q.xy/Q.w-P.xy/P.w)*uRes; d=length(d)>1e-6?normalize(d):vec2(1.,0.); P.xy+=vec2(-d.y,d.x)*aE.y*(uGr+1.)/uRes*P.w; gl_Position=P; vD=aE.x; vS=aE.y; vE=E; }`;
const ORBITA_F = /* glsl */`uniform vec3 uCol; uniform float uAl,uGr,uEst,uRaya; varying float vD; varying float vS; varying float vE;
void main(){ if(uRaya>0.&&fract(vE*uRaya)>.5)discard; float b=smoothstep(1.,uGr/(uGr+1.),abs(vS)); float f=mix(1.,.3+1.1*exp(-vD*.75),uEst); gl_FragColor=vec4(uCol*f,uAl*b); }`;

const PLANETA_V = /* glsl */`varying vec3 vP;varying vec3 vN;varying vec3 vW;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vec4 m=modelMatrix*vec4(position,1.);vW=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}`;
const PLANETA_F = /* glsl */`varying vec3 vP;varying vec3 vN;varying vec3 vW;uniform vec3 uC;uniform float uTipo,uCalor,uT,uS;${RUIDO}
void main(){ vec3 p=normalize(vP),n=normalize(vN),l=normalize(-vW),v=normalize(cameraPosition-vW); vec3 c=uC; float esp=0.;
  if(uTipo<.5){ float f=fbm(p*3.+uS),g=fbm(p*9.+uS*2.); c=uC*(.55+.75*f)*(.75+.5*g); }
  else if(uTipo<1.5){ float f=fbm(p*2.2+3.),t=smoothstep(.5,.54,f),nu=smoothstep(.5,.72,fbm(p*3.4+vec3(uT*.02,8.,0.))); c=mix(vec3(.02,.09,.3),mix(vec3(.1,.24,.07),vec3(.42,.31,.16),smoothstep(.55,.7,f)),t); c=mix(c,vec3(.9),smoothstep(.9,.93,abs(p.y)+.16*(fbm(p*6.)-.5))); c=mix(c,vec3(.95),nu*.8); esp=(1.-t)*(1.-nu); }
  else if(uTipo<2.5){ float w=fbm(p*vec3(3.,9.,3.)+vec3(uT*.02,0.,0.)); float b=sin(p.y*19.+w*2.6)*.5+.5,d=sin(p.y*43.+w*3.)*.5+.5; c=mix(uC*.62,uC*1.25,b*.75+d*.25); vec2 m=vec2((atan(p.z,p.x)-.6)*1.1,(p.y+.36)*3.4); c=mix(c,vec3(.72,.24,.1),smoothstep(.34,.2,length(m))*.85); }
  else if(uTipo<3.5){ float w=fbm(p*vec3(2.,6.,2.)); c=uC*(.82+.24*sin(p.y*22.+w)); }
  else { float w=fbm(p*vec3(2.,5.,2.)+vec3(uT*.02,0.,0.)); c=uC*(.8+.35*w); }
  float d=dot(n,l),luz=smoothstep(-.12,1.,d); vec3 o=c*(luz*1.5+.16);
  o+=esp*pow(max(dot(reflect(-l,n),v),0.),24.)*.7*vec3(1.,.95,.8);
  float r=pow(1.-max(dot(n,v),0.),3.); o+=(uTipo>.5?1.:.15)*r*uC*.55*smoothstep(-.3,.5,d);
  if(uCalor>0.){ float g=fbm(p*4.+uS+uT*.03),q=smoothstep(.62-.5*uCalor,.8,g+uCalor*.25); o=mix(o,mix(vec3(.5,.05,.01),vec3(2.2,.75,.16),q)*(.5+.6*g),min(uCalor*1.2,1.)*(.35+.65*q)); }
  gl_FragColor=vec4(o,1.); }`;
const SOL_F = /* glsl */`varying vec3 vP;varying vec3 vN;varying vec3 vW;uniform float uT;${RUIDO}
void main(){ vec3 p=normalize(vP); float m=max(dot(normalize(vN),normalize(cameraPosition-vW)),0.),f=fbm(p*5.+vec3(fbm(p*4.+uT*.05))*2.+uT*.03); gl_FragColor=vec4(mix(vec3(1.5,.62,.16),vec3(2.3,1.75,1.05),f*.7+.3*m)*(.55+.6*m),1.); }`;
const GAS_V = /* glsl */`uniform vec2 uEsc;uniform float uCapa,uH;varying vec2 vXY;varying float vR;void main(){ float s=length(position.xy),r=pow(max(s,1e-4)/uEsc.x,1./uEsc.y); vR=r; vXY=position.xy; vec3 p=vec3(position.x,uCapa*uH*pow(r,.25)*s,-position.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const GAS_F = /* glsl */`varying vec2 vXY;varying float vR;uniform float uT,uAl,uCapa;uniform vec4 uP[5];${RUIDO}
void main(){ float r=vR; if(r<.12||r>42.)discard; float lr=log(r),f=atan(vXY.y,vXY.x),d=1.,br=0.;
  for(int i=0;i<5;i++){ if(uP[i].x<=0.)continue; float x=(r-uP[i].x)/(uP[i].x*uP[i].y+1e-4); d*=1.-uP[i].w*exp(-x*x); float s=abs(lr-log(uP[i].x)),fase=f-uP[i].z+sign(r-uP[i].x)*(5.5*s+2.*s*s); br+=uP[i].w*pow(.5+.5*cos(fase),9.)*exp(-s*1.3)*.9; }
  float g1=f-uT*.22/pow(max(r,.3),.5); vec2 q=vec2(cos(g1),sin(g1)); float t=fbm(vec3(q*2.2,lr*5.+uCapa))*.6+fbm(vec3(q*5.,lr*15.+uT*.02))*.4;
  float anillo=.86+.14*sin(lr*38.+t*2.); float a=uAl*d*(.25+1.1*t*t*2.)*anillo*(1.+br)*smoothstep(.12,.3,r)*smoothstep(42.,24.,r)*exp(-uCapa*uCapa*1.4)*mix(1.1,.6,smoothstep(0.,3.6,lr));
  vec3 c=mix(vec3(1.,.72,.42),mix(vec3(.72,.36,.24),vec3(.34,.27,.42),smoothstep(1.4,3.4,lr)),smoothstep(-1.,1.6,lr)); gl_FragColor=vec4(c*(.5+.8*t+br*.5),clamp(a,0.,.85)); }`;
const POLVO_V = /* glsl */`attribute vec4 aD;uniform float uT,uH,uAl,uPx;varying float vA;varying vec3 vC;${ESCALA}
void main(){ float r=aD.x,f=aD.y-uT*.5*pow(r,-1.5); vec3 p=vec3(r*cos(f),r*sin(f),r*uH*pow(r,.25)*aD.z); gl_Position=projectionMatrix*viewMatrix*vec4(lugar(p),1.); gl_PointSize=uPx*(.55+.8*aD.w); vA=uAl*(.3+.7*aD.w); vC=mix(vec3(1.,.7,.42),vec3(.6,.55,.75),smoothstep(2.,18.,r)); }`;
const PUNTO_F = /* glsl */`varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC,vA*smoothstep(.5,.2,d));}`;
const PEQ_V = /* glsl */`attribute vec4 aC;uniform float uPx;varying float vA;varying vec3 vC;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_PointSize=uPx;vC=aC.rgb;vA=aC.a;}`;

// En pantallas tactiles se dibujan menos pixeles, y aun menos si el aparato no llega a unos 30 cuadros por segundo
const TACTIL = matchMedia('(pointer:coarse)').matches;
export const nitidez = { max: TACTIL ? 1.5 : 2, n: 0, s: 0,
  mide(dt, aplica) { if (!TACTIL || dt <= 0 || dt >= 0.1 && !this.n) return; this.s += dt; if (++this.n < 45) return; const m = this.s / this.n; this.n = this.s = 0; if (m > 0.036 && this.max > 0.8) { this.max = Math.max(0.75, this.max * 0.8); aplica(); } } };
export const TIPOS = { roca: 0, tierra: 1, jupiter: 2, saturno: 3, hielo: 4 };
const SEG = 220, MAXP = 1400;

export function crearEscena(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); gl.toneMapping = THREE.NeutralToneMapping;
  const esc = new THREE.Scene(); esc.background = new THREE.Color('#08070a');
  const cam = new THREE.PerspectiveCamera(32, 1, 0.002, 200), INI = [0, 2.35, 3.35]; cam.position.set(...INI);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.minDistance = 0.03; ctl.maxDistance = 14; ctl.rotateSpeed = 0.7; ctl.zoomSpeed = 0.8;
  const U = { uEsc: { value: new THREE.Vector2(0.24, 0.4) }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uH: { value: 0.04 }, uAl: { value: 0 }, uPx: { value: 2 } };

  // --- orbitas: una sola cinta en la GPU, con uniformes distintos para cada orbita ---
  const go = new THREE.BufferGeometry(); { const p = [], ix = []; for (let i = 0; i <= SEG; i++) { const E = i / SEG * 2 * Math.PI; p.push(E, -1, E, 1); if (i < SEG) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); }
    go.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3)); go.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(p), 2)); go.setIndex(ix); }
  const piscina = []; let usadas = 0;
  const otraOrbita = () => { if (usadas === piscina.length) { const m = new THREE.ShaderMaterial({ vertexShader: ORBITA_V, fragmentShader: ORBITA_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uEsc: U.uEsc, uRes: U.uRes, uA: { value: new THREE.Vector4() }, uQ: { value: 0 }, uGr: { value: 1.5 }, uM: { value: 0 }, uCol: { value: new THREE.Color() }, uAl: { value: 1 }, uEst: { value: 0 }, uRaya: { value: 0 } } });
      const o = new THREE.Mesh(go, m); o.frustumCulled = false; esc.add(o); piscina.push(o); } const o = piscina[usadas++]; o.visible = true; return o; };

  // --- cuerpos ---
  const esfera = new THREE.SphereGeometry(1, 48, 32), cuerpos = new Map(); let nodo = 0;
  const matCuerpo = () => new THREE.ShaderMaterial({ vertexShader: PLANETA_V, fragmentShader: PLANETA_F, uniforms: { uC: { value: new THREE.Color() }, uTipo: { value: 0 }, uCalor: { value: 0 }, uT: U.uT, uS: { value: Math.random() * 20 } } });
  const anilloG = new THREE.RingGeometry(1.25, 2.25, 96, 1);
  const anilloM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying float r;void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float r;void main(){float x=(r-1.25);float a=.75*smoothstep(0.,.12,x)*smoothstep(1.,.92,x);a*=.65+.35*sin(r*46.)*sin(r*17.);a*=1.-.9*smoothstep(.04,.015,abs(r-1.96));gl_FragColor=vec4(vec3(.86,.76,.58)*(.7+.3*sin(r*11.)),a);}' });
  const cuerpo = (clave) => { let c = cuerpos.get(clave); if (!c) { c = new THREE.Mesh(esfera, matCuerpo()); c.rotation.z = 0.35; esc.add(c); cuerpos.set(clave, c); } return c; };
  const sol = new THREE.Mesh(esfera, new THREE.ShaderMaterial({ vertexShader: PLANETA_V, fragmentShader: SOL_F, uniforms: { uT: U.uT } })); esc.add(sol);
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,226,170,1)'); g.addColorStop(0.12, 'rgba(255,190,110,.5)'); g.addColorStop(0.35, 'rgba(255,140,70,.12)'); g.addColorStop(1, 'rgba(255,120,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const brillo = (col, op) => new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: col, opacity: op, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const corona = brillo('#ffffff', 0.8); esc.add(corona);
  const chispas = Array.from({ length: 10 }, () => { const s = brillo('#ffd9a0', 0); s.visible = false; s.edad = 9; esc.add(s); return s; }); let sig = 0;

  // --- cuerpos menores ---
  const pp = new Float32Array(3 * MAXP), pc = new Float32Array(4 * MAXP), gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pp, 3)); gp.setAttribute('aC', new THREE.BufferAttribute(pc, 4));
  const puntos = new THREE.Points(gp, new THREE.ShaderMaterial({ vertexShader: PEQ_V, fragmentShader: PUNTO_F, uniforms: { uPx: U.uPx }, transparent: true, depthWrite: false })); puntos.frustumCulled = false; esc.add(puntos);

  // --- gas y polvo del disco protoplanetario (recreacion guiada por los gigantes) ---
  const gas = new THREE.Group(); esc.add(gas); const uP = { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, gg = new THREE.RingGeometry(0.02, 1.35, 180, 60);
  for (const k of [-1.2, -0.6, 0, 0.6, 1.2]) { const m = new THREE.Mesh(gg, new THREE.ShaderMaterial({ vertexShader: GAS_V, fragmentShader: GAS_F, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uEsc: U.uEsc, uT: U.uT, uH: U.uH, uAl: U.uAl, uCapa: { value: k }, uP } })); m.frustumCulled = false; m.renderOrder = -2; gas.add(m); }
  { const n = 9000, d = new Float32Array(4 * n); for (let i = 0; i < n; i++) { const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random()); d.set([0.25 * Math.pow(140, Math.random()), 6.2832 * Math.random(), g(), Math.random() ** 3], 4 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: POLVO_V, fragmentShader: PUNTO_F, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; gas.add(m); }
  { // cielo de fondo, decorativo
    const n = 2600, p = new Float32Array(3 * n), c = new Float32Array(3 * n); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const u = 2 * az() - 1, f = 6.2832 * az(), q = Math.sqrt(1 - u * u), b = Math.pow(az(), 5) * 0.9 + 0.07, k = az(); p.set([80 * q * Math.cos(f), 80 * u, 80 * q * Math.sin(f)], 3 * i); c.set([b * (1 - 0.25 * k), b * 0.9, b * (0.7 + 0.3 * k)], 3 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); esc.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true }))); }

  const comp = new EffectComposer(gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  comp.addPass(new RenderPass(esc, cam)); comp.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.38, 0.5, 0.95)); comp.addPass(new OutputPass());
  let W = 4, H = 4, hueco = [0, 0, 0, 0], tamP = 1, sigue = null;
  const v3 = new THREE.Vector3(), an = new THREE.Vector3();

  // posicion en la escena de un cuerpo con elementos o=[a,h,k,p,q] y anomalia media M
  function sitio(o, M, fuera) {
    const [a, h, k, p, q] = o, e = Math.min(Math.hypot(h, k), 0.9999); let E = M + e * Math.sin(M); for (let i = 0; i < 12; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-7) break; }
    const cw = e > 1e-9 ? h / e : 1, sw = e > 1e-9 ? k / e : 0, x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), X = cw * x - sw * y, Y = sw * x + cw * y, c = Math.sqrt(Math.max(0, 1 - p * p - q * q));
    const px = X * (1 - 2 * q * q) + Y * 2 * p * q, py = X * 2 * p * q + Y * (1 - 2 * p * p), pz = (-X * q + Y * p) * 2 * c, r = Math.hypot(px, py, pz), s = U.uEsc.value.x * Math.pow(Math.max(r, 1e-4), U.uEsc.value.y - 1);
    fuera[0] = px * s; fuera[1] = pz * s; fuera[2] = -py * s; fuera[3] = E; return fuera; }

  return {
    U, cam, ctl, gl, sitio, cuerpos,
    tam(w, h, hu) { W = w; H = h; hueco = hu; const d = Math.min(devicePixelRatio || 1, nitidez.max); gl.setPixelRatio(d); gl.setSize(w, h, false); comp.setPixelRatio(d); comp.setSize(w, h); U.uRes.value.set(w * d / 2, h * d / 2).divideScalar(d); U.uPx.value = 2.2 * d;
      const [t, r, b, l] = hueco, aw = Math.max(w - l - r, 50), ah = Math.max(h - t - b, 50); cam.aspect = w / h; cam.fov = 2 * Math.atan(Math.tan(14.2 * Math.PI / 180) * h / Math.min(ah * 1.2, aw * 0.95)) * 180 / Math.PI; cam.setViewOffset(w, h, (r - l) / 2, (b - t) / 2, w, h); },
    escala(K, g, tp) { U.uEsc.value.set(K, g); tamP = tp; sol.scale.setScalar(0.014 * tp); corona.scale.setScalar(0.15 * tp); },
    empieza() { usadas = 0; nodo++; },
    orbita(o, E, col, al, gr, est = 0, raya = 0) { const m = otraOrbita().material.uniforms; m.uA.value.set(o[0], o[1], o[2], o[3]); m.uQ.value = o[4]; m.uM.value = E; m.uCol.value.set(col); m.uAl.value = al; m.uGr.value = gr; m.uEst.value = est; m.uRaya.value = raya; },
    planeta(clave, pos, rad, col, tipo, calor) { const c = cuerpo(clave); c.nodo = nodo; c.visible = true; c.position.set(pos[0], pos[1], pos[2]); c.scale.setScalar(rad * tamP); const u = c.material.uniforms; u.uC.value.set(col); u.uTipo.value = tipo; u.uCalor.value = calor; c.rotation.y = U.uT.value * (tipo > 1 ? 0.5 : 0.25);
      if (tipo === 3 && !c.children.length) { const a = new THREE.Mesh(anilloG, anilloM); a.rotation.x = Math.PI / 2; c.add(a); } if (c.children.length) c.children[0].visible = tipo === 3; },
    menores(n, pinta) { for (let i = 0; i < n && i < MAXP; i++) pinta(i, pp, pc); gp.setDrawRange(0, Math.min(n, MAXP)); gp.attributes.position.needsUpdate = gp.attributes.aC.needsUpdate = true; },
    termina() { for (let i = usadas; i < piscina.length; i++) piscina[i].visible = false; for (const [k, c] of cuerpos) if (c.nodo !== nodo) { if (k[0] === 'e') { esc.remove(c); c.material.dispose(); cuerpos.delete(k); } else c.visible = false; } },
    gas(al, gig) { U.uAl.value = al * 0.24; gas.visible = al > 0.003; for (let i = 0; i < 5; i++) { const g = gig[i]; if (g) uP.value[i].set(...g); else uP.value[i].x = 0; } },
    chispa(p, tam) { const s = chispas[sig++ % chispas.length]; s.position.set(p[0], p[1], p[2]); s.edad = 0; s.tam = tam; s.visible = true; },
    seguir(clave) { sigue = clave; const c = clave && cuerpos.get(clave); if (c && c.visible) { const d = cam.position.clone().sub(ctl.target).setLength(Math.max(c.scale.x * 9, 0.045)); ctl.target.copy(c.position); an.copy(c.position); cam.position.copy(c.position).add(d); } else sigue = null; },
    siguiendo: () => sigue,
    centra() { sigue = null; ctl.target.set(0, 0, 0); cam.position.set(...INI); },
    vista(x, y, z) { sigue = null; ctl.target.set(0, 0, 0); cam.position.set(x, y, z); },
    acerca(f) { cam.position.sub(ctl.target).multiplyScalar(f).clampLength(ctl.minDistance, ctl.maxDistance).add(ctl.target); },
    proyecta(p) { v3.set(p[0], p[1], p[2]).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H, v3.z]; },
    cuadro(t, dt) { U.uT.value = t; corona.quaternion.copy(cam.quaternion);
      if (sigue) { const c = cuerpos.get(sigue); if (c && c.visible) { v3.copy(c.position).sub(an); ctl.target.copy(c.position); cam.position.add(v3); an.copy(c.position); } else this.centra(); }
      for (const s of chispas) if (s.visible) { s.edad += dt; const k = s.edad / 1.1; if (k >= 1) { s.visible = false; continue; } s.scale.setScalar(s.tam * tamP * (0.4 + k)); s.material.opacity = (1 - k) ** 2 * 1.4; }
      ctl.update(); comp.render(); nitidez.mide(dt, () => this.tam(W, H, hueco)); },
  };
}
