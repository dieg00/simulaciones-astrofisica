/* Interfaz del simulador 3D. La fisica esta en motor.js y el dibujo de la estrella en escena.js. */
import{crearEscena,NP}from'./escena.js';
import{FASES,fases,epilogo,epilogoEnana,desempaqueta}from'./finales.js';
const $=i=>document.getElementById(i),css=getComputedStyle(document.documentElement);
const EL=['H','He','C','O','Ne','Si','Fe','n'],COL=Object.fromEntries([...EL,'N'].map(k=>[k,css.getPropertyValue('--'+k).trim()]));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),RG=EL.map(k=>rgb(COL[k]));
const es=(v,d=3)=>v===0?'0':v.toLocaleString('es-ES',{maximumSignificantDigits:d}),pc=v=>v<1e-6?'0 %':v<1e-4?'< 0,01 %':es(v*100,3)+' %';
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹',pot=n=>(n<0?'⁻':'')+String(Math.abs(n)).split('').map(c=>SUP[c]).join('');
const cien=(l)=>{let e=Math.floor(l),m=10**(l-e);if(m>9.995){m/=10;e++}return e>=-2&&e<4?es(10**l,3):es(m,3)+' × 10'+pot(e)};
const edad=a=>a<1e6?es(a/1e3,3)+' mil años':es(a/1e6,6)+' millones de años';
const tiempo=a=>a<.003?es(a*8766,2)+' horas':a<.2?es(a*365.25,3)+' días':a<2?es(a*12,2)+' meses':a<1e4?es(a,3)+' años':es(a/1e3,3)+' mil años';
const FIN={'enana-blanca':'Fin: enana blanca. Ya solo le queda enfriarse durante miles de millones de años.','enana-helio':'Fin: enana blanca de helio.','carbono-degenerado':'Fin del cálculo: núcleo de carbono y oxígeno degenerado.','carbono-descentrado':'Fin del cálculo: el carbono prende fuera del centro, en gas degenerado. El destino de estas estrellas (8 a 11 M☉) aún se discute.','carbono-agotado':'Calculada hasta agotar el carbono; lo que sigue hasta la supernova es aproximado.',neon:'Calculada hasta el neón; lo que sigue hasta la supernova es aproximado.','envoltura-inestable':'Calculada hasta que a la envoltura le quedan unas centésimas de masa solar y se vuelve inestable; lo que sigue hasta la enana blanca es aproximado.','no-converge':'El cálculo se detuvo aquí: el método dejó de converger. Lo dibujado es válido.',pasos:'Fin del cálculo: límite de pasos.',error:'El cálculo falló.'};
const cero={};const prepara=f=>{const n=f.q.length,z=cero[n]??=new Float32Array(n);f.av??=z;for(const j of[10,11,12])f.X[j]??=z;return f};
let F=[],i=0,esc='q',qs=.1,vivo=false,seguir=false,W=null,cab={},json={},raf=0,pl=0;

// ---- composicion -> color ----
const grupos=(f,k)=>{const X=f.X;return[X[0][k],X[1][k]+X[2][k],X[3][k]+X[4][k],X[6][k]+X[5][k]*.2,X[7][k]+X[8][k]+X[9][k],X[10][k],X[11][k],X[12][k]]};
const mezcla=(f,k)=>{const g=grupos(f,k);let s=0,c=[0,0,0];g.forEach((v,j)=>{const w=v**5;s+=w;for(let a=0;a<3;a++)c[a]+=w*RG[j][a]**2});return c.map(v=>Math.sqrt(v/s))};
const nuc=(f,k)=>f.pp[k]+f.cno[k]+f.he[k]+f.c[k]+f.av[k];
const calor=(e)=>{const t=Math.min(Math.max((Math.log10(e+1e-9)+1)/7,0),1);return[34+t*221,30+t**1.25*210,35+t**2*172]};
const pos=(f,k)=>esc==='q'?f.q[k]:esc==='x'?f.x[k]:Math.max(0,Math.log(f.x[k]/f.x[0])/Math.log(1/f.x[0]));
const indice=(f,fn,v)=>{let a=0,b=f.q.length-1;while(b-a>1){const m=a+b>>1;fn(m)<v?a=m:b=m}return v-fn(a)<fn(b)-v?a:b};
const aq=()=>indice(F[i],k=>F[i].q[k],qs);

// ---- capas: tramos con la misma composicion, transporte y combustible ----
const TODOS=[0,1,2,3,4,5,6,7],NOM=['hidrógeno','helio','carbono','oxígeno','neón y magnesio','silicio y azufre','hierro y níquel','neutrones'],COMB=['pp','cno','he','c','av'],NC={get av(){return{neon:'Ne',oxigeno:'O',silicio:'Si'}[F[i]?.fase]||''},pp:'H (cadena pp)',cno:'H (ciclo CNO)',he:'He',c:'C'};
function capas(f){
  const n=f.q.length,tot={},max={};let Q=0;
  for(const c of COMB){tot[c]=max[c]=0;for(let k=1;k<n;k++){tot[c]+=(f[c][k]+f[c][k-1])/2*(f.q[k]-f.q[k-1]);max[c]=Math.max(max[c],f[c][k])}Q+=tot[c]}
  const et=[];for(let k=0;k<n;k++){const g=grupos(f,k),o=[...TODOS].sort((a,b)=>g[b]-g[a]);let q='';let mj=0;for(const c of COMB)if(tot[c]>.01*Q&&f[c][k]>.05*max[c]&&f[c][k]>mj){q=c;mj=f[c][k]}
    et.push({d:o[0],s:g[o[1]]>.12?o[1]:-1,v:f.conv[k]?1:0,q})}
  const id=e=>e.d+'|'+e.v+'|'+e.q;let S=[];for(let k=0;k<n;k++){const u=S[S.length-1];if(u&&id(u.e)===id(et[k]))u.b=k;else S.push({a:k,b:k,e:et[k]})}
  const an=s=>f.q[Math.min(s.b+1,n-1)]-f.q[s.a];
  for(;;){let p=-1,m=1;S.forEach((s,j)=>{const w=an(s)*(s.e.q?12:1);if(w<m){m=w;p=j}});if(S.length<2||(m>.012&&S.length<=9))break;const v=p===0?1:p===S.length-1?p-1:(S[p-1].e.d===S[p].e.d?p-1:p+1);if(v<p)S[v].b=S[p].b;else S[v].a=S[p].a;S.splice(p,1);
    for(let j=S.length-1;j>0;j--)if(id(S[j].e)===id(S[j-1].e)){S[j-1].b=S[j].b;S.splice(j,1)}}
  for(const s of S){const m=s.a+s.b>>1,g=grupos(f,m),o=[...TODOS].sort((a,b)=>g[b]-g[a]);s.col=EL[o[0]];s.nom=NOM[o[0]]+(g[o[1]]>.1?(o[1]===0?' e ':' y ')+NOM[o[1]].replace(/ y .*/,''):'');s.nom=s.nom[0].toUpperCase()+s.nom.slice(1);s.k=m}
  return{S,tot,Q}
}

// ---- estrella 3D: del modelo calculado a texturas radiales ----
let E=null,corte=1,color='comp',mezE=1,escA='q',NUEV=true,neu=true,etq=[[],[]];
const lin=c=>c.map(v=>(v/255)**2.2),posE=(f,k,e)=>e==='q'?f.q[k]:e==='x'?f.x[k]:Math.max(0,Math.log(f.x[k]/f.x[0])/Math.log(1/f.x[0]));
const suave=t=>t*t*(3-2*t);
function posiciones(f){const t=suave(mezE);return Array.from(f.q,(_,k)=>t>=1?posE(f,k,esc):(1-t)*posE(f,k,escA)+t*posE(f,k,esc))}
const rampa=t=>{t=Math.min(Math.max(t,0),1);return[30+t*225,14+t**1.5*226,22+t**3*200]};
function colorDe(f,k,m){return color==='comp'?mezcla(f,k):color==='temp'?rampa((f.lT[k]-3.5)/5.6):rampa((f.lrho[k]+9)/15.5)}
let Pp=[];
function estrella(){
  if(!E)return;const f=F[i],P=Pp=posiciones(f),n=P.length,a=E.A.image.data,b=E.B.image.data;let em=1e-9;for(let k=0;k<n;k++)em=Math.max(em,nuc(f,k));const lm=Math.log10(em);
  const br=e=>Math.min(Math.max((Math.log10(e+1e-9)-lm+2.1)/2.1,0),1);let k=0;
  for(let j=0;j<NP;j++){const p=(j+.5)/NP;while(k<n-2&&P[k+1]<p)k++;const w=Math.min(Math.max((p-P[k])/(P[k+1]-P[k]+1e-12),0),1),c1=lin(colorDe(f,k)),c2=lin(colorDe(f,k+1));
    for(let q=0;q<3;q++)a[4*j+q]=c1[q]*(1-w)+c2[q]*w;a[4*j+3]=br(nuc(f,k)*(1-w)+nuc(f,k+1)*w);b[4*j]=(f.conv[k]?1-w:0)+(f.conv[k+1]?w:0);b[4*j+1]=0}
  // lineas en las fronteras de composicion y nucleo entero en el centro
  const T=tramos();for(const u of T.slice(0,-1)){const j=Math.round((P[u.b]+P[u.b+1])/2*NP);for(let d=-2;d<=2;d++)if(j+d>0&&j+d<NP)b[4*(j+d)+1]=Math.max(b[4*(j+d)+1],1-Math.abs(d)/3)}
  let cen=0;if(T.length>1){cen=Math.min((P[T[0].b]+P[T[0].b+1])/2,.6);if(cen<.035&&T.length>2)cen=Math.min((P[T[1].b]+P[T[1].b+1])/2,.6)}
  const ks=Math.max(1,indice(f,q=>P[q],cen)-1);E.nucleo(cen>.02?cen:0,lin(colorDe(f,ks>>1)),Math.pow(br(Math.max(nuc(f,ks),nuc(f,ks>>1))),1.6)*1.1,f.conv[ks>>1]?.5:0);
  // tamano real de las celdas de la superficie: unas 10 escalas de presion (Freytag y otros); se limita para poder verlas
  const g=27400*f.r.M/f.r.R**2,Hp=8.314e7*f.r.Teff/(1.3*g),cel=f.r.R*6.957e10/(10*Hp),con=f.conv[n-2]||f.conv[n-4]||f.conv[n-8]?1:0;
  E.superficie(f.r.Teff,con?Math.min(Math.max(cel*.32,2.6),26):9,con?1:.12);
  let s=0;const cdf=new Float32Array(NP);k=0;for(let j=0;j<NP;j++){const p=(j+.5)/NP;while(k<n-2&&P[k+1]<p)k++;const dq=(f.q[k+1]-f.q[k])/Math.max((P[k+1]-P[k])*NP,1);s+=(nuc(f,k)+f.enu[k]*3)*dq;cdf[j]=s}for(let j=0;j<NP;j++)cdf[j]/=s||1;E.neutrinos(neu?cdf:null);
  E.A.needsUpdate=E.B.needsUpdate=true;E.U.uSel.value=P[aq()];etiquetas(f,P,T);NUEV=true}
// tramos de igual composicion, del centro hacia fuera
function tramos(){const U=[];for(const s of[...C.S].reverse()){const u=U[U.length-1];if(u&&u.nom===s.nom)u.b=s.b;else U.push({a:s.a,b:s.b,nom:s.nom,col:s.col})}return U}
function etiquetas(f,P,T){
  const I=[],D=[],{tot,Q}=C;for(const u of T)I.push({r:((u.a?P[u.a]:0)+P[u.b])/2,t:u.nom,s:u.b===P.length-1?'hasta la superficie':'hasta el '+pc(f.q[u.b])+' de la masa'});
  for(const c of COMB)if(tot[c]>.01*Q){let m=0;for(let k=0;k<P.length;k++)if(f[c][k]>f[c][m])m=k;D.push({r:P[m],t:'Arde '+NC[c],s:pc(tot[c]/Q)+' de la energía nuclear'})}
  let mc=0,mk=-1,k0=-1;for(let k=0;k<=P.length;k++){if(k<P.length&&f.conv[k]){if(k0<0)k0=k}else if(k0>=0){const g=P[k-1]-P[k0];if(g>mc){mc=g;mk=(P[k-1]+P[k0])/2}k0=-1}}
  if(mc>.06)D.push({r:mk,t:'Zona convectiva',s:'el gas sube y baja'});
  etq=[I,D].map(L=>L.sort((a,b)=>b.r-a.r).slice(0,7));$('rot').innerHTML=etq.map((L,z)=>L.map(o=>`<div class="e${z}"><b>${o.t}</b><span>${o.s}</span></div>`).join('')).join('');
  $('lin').innerHTML=etq.flat().map(()=>'<line/><circle r="3.5"/>').join('');rotulos()}
// ---- tamano en pantalla: la camara no se mueve, la estrella crece o encoge ----
// Encuadre fijo por masa: radio maximo (en radios solares). En las vidas ya calculadas es el exacto; aqui, uno aproximado
const TOPE=[[.5,170],[1,214],[2,330],[3,480],[5,680],[8,800],[12,900],[15,1000],[20,1100],[25,1450],[40,1580]];
const marco=m=>{if(cab.tope)return cab.tope*1.04;let j=0;while(j<TOPE.length-2&&TOPE[j+1][0]<m)j++;const[a,b]=[TOPE[j],TOPE[j+1]],t=Math.log(m/a[0])/Math.log(b[0]/a[0]);return Math.exp(Math.log(a[1])+t*Math.log(b[1]/a[1]))*1.04};
let modo='comp3',tam=0;const POT=.4,escala=r=>modo==='igual'?1:(r/marco(cab.masa))**(modo==='real'?1:POT);
const AROS=[[1,'1 R☉, el Sol'],[3,'3 R☉'],[10,'10 R☉'],[30,'30 R☉'],[83,'Órbita de Mercurio'],[155,'Venus'],[215,'Órbita de la Tierra'],[328,'Marte'],[1118,'Órbita de Júpiter']];
function aros(){
  const f=F[i];if(modo==='igual'){$('aros').innerHTML='';return}
  const[cx,cy,rs]=E.silueta(tam),r0=F[0].r.R,q=[[],[]];let g='',n=0;
  const aro=(R,t,c)=>{const r=E.silueta(escala(R))[2];if(r<9||r>4e3)return;const nac=c==='nace';if(!nac&&r<rs*1.03)return;g+=`<circle class="${c}" cx="${cx}" cy="${cy}" r="${r}"/>`;
    const orden=nac?[1,0]:n++%2?[1,0]:[0,1];for(const z of orden){const y=z?cy+r+15:cy-r-6;if(q[z].every(v=>Math.abs(v-y)>17)&&(nac||r>rs+4)){q[z].push(y);g+=`<text class="${c}" x="${cx}" y="${y}">${t}</text>`;break}}};
  if(rs>=7&&(f.r.R/r0>1.04||f.r.R/r0<.96))aro(r0,'Al nacer: '+es(r0,2)+' R☉','nace');
  if(!f.r.sn)for(const[R,t]of AROS)if(R<marco(cab.masa)*1.25)aro(R,t,'');
  // si a escala real queda en un punto, se senala
  if(rs<7){const n=f.neg?'Agujero negro':f.X[12][0]>.5?'Estrella de neutrones':f.f==='enana'?'Enana blanca':'La estrella';g+=`<circle class="nace" cx="${cx}" cy="${cy}" r="16"/><text class="nace" x="${cx}" y="${cy+33}">${n}${modo==='real'?', a escala real':rs<1.5?', demasiado pequeña para verse':''}</text>`.replace('negro, demasiado pequeña','negro, demasiado pequeño')}
  $('aros').innerHTML=g}
function rotulos(){
  const c=E.cam.position,ds=[...$('rot').children],ls=[...$('lin').children];let q=0;const[x0,x1,y0,y1]=libre(),on=corte>0&&x1-x0>=640&&E.silueta(tam)[2]>24;
  etq.forEach((L,z)=>L.forEach((o,j)=>{const a=corte===2?(z?.75:2.4):.86,n=o.r*Math.cos(a),m=o.r*Math.sin(a),p=corte===2?[n,m,.003]:z?[n,m,.003]:[.003,m,n],ve=on&&(corte===2?c.z>.3:(z?c.z:c.x)>.25&&Math.min(c.x,c.y,c.z)>-.4);
    const d=ds[q],l=ls[2*q],k=ls[2*q+1];q++;const op=ve?1:0;d.style.opacity=l.style.opacity=k.style.opacity=op;if(!ve)return;
    const[X,Y]=E.proyecta(p),al=Math.min(58,(y1-y0-60)/Math.max(L.length,1)),yt=y0+36+j*al;d.style.transform=`translate(${z?x1-196:x0}px,${yt}px)`;
    const w=o.w??=d.firstChild.offsetWidth,xl=z?x1-w-8:x0+w+8;l.setAttribute('x1',xl);l.setAttribute('y1',yt+11);l.setAttribute('x2',X);l.setAttribute('y2',Y);k.setAttribute('cx',X);k.setAttribute('cy',Y)}))}
// movil: mismas piezas, recolocadas. La consulta es la misma que la de los estilos
const MOVIL=matchMedia('(max-width:700px),(pointer:coarse) and (max-height:500px)'),ancho=()=>innerWidth>=900&&!MOVIL.matches,apaisado=()=>MOVIL.matches&&innerWidth>innerHeight;
const visible=id=>{const e=$(id);return e.offsetParent!==null||getComputedStyle(e).display!=='none'};
function libre(){const p=visible('panel')&&ancho()?$('panel').offsetWidth+16:0,k=$('cajon').classList.contains('on')&&ancho()?$('cajon').offsetWidth:0;if(apaisado())return[24,$('abajo').offsetLeft-24,$('cab').offsetHeight,innerHeight];return[24,innerWidth-Math.max(p,k)-24,$('cab').offsetHeight,innerHeight-$('abajo').offsetHeight]}
function medida(){const cj=$('cajon').classList.contains('on')&&ancho()?$('cajon').offsetWidth:0;$('abajo').style.right=cj+'px';$('panel').style.bottom=$('abajo').offsetHeight+4+'px';const[,x1,y0,y1]=libre();E?.tam(innerWidth,innerHeight,[y0+6,innerWidth-x1-24,innerHeight-y1+6,0])}

// ---- mapa temporal ----
const kc=$('kip'),kb=document.createElement('canvas'),KY=150;let kn=0;
function columna(x,f,j){
  const im=x.createImageData(1,KY),n=f.q.length;let k=0;for(let y=0;y<KY;y++){const q=(y+.5)/KY;while(k<n-1&&f.q[k+1]<q)k++;let c=mezcla(f,k);const o=4*(KY-1-y);
    let e=nuc(f,k);for(let m=k;m>=0&&f.q[m]>q-1/KY;m--)e=Math.max(e,nuc(f,m));e=Math.min(Math.max((Math.log10(e+1e-9)-f._u)/2.2,0),1)*.9;
    const v=f.conv[k]&&(y+j*0)%5<1?.55:1;for(let a=0;a<3;a++)im.data[o+a]=(c[a]*(.8*v)*(1-e)+[255,240,207][a]*e);im.data[o+3]=255;if(f.r.apr&&(y+j*3)%12<2)for(let a=0;a<3;a++)im.data[o+a]=im.data[o+a]*.6+[226,77,139][a]*.4}
  x.putImageData(im,j,0)
}
function lienzo(c,h){const d=Math.min(devicePixelRatio||1,2),w=c.clientWidth;c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);return[x,w,h]}
const FR=40,FF=24; // altos de la franja del radio y de la de fases
function mapa(){
  if(kb.width<F.length||kn>F.length){const v=Math.max(512,F.length*2);kb.width=v;kb.height=KY;kn=0}
  const b=kb.getContext('2d');for(;kn<F.length;kn++){const f=F[kn];f._u=Math.log10(Math.max(f.r.L*1.93,1e-3))-.3;columna(b,f,kn)}
  const[x,w,h]=lienzo(kc,kc.clientHeight),H=h-24-FR-FF,n=F.length;x.imageSmoothingEnabled=false;
  { const l=F.map(f=>Math.log(Math.max(f.r.R,.008))),a=Math.min(...l),b=Math.max(...l,a+.3),yy=v=>FR-6-(v-a)/(b-a)*(FR-12);x.beginPath();x.moveTo(0,FR);l.forEach((v,j)=>x.lineTo((j+.5)/n*w,yy(v)));x.lineTo(w,FR);x.fillStyle='rgba(255,240,207,.16)';x.fill();
    x.beginPath();l.forEach((v,j)=>x.lineTo((j+.5)/n*w,yy(v)));x.strokeStyle='#fff0cf';x.lineWidth=1.8;x.stroke();x.font='13px Archivo,system-ui';x.fillStyle='#f3eeea';x.textAlign='left';x.fillText('Radio',4,13);
    x.beginPath();x.arc((i+.5)/n*w,yy(l[i]),4.5,0,7);x.fillStyle='#fff0cf';x.fill()}
  { // fases de la vida; con rayas, lo aproximado
    let a=0;x.font='12.5px Archivo,system-ui';x.textAlign='center';for(let j=1;j<=n;j++)if(j===n||F[j].f!==F[a].f){const X=a/n*w,W=(j-a)/n*w,ap=F[a].r.apr,on=i>=a&&i<j;x.fillStyle=on?'#fff0cf':ap?'#3a2430':'#2b272c';x.fillRect(X+.5,FR,W-1,FF-3);
      if(ap&&!on){x.save();x.beginPath();x.rect(X+.5,FR,W-1,FF-3);x.clip();x.strokeStyle='rgba(226,77,139,.45)';x.lineWidth=1.5;x.beginPath();for(let q=X-FF;q<X+W;q+=7){x.moveTo(q,FR+FF);x.lineTo(q+FF,FR)}x.stroke();x.restore()}
      const t=FASES[F[a].f][0],c=[t,t.replace(/ \(.*| planetaria| principal|Quema de |Segunda /g,'').replace(/^./,m=>m.toUpperCase())].find(v=>x.measureText(v).width<W-8);if(c){x.fillStyle=on?'#131114':'#f3eeea';x.fillText(c,X+W/2,FR+15)}a=j}}
  x.translate(0,FR+FF);x.drawImage(kb,0,0,n,KY,0,0,w,H);
  x.font='13px Archivo,system-ui';x.fillStyle='#b9b0ae';const nt=Math.max(2,Math.floor(w/150));
  for(let t=0;t<=nt;t++){const j=Math.round(t*(n-1)/nt),X=t/nt*w;x.textAlign=t===0?'left':t===nt?'right':'center';x.fillText(es(F[j].r.edad/1e6,5)+' Ma',X,h-FR-FF-5)}
  const X=(i+.5)/n*w;x.fillStyle='#131114';x.fillRect(X-3,0,6,H);x.fillStyle='#fff0cf';x.fillRect(X-1.5,0,3,H);
  const Y=H*(1-F[i].q[aq()]);x.beginPath();x.arc(X,Math.min(Math.max(Y,6),H-6),6,0,7);x.fill();x.strokeStyle='#131114';x.lineWidth=2;x.stroke();
  kc.setAttribute('aria-valuemax',n-1);kc.setAttribute('aria-valuenow',i);kc.setAttribute('aria-valuetext',edad(F[i].r.edad))
}

// ---- graficas ----
function ejes(s,o){const w=s.clientWidth,h=s.clientHeight,m={l:46,r:o.r??14,t:10,b:36},X=v=>m.l+(v-o.x[0])/(o.x[1]-o.x[0])*(w-m.l-m.r),Y=v=>h-m.b-(v-o.y[0])/(o.y[1]-o.y[0])*(h-m.t-m.b);
  let g='';for(const[v,t]of o.ty)g+=`<line x1="${m.l}" x2="${w-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2c282d"/><text x="${m.l-7}" y="${Y(v)+4}" text-anchor="end">${t}</text>`;
  for(const[v,t]of o.tx)g+=`<text x="${X(v)}" y="${h-m.b+17}" text-anchor="middle">${t}</text>`;
  g+=`<text x="${(m.l+w-m.r)/2}" y="${h-2}" text-anchor="middle">${o.nx}</text>`;return{g,X,Y,w,h,m}}
const tq=[[0,'0'],[.2,'0,2'],[.4,'0,4'],[.6,'0,6'],[.8,'0,8'],[1,'1']];
function perfil(s,ser,y,ty){
  const f=F[i],a=ejes(s,{x:[0,1],y,ty,tx:tq,nx:'Masa encerrada (fracción)',r:38}),k=aq();let g=a.g;const et=[];
  for(const[n,c,v]of ser){let d='',on=false,mx=-99,mi=0;for(let j=0;j<f.q.length;j++){const u=v(j);if(u<y[0]){on=false;continue}d+=(on?'L':'M')+a.X(f.q[j]).toFixed(1)+' '+a.Y(Math.min(u,y[1])).toFixed(1);on=true;if(u>mx){mx=u;mi=j}}
    if(!d)continue;g+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;const uf=v(f.q.length-1),fin=uf>=y[0];et.push({y:fin?a.Y(uf):a.Y(Math.min(mx,y[1]))-7,x:fin?a.w-a.m.r+5:Math.min(a.X(f.q[mi])+6,a.w-60),n,c,fin})
    const u=v(k);if(u>=y[0])g+=`<circle cx="${a.X(f.q[k])}" cy="${a.Y(Math.min(u,y[1]))}" r="4.5" fill="${c}" stroke="#131114" stroke-width="2"/>`}
  for(const L of[et.filter(e=>e.fin),et.filter(e=>!e.fin)]){L.sort((p,q)=>p.y-q.y);for(let j=1;j<L.length;j++)if((L[j].fin||Math.abs(L[j].x-L[j-1].x)<90)&&L[j].y-L[j-1].y<15)L[j].y=L[j-1].y+15;const ex=L.length&&L[L.length-1].fin?L[L.length-1].y-(a.h-a.m.b):0;if(ex>0)L.forEach(e=>e.y-=ex)}
  for(const e of et)g+=`<rect x="${e.fin?e.x:e.x-2}" y="${e.y-4}" width="${e.fin?0:9}" height="9" rx="2" fill="${e.c}"/><text x="${e.fin?e.x:e.x+11}" y="${e.y+5}" style="fill:#f3eeea;paint-order:stroke;stroke:#131114;stroke-width:3px">${e.n}</text>`;
  g+=`<line x1="${a.X(f.q[k])}" x2="${a.X(f.q[k])}" y1="${a.m.t}" y2="${a.h-a.m.b}" stroke="#fff0cf" stroke-width="1"/>`;s.innerHTML=g;s._a=a}
function traza(s,fx,fy,o){
  const xs=F.map(fx),ys=F.map(fy),lim=(a,p)=>{const l=Math.min(...a),h=Math.max(...a),d=Math.max((h-l)*.08,p);return[l-d,h+d]};let x=lim(xs,.06),y=lim(ys,.12);if(o.inv)x=[x[1],x[0]];
  const tk=(r,c)=>{const l=Math.min(...r),h=Math.max(...r),L=[];for(const v of c)if(v>=l&&v<=h)L.push(v);return L};
  let ty=tk(y,Array.from({length:40},(_,j)=>j-15));const st=Math.ceil(ty.length/6);ty=ty.filter((v,j)=>j%st===0);if(ty.length<2){const d=(y[1]-y[0])/4;ty=[1,2,3].map(j=>y[0]+j*d)}
  const a=ejes(s,{x,y,nx:o.nx,ty:ty.map(v=>[v,Number.isInteger(v)?(v>=-1&&v<4?es(10**v,3):'10'+pot(v)):es(10**v,2)]),tx:tk(x,o.tx).map(v=>[v,o.fx(v)])});
  const p=(j)=>a.X(xs[j]).toFixed(1)+' '+a.Y(ys[j]).toFixed(1);let d=(n)=>{let q='';for(let j=0;j<n;j++)q+=(j?'L':'M')+p(j);return q};
  s.innerHTML=a.g+`<path d="${d(F.length)}" fill="none" stroke="#6d646c" stroke-width="2"/><path d="${d(i+1)}" fill="none" stroke="#fff0cf" stroke-width="2"/><circle cx="${a.X(xs[i])}" cy="${a.Y(ys[i])}" r="6" fill="#fff0cf" stroke="#131114" stroke-width="2"/>`;s._p=xs.map((v,j)=>[a.X(v),a.Y(ys[j])])}
function graficas(){
  const f=F[i],l=a=>k=>Math.log10(Math.max(a[k],1e-30)),X=f.X;
  perfil($('gX'),[['H',COL.H,l(X[0])],['He',COL.He,l(X[2])],['C',COL.C,l(X[3])],['N',COL.N,l(X[5])],['O',COL.O,l(X[6])],['Ne',COL.Ne,l(X[7])],['Si',COL.Si,l(X[10])],['Fe',COL.Fe,l(X[11])]],[-4,0],[[0,'1'],[-1,'0,1'],[-2,'0,01'],[-3,'10⁻³'],[-4,'10⁻⁴']]);
  let m=1;for(let k=0;k<f.q.length;k++)m=Math.max(m,nuc(f,k));const t=Math.ceil(Math.log10(m)+.15),y0=t-7;
  perfil($('gE'),[['H, pp',COL.H,l(f.pp)],['H, CNO',COL.N,l(f.cno)],['He',COL.He,l(f.he)],['C',COL.C,l(f.c)],['Ne, O, Si',COL.Si,l(f.av)]],[y0,t],Array.from({length:8},(_,j)=>[y0+j,'10'+pot(y0+j)]).filter((_,j)=>j%2===1));
  const lt=[3e6,1e7,3e7,1e8,3e8,1e9,3e9].map(Math.log10);
  traza($('gC'),q=>Math.log10(q.r.Tc),q=>Math.log10(q.r.rhoc),{nx:'Temperatura central (MK); en vertical, densidad (g/cm³)',tx:lt,fx:v=>es(10**(v-6),2)});
  traza($('gH'),q=>Math.log10(q.r.Teff),q=>Math.log10(q.r.L),{nx:'Temperatura superficial (K), decreciente',tx:[3500,7000,15000,30000,60000,120000].map(Math.log10),fx:v=>es(10**v,2),inv:true})}

// ---- lectura en el punto elegido ----
const ISO=[['H',0,'H'],['He',2,'He'],['C',3,'C'],['N',5,'N'],['O',6,'O'],['²⁰Ne',7,'Ne'],['²²Ne',8,'Ne'],['²⁴Mg',9,'Ne'],['Si, S',10,'Si'],['Fe, Ni',11,'Fe'],['neutr.',12,'n']];
function lectura(){
  const f=F[i],k=aq(),e=nuc(f,k);$('profO').value='m/M = '+es(f.q[k],3);
  $('lect').innerHTML=[['Temperatura',cien(f.lT[k])+' K'],['Densidad',cien(f.lrho[k])+' g/cm³'],['Presión',cien(f.lP[k])+' dyn/cm²'],['Radio',es(f.x[k]*f.r.R,3)+' R☉'],['Luminosidad que la cruza',cien(Math.log10(Math.max(Math.abs(f.L[k]),1e-9))).replace(/^/,f.L[k]<0?'−':'')+' L☉'],['Opacidad',cien(f.lkap[k])+' cm²/g'],['Transporte',f.conv[k]===2?'mezcla sobre el núcleo':f.conv[k]?'convección':'radiación']].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('comp').innerHTML=ISO.filter(q=>f.X[12][k]>.5?q[1]===12:q[1]<10||(f.r.apr&&f.X[q[1]][k]>1e-4)).map(([n,j,c])=>`<i><span>${n}</span><b style="width:${Math.max(f.X[j][k]*100,.3)}%;background:${COL[c]}"></b><span>${pc(f.X[j][k])}</span></i>`).join('');
  let t='Aquí no hay reacciones nucleares apreciables.';if(e>.01){const R=[['pp','4 protones acaban en un núcleo de helio por la cadena pp.'],['cno','4 protones acaban en helio con C, N y O como catalizadores; casi todo el C se convierte en N.'],['he','3 núcleos de helio forman carbono, y parte del carbono captura otro helio y pasa a oxígeno.'],['c','2 núcleos de carbono forman neón, y las partículas alfa liberadas las capturan el oxígeno y el neón.'],['av',{neon:'Los fotones rompen núcleos de neón; las partículas alfa liberadas convierten otros en magnesio.',oxigeno:'2 núcleos de oxígeno forman silicio y azufre.',silicio:'El silicio captura partículas alfa hasta llegar a níquel y hierro, que ya no dan energía.'}[f.fase]||'']].sort((a,b)=>f[b[0]][k]-f[a[0]][k])[0];t=R[1]+' Se liberan '+cien(Math.log10(e))+' erg/g/s.'}
  if(f.enu[k]>Math.max(e*.2,10))t+=' Los neutrinos se llevan '+cien(Math.log10(f.enu[k]))+' erg/g/s.';$('reac').textContent=t;
  document.querySelectorAll('#capas tbody tr').forEach((r,j)=>r.classList.toggle('on',C.S[j]&&k>=C.S[j].a&&k<=C.S[j].b))}
let C={S:[]};
function tabla(){const f=F[i];C=capas(f);$('capas').tBodies[0].innerHTML=C.S.map((s,j)=>{const u=f.q.length-1,a=s.a?(f.q[s.a]+f.q[s.a-1])/2:0,b=s.b===u?1:(f.q[s.b]+f.q[s.b+1])/2,ta=10**(f.lT[s.a]-6),tb=10**(f.lT[s.b]-6);return`<tr data-j="${j}"><td><button><i style="background:${COL[s.col]}"></i>${s.nom}</button></td><td>${es(a,3)} a ${es(b,3)}</td><td class="op">${es(ta,3)} a ${es(tb,2)}</td><td>${s.e.v?'Convección':'Radiación'}</td><td>${s.e.q?NC[s.e.q]:'—'}</td></tr>`}).reverse().join('');
  C.S.reverse();C.S=C.S}
$('capas').tBodies[0].addEventListener('click',e=>{const r=e.target.closest('tr');if(!r)return;const s=C.S[[...r.parentNode.children].indexOf(r)];fijaQ(F[i].q[s.k])});

function pinta(){raf=0;if(!F.length)return;const f=F[i],r=f.r;
  $('estado').textContent=(vivo&&seguir?'Calculando: ':'')+`${es(cab.masa,3)} M☉ al nacer · ${r.edad<1e3?'recién nacida':edad(r.edad)}${r.resta>0?` · faltan ${tiempo(r.resta)} para el colapso`:r.sn?` · ${tiempo(r.sn/365.25)} después del colapso`:''}`;
  $('fase').innerHTML=`<b>${FASES[f.f][0]}</b> ${FASES[f.f][1]}`;$('sello').textContent=r.apr?'Aproximado, no calculado':f.neb<3e4?'Calculado; el dibujo del gas es ilustrativo':'Calculado';$('sello').className=r.apr?'ap':'';
  const km=r.R*695700,cr=r.R/F[0].r.R,com=AROS.filter(a=>a[0]>=83&&a[0]<r.R).map(a=>a[1].replace(/Órbita de (la )?/,''));
  $('radio').textContent=`Radio: ${r.R<.05?es(km,3)+' km'+(r.R>.003?`, ${es(km/6371,2)} veces la Tierra`:''):es(r.R,3)+' R☉'}`+(r.R>=.05&&(cr>1.04||cr<.96)?`, ${es(cr,cr<10?2:3)} veces el de su nacimiento`:'')+(com.length?`. Llegaría más allá de la órbita de ${com[com.length-1]==='Tierra'?'la Tierra':com[com.length-1]}`:'');
  $('cifras').textContent=`${cien(Math.log10(r.L))} L☉${r.sn?' (la explosión)':''} · `+(f.neg?'':`${Math.round(r.Teff).toLocaleString('es-ES')} K en la superficie · `)+`${es(r.M,3)} M☉ ahora`;
  tabla();estrella();mapa();if($('cajon').classList.contains('on'))graficas();lectura()}
const pide=()=>{raf||=requestAnimationFrame(pinta)};
function ve(j,u){i=Math.min(Math.max(j,0),F.length-1);if(u)seguir=false;pide()}
function fijaQ(q){qs=Math.min(Math.max(q,0),1);$('prof').value=Math.round(qs*1000);if(F.length){lectura();if(E&&Pp.length)E.U.uSel.value=Pp[aq()];mapa();if($('cajon').classList.contains('on')&&!$('t-graf').hidden)graficas()}}

// ---- mandos ----
$('prof').oninput=e=>fijaQ(e.target.value/1000);
const kt=e=>{const b=kc.getBoundingClientRect();ve(Math.floor((e.clientX-b.left)/b.width*F.length),1);const y=1-(e.clientY-b.top-FR-FF)/(b.height-24-FR-FF);if(y>=0&&y<=1)qs=Math.min(y,1),$('prof').value=qs*1000};
kc.addEventListener('pointerdown',e=>{kc.setPointerCapture(e.pointerId);para();kt(e)});kc.addEventListener('pointermove',e=>{if(e.buttons)kt(e)});
kc.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:20,PageDown:-20}[e.key];if(d||e.key==='Home'||e.key==='End'){e.preventDefault();para();ve(e.key==='Home'?0:e.key==='End'?1e9:i+d,1)}});
$('ant').onclick=()=>{para();ve(i-1,1)};$('sig').onclick=()=>{para();ve(i+1,1)};
function para(){clearInterval(pl);pl=0;$('play').setAttribute('aria-pressed',false);$('play').textContent='Reproducir'}
$('play').onclick=()=>{if(pl)return para();if(i>=F.length-1)i=0;seguir=false;$('play').setAttribute('aria-pressed',true);$('play').textContent='Pausa';pl=setInterval(()=>{if(i>=F.length-1){if(!vivo)para();return}ve(i+1)},Math.max(30,(cab.masa<8?40000:26000)/Math.max(F.length,130)))};
const grupo=(id,ini,fn)=>{const b=[...$(id).querySelectorAll('button')],p=v=>{b.forEach(e=>e.setAttribute('aria-pressed',e.dataset.v===String(v)));fn(v)};b.forEach(e=>e.onclick=()=>p(e.dataset.v));p(ini);return p};
// panel lateral con pestanas
function abre(t){const on=!!t;$('cajon').classList.toggle('on',on);$('cajon').inert=!on;for(const n of['calc','graf','capas','real']){$('t-'+n).hidden=n!==t;$('p-'+n).setAttribute('aria-pressed',n===t)}medida();if(on)pide()}
for(const n of['calc','graf','capas','real'])$('p-'+n).onclick=()=>abre($('p-'+n).getAttribute('aria-pressed')==='true'?'':n);$('cierra').onclick=()=>abre('');
const casa=[],lleva=l=>l.forEach(([e,d,r])=>{casa.push([e,e.parentNode,e.nextSibling]);d.insertBefore(e,r||null)}),vuelve=()=>{while(casa.length){const[e,p,s]=casa.pop();p.insertBefore(e,s)}};
function hoja(h){const c=$('abajo').classList;for(const n of['vista','datos']){const on=n===h&&!c.contains(n);c.toggle(n,on);$('p-'+n).setAttribute('aria-pressed',on)}medida();pide()}
for(const n of['vista','datos'])$('p-'+n).onclick=()=>hoja(n);
function coloca(){vuelve();if(MOVIL.matches)lleva([[$('panel'),$('abajo')],[document.querySelector('#cab nav'),$('abajo')],[$('cifras'),$('panel'),$('panel').firstChild]]);hoja('')}
MOVIL.addEventListener('change',coloca);addEventListener('keydown',e=>{if(e.key==='Escape')abre('')});
for(const s of['gX','gE']){const m=e=>{const a=$(s)._a;if(!a)return;const q=(e.clientX-$(s).getBoundingClientRect().left-a.m.l)/(a.w-a.m.l-a.m.r);if(q>=0&&q<=1)fijaQ(q)};$(s).addEventListener('pointermove',m);$(s).addEventListener('pointerdown',m)}
for(const s of['gC','gH'])$(s).addEventListener('pointerdown',e=>{const b=$(s).getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let m=1e9,k=0;($(s)._p||[]).forEach(([a,c],j)=>{const d=(a-x)**2+(c-y)**2;if(d<m){m=d;k=j}});para();ve(k,1)});

const masa=()=>10**($('masa').value/1000),HE={'001':.246,'004':.252,'010':.264,'018':.278,'030':.303};
function salidas(){$('masaO').value=es(masa(),3)+' M☉';$('helioO').value=es(+$('helio').value,3);$('alfaO').value=es(+$('alfa').value,4)+' Hp';$('overO').value=es(+$('over').value,2)+' Hp'}
const ov=m=>m>=1.6?.1:m<=1.1?0:.2*(m-1.1);
const pon=o=>{$('masa').value=Math.round(Math.log10(o.masa)*1000);$('helio').value=o.Y;$('alfa').value=o.alfa;$('over').value=o.over;$('metal').value=o.met;salidas()};
for(const s of['masa','helio','alfa','over'])$(s).addEventListener('input',()=>{if(s==='masa')$('over').value=ov(masa());salidas()});
$('metal').addEventListener('change',()=>{$('helio').value=HE[$('metal').value];salidas()});
const sol=m=>({masa:m,Y:.278,alfa:2.065,over:ov(m),met:'018'});
$('vidas').insertAdjacentHTML('beforeend',[...document.querySelectorAll('script[id^=vida_]')].map(e=>e.id.slice(5)).map(m=>`<button data-v="${m}" aria-pressed="false">${m==='1'?'Sol':m+' M☉'}</button>`).join(''));
$('vidas').onclick=e=>{const b=e.target.closest('button');if(b)abreVida(b.dataset.v)};
const embebido=async id=>json[id]??=JSON.parse($(id).textContent),trae=u=>embebido(u.replace('datos/','').replace('.json',''));
const urlTrabajador=URL.createObjectURL(new Blob([$('motor').textContent,'\n',$('trabajador').textContent.replace("importScripts('motor.js');",'')],{type:'text/javascript'}));
// vidas completas ya calculadas con este mismo codigo, guardadas en el archivo
const guardadas={};
const INEST='envoltura-inestable';
const carga=m=>guardadas[m]??=(async()=>{const b=Uint8Array.from(atob($('vida_'+m).textContent.trim()),c=>c.charCodeAt(0)),v=desempaqueta(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    v.fotos.forEach(prepara);v.fotos=fases(v.fin===INEST?epilogoEnana(v.fotos,v,(await carga('3')).fotos):epilogo(v.fotos,v),v);v.fotos.forEach(prepara);v.tope=Math.max(...v.fotos.map(f=>f.r.R));return v})();
async function abreVida(m){
  fuera('');para();const e=await carga(m);
  F=e.fotos;cab=e;kn=1e9;i=m==='1'?Math.max(F.findIndex(f=>f.r.edad>=4.57e9*(1-1e-6)),0):0;pon({...sol(e.masa),Y:e.Y,alfa:e.alfa,over:e.over});marca(m);
  $('calc').textContent=m==='1'?'Estás viendo el Sol de hoy.':'';pide()}
const marca=m=>document.querySelectorAll('#vidas button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===m));
function fuera(t){vivo=false;pide();W?.terminate();W=null;$('parar').hidden=true;$('calc').textContent=t}
async function calcula(){
  fuera('Preparando los datos…');para();const met=$('metal').value,p={masa:+masa().toFixed(4),Y:+$('helio').value,alfa:+$('alfa').value,over:+$('over').value};
  try{[p.nuclear,p.opacidad,p.semillas]=await Promise.all(['datos/nuclear.json',`datos/opacidad_z${met}.json`,'datos/semillas.json'].map(trae));
    W=new Worker(urlTrabajador)}catch(e){return fuera('No se pudieron cargar los datos del modelo.')}
  let nuevo=true;vivo=true;seguir=true;$('parar').hidden=false;$('calc').textContent='Resolviendo la estrella inicial…';const w=W;
  w.onerror=()=>fuera(FIN.error);
  w.onmessage=async e=>{if(w!==W)return;const d=e.data;if(d.foto){if(nuevo){F=[];kn=1e9;i=0;cab={...p,Z:p.opacidad.Z};marca('');nuevo=false}F.push(prepara(d.foto));fases(F,cab);if(seguir)i=F.length-1;
      $('calc').textContent=`Calculando: ${F.length} instantáneas, ${edad(d.foto.r.edad)}`;pide()}
    else if(d.edad)$('calc').textContent=`Calculando: ${F.length} instantáneas, paso ${d.paso}, ${edad(d.edad)}`;
    else{if(d.fin===INEST){const v3=await carga('3');if(w!==W)return;F=epilogoEnana(F,cab,v3.fotos);F.forEach(prepara);fases(F,cab)}
      if(d.fin==='carbono-agotado'||d.fin==='neon'){F=epilogo(F,cab);F.forEach(prepara);fases(F,cab)}fuera((FIN[d.fin]||'')+(d.seg?` ${F.length} modelos en ${es(d.seg/60,2)} min.`:''))}};
  w.postMessage(p)}
$('ir').onclick=()=>{calcula();abre('')};$('parar').onclick=()=>fuera('Parado. Puedes explorar lo ya calculado.');

$('claves').innerHTML=[['H','Hidrógeno'],['He','Helio'],['C','Carbono'],['O','Oxígeno'],['Ne','Neón y magnesio'],['Si','Silicio y azufre'],['Fe','Hierro y níquel']].map(([k,t])=>`<span><i style="background:${COL[k]}"></i>${t}</span>`).join('')+'<span><i style="background:#fff0cf"></i>Quema nuclear</span><span><i style="background:repeating-linear-gradient(#8d8488 0 2px,#3a353b 2px 4px)"></i>Convección (rayado)</span>';
const quieto=matchMedia('(prefers-reduced-motion:reduce)'),lz=$('lienzo');
try{E=crearEscena(lz)}catch(e){$('sin').hidden=false}
if(E){
  // se distingue arrastrar (girar la estrella) de un clic (elegir profundidad)
  let px=0,py=0;lz.addEventListener('pointerdown',e=>{px=e.clientX;py=e.clientY});
  lz.addEventListener('pointerup',e=>{if(Math.hypot(e.clientX-px,e.clientY-py)<5&&F.length){const r=E.radioEn(e.clientX,e.clientY);if(r>=0&&MOVIL.matches&&!$('abajo').classList.contains('datos'))hoja('datos');if(r>=0)fijaQ(F[i].q[indice(F[i],k=>Pp[k],r)])}});
  $('mas').onclick=()=>E.acerca(.8);$('menos').onclick=()=>E.acerca(1.25);$('centra').onclick=()=>{E.vista(2.75,1.95,3.35);E.girar(!quieto.matches)};
  E.girar(!quieto.matches);
  grupo('g-corte',1,v=>{corte=+v;E.corte(corte);if(corte===2)E.vista(1.1,.8,4.6);pide()});
}
grupo('g-tam','comp3',v=>{modo=v;pide()});grupo('g-esc','q',v=>{escA=esc;esc=v;mezE=quieto.matches||!F.length?1:0;pide()});grupo('g-col','comp',v=>{color=v;$('claves').hidden=v!=='comp';$('rampa').hidden=v==='comp';$('rampa').lastElementChild.textContent=v==='temp'?'1000 MK':'3 × 10⁶ g/cm³';$('rampa').firstElementChild.textContent=v==='temp'?'3000 K':'10⁻⁹ g/cm³';pide()});
$('neu').onclick=()=>{neu=!neu;$('neu').setAttribute('aria-pressed',neu);pide()};
// el gas expulsado sale del encuadre enseguida (la nebulosa mide billones de km): se dibuja mucho mas pequeno
let gr=0,go=0;function gas(dt){
  const f=F[i],r=f.r,S=modo==='igual'?1.15:escala(cab.tope||marco(cab.masa)/1.04);let t='',R=0,o=0;
  if(r.sn){const u=Math.log(1+r.sn)/Math.log(1+900);t='supernova';R=S*(.95+2.6*u);o=r.sn<1?.7:.62*(1-u)**1.3+.07}
  else if(f.neb>=0){const u=Math.min(Math.log(1+f.neb/300)/Math.log(1+4e4/300),1.2);t='planetaria';R=S*(.8+1.1*u);o=Math.min(1,.15+f.neb/400)*.3*Math.max(0,1-Math.max(0,u-.55)/.5)}
  const k=quieto.matches||!gr?1:1-Math.exp(-dt*7);if(t){gr+=(R-gr)*k;go+=(o-go)*k}else{gr=0;go=0}E.gas(t,gr,go)}
let t0=0,t1=0;function bucle(ms){requestAnimationFrame(bucle);if(!E||document.hidden)return;const dt=Math.min((ms-t1)/1000,.1);t1=ms;t0+=quieto.matches?0:dt;if(F.length){const o=escala(F[i].r.R);tam=!tam||quieto.matches?o:tam*Math.exp(Math.log(o/tam)*(1-Math.exp(-dt*9)));E.escala(tam);gas(dt)}if(mezE<1){mezE=Math.min(1,mezE+dt/1.1);if(F.length)estrella()}E.cuadro(t0,quieto.matches?0:dt);if(F.length){aros();rotulos()}}
addEventListener('resize',()=>{medida();pide()});document.fonts?.ready.then(()=>{medida();pide()});
$('prof').value=qs*1000;abre('');coloca();medida();abreVida('1').then(()=>{medida();pide();requestAnimationFrame(bucle)}).catch(()=>{$('estado').textContent='No se pudieron abrir las vidas guardadas: actualiza el navegador.'});
window.__app={tam:()=>[tam,E.cam.position.length(),E.cam.fov,...E.silueta(tam)],ir:n=>ve(n,1),n:()=>F.length,E:()=>E};
