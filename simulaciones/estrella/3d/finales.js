/* Lo que motor.js no resuelve: nombres de las fases y final aproximado de las estrellas masivas.
   Todo lo que sale de aqui y no del calculo lleva r.apr = true, y la pagina lo marca. */
export const FASES={
  secuencia:['Secuencia principal','quema hidrógeno en el núcleo'],subgigante:['Subgigante','núcleo de helio inerte; el hidrógeno arde en una capa'],
  gigante:['Gigante roja','el núcleo de helio se contrae y la envoltura se hincha'],destello:['Destello de helio','el helio prende de golpe en el núcleo degenerado'],
  helio:['Quema de helio','quema helio en el núcleo'],agb:['Segunda gigante roja (AGB)','arden una capa de helio y otra de hidrógeno'],
  super:['Supergigante','núcleo de carbono y oxígeno; el helio arde en una capa'],postagb:['Nebulosa planetaria','ha perdido la envoltura y el núcleo caliente queda al descubierto'],
  enana:['Enana blanca','sin combustible: solo se enfría'],carbono:['Quema de carbono','quema carbono'],
  neon:['Quema de neón','quema neón en el núcleo'],oxigeno:['Quema de oxígeno','quema oxígeno en el núcleo'],silicio:['Quema de silicio','el silicio acaba en un núcleo de hierro'],
  colapso:['Colapso','el núcleo de hierro se hunde en menos de un segundo'],supernova:['Supernova','la envoltura sale despedida'],neutrones:['Estrella de neutrones','queda el núcleo comprimido'],agujero:['Agujero negro','el núcleo se ha hundido del todo']};
export function fases(F,cab){
  let punta=0;for(const f of F){const r=f.r;let p;if(r.apr)p=f.fase;
    else if(r.Xc>1e-3)p='secuencia';
    else if(r.Yc>1e-3){
      const inerte=r.Yc>.96*(1-cab.Z)&&r.Tm>1.15*r.Tc&&r.Tm>9.5e7;
      p=(r.Lhe>5*r.L&&cab.masa<2.4)||(inerte&&punta)?'destello':f.fase==='helio'?'helio':r.Teff<5300&&r.L>3?'gigante':'subgigante';if(p==='destello')punta=1}
    else if(f.fase==='carbono'||f.fase==='neon')p='carbono';
    else if(cab.masa>=8)p='super';
    else p=r.R<.05?'enana':r.Teff>5500&&r.M<.75*cab.masa&&r.L>100?'postagb':r.R<.3&&r.Teff>3e4?(r.L>100?'postagb':'enana'):'agb';
    f.f=p}
  // una nebulosa empieza cuando la superficie pasa de unos 10000 K
  const a=F.findIndex(f=>f.f==='postagb');if(a>0){const t=F[a].r.edad;for(let j=a;j<F.length;j++)F[j].neb=F[j].r.edad-t}
  return F}

const LMS=1.98841e33,RS=6.957e10;
// Duraciones y temperaturas centrales: Woosley y Heger, astro-ph/0211062, tabla 1, 20 masas solares
const TARDIAS=[['neon',1.6e9,.6,8,'Ne'],['oxigeno',2e9,1.3,10,'O'],['silicio',3.3e9,.031,10,'Si']];
export function epilogo(F,cab){
  const u=F[F.length-1];if(cab.masa<9||u.r.apr)return F;const n=u.q.length,M=u.r.M,m=k=>u.q[k]*M,G=[];let base=u,edad=u.r.edad;
  const copia=(b,r)=>({...b,r:{...b.r,...r,apr:true},X:b.X.map(a=>Float32Array.from(a)),lT:Float32Array.from(b.lT),lrho:Float32Array.from(b.lrho),lP:Float32Array.from(b.lP),x:Float32Array.from(b.x),L:b.L,pp:b.pp,cno:b.cno,he:b.he,c:new Float32Array(n),av:new Float32Array(n),enu:Float32Array.from(b.enu),conv:Uint8Array.from(b.conv)});
  const resto=TARDIAS.reduce((s,t)=>s+t[2],0)+.02;let falta=resto;
  // masa hasta la que llega cada combustion (masas solares), tipica de estos modelos; no pasa del nucleo de C y O
  let co=0;for(let k=0;k<n;k++)if(u.X[2][k]<.1&&u.X[0][k]<.01)co=m(k);const tope=[1.7,1.55,1.4].map(v=>Math.min(v,co*.8));
  TARDIAS.forEach(([id,T,dur,N,gas],z)=>{
    const b=base,T0=10**b.lT[0];let f;
    for(let j=1;j<=N;j++){const t=j/N,s=Math.min(1,t*3),Tc=T0*(T/T0)**s,dT=Math.log10(Tc/T0);falta-=dur/N;edad+=dur/N;
      f=copia(b,{edad,Tc,resta:Math.max(falta,1e-4)});f.fase=id;let r3=0,v3=0;
      for(let k=0;k<n;k++){const w=Math.exp(-((m(k)/(tope[z]*1.15))**2)),dr=3*dT*w; // contraccion casi homologa: rho ~ T^3
        f.lT[k]+=dT*w;f.lrho[k]+=dr;f.lP[k]+=dr*4/3;
        const o3=(b.x[k])**3;r3+=(o3-v3)*10**-(dr);v3=o3;f.x[k]=Math.cbrt(r3);
        const h=Math.min(1,Math.max(0,(tope[z]-m(k))/.12+.5));f.conv[k]=m(k)<tope[z]?1:m(k)<co*1.3?0:u.conv[k];f.av[k]=h>0?10**(10.5+z*1.2)*h*Math.exp(-m(k)*1.6):0;f.enu[k]=Math.max(f.enu[k],f.av[k]*.9);
        if(!f.X[10]){f.X[10]=new Float32Array(n);f.X[11]=new Float32Array(n);f.X[12]=new Float32Array(n)}
        if(h>0){const q=h*suave(t),X=f.X;
          if(z===0){const d=X[7][k]*q,c=X[3][k]*q;X[7][k]-=d;X[3][k]-=c;X[6][k]+=d*.6;X[9][k]+=d*.3+c;X[10][k]+=d*.1}
          else if(z===1){const d=(X[6][k]+X[7][k]+X[9][k]+X[3][k])*q;for(const e of[6,7,9,3])X[e][k]*=1-q;X[10][k]+=d}
          else{const d=X[10][k]*q;X[10][k]-=d;X[11][k]+=d;for(const e of[6,7,9,3]){const g=X[e][k]*q;X[e][k]-=g;X[11][k]+=g}}}}
      const R=f.x[n-1];for(let k=0;k<n;k++)f.x[k]/=R;f.r.rhoc=10**f.lrho[0];f.r.R=u.r.R;G.push(f)}
    base=f});
  // colapso y supernova: solo ilustrativos
  const neg=cab.masa>=25,cp=copia(base,{edad,resta:0});cp.fase='colapso';cp.r.Tc=1e10;cp.r.rhoc=3e14;for(let k=0;k<n;k++)if(m(k)<1.4){cp.lT[k]=10;cp.lrho[k]=14}cp.colapso=1;G.push(cp);
  const Mr=neg?Math.min(u.r.M*.6,10):1.5,Rr=neg?2.95e5*Mr/RS:12e5/RS;
  for(let j=0;j<26;j++){const d=j<3?j*.4:1.2*1.32**(j-3),e=edad+d/365.25,tn=j>=2; // dias desde el estallido
    const f=copia(base,{edad:e,sn:d+.01,resta:0});f.fase=tn&&d>120?(neg?'agujero':'neutrones'):'supernova';
    if(tn){for(const a of f.X)a.fill(0);f.X[12].fill(1);f.lT.fill(neg?6:8.6);f.lrho.fill(14.6);f.lP.fill(34.5);f.conv.fill(0);f.enu=new Float32Array(n);f.L=new Float32Array(n);f.pp=f.cno=f.he=new Float32Array(n);for(let k=0;k<n;k++)f.x[k]=Math.cbrt(u.q[k]);Object.assign(f.r,{M:Mr,R:Rr,Teff:neg?1e3:1e6,Tc:neg?1e6:4e8,rhoc:4e14})}
    f.r.Lsn=d<1.2?3e9:d<100?4e8:4e8*Math.exp(-(d-100)/111)*.3;f.r.L=f.r.Lsn;f.neg=neg&&tn;if(!tn)f.r.Teff=j?5e4:2e5;G.push(f)}
  return F.concat(G)}
// Final aproximado de 3,5 a 8 masas solares. Cuando a la envoltura le quedan unas centesimas de masa solar deja de haber
// un modelo en equilibrio (Lau y otros 2012). Lo que sigue es la vida calculada de 3 masas solares, llevada a la masa,
// el brillo y el tamano de este nucleo
const RWD=M=>M**(-1/3)*Math.sqrt(1-(M/1.44)**(4/3)); // relacion masa-radio de las enanas blancas, salvo una constante
export function epilogoEnana(F,cab,ref){
  const u=F[F.length-1],n=u.q.length;if(u.r.apr)return F;const M=u.r.M*(1-u.r.MH/Math.max(u.X[0][n-1],.3)),a=ref.findIndex(f=>f.f==='postagb');let j0=a;while(j0>0&&ref[j0-1].r.R<u.r.R*.6&&ref[j0-1].r.R>ref[j0].r.R)j0--;
  const P=ref.slice(j0),p=P[0].r,mm=M/p.M,rw=RWD(M)/RWD(p.M),lr=Math.log(u.r.R*.85/p.R),ll=Math.log(u.r.L/p.L),rc=Math.log10(u.r.rhoc/p.rhoc);
  return F.concat(P.map(b=>{const w=Math.min(1,Math.max(0,Math.log(b.r.R/.03)/Math.log(p.R/.03))),v=Math.min(1,Math.max(0,Math.log(b.r.L/10)/Math.log(p.L/10)));
    const R=b.r.R*Math.exp(w*lr+(1-w)*Math.log(rw)),kL=Math.exp(v*ll+(1-v)*Math.log(mm)),L=b.r.L*kL,g=Math.log10(kL),mas=(z,d)=>z.map(y=>y+d);
    return{...b,X:b.X,L:b.L.map(y=>y*kL),lrho:mas(b.lrho,rc),lP:mas(b.lP,rc*4/3),fase:b.f==='agb'?'postagb':b.f,av:undefined,neb:undefined,
      r:{...b.r,apr:true,edad:u.r.edad+b.r.edad-p.edad,M,R,L,Teff:b.r.Teff*(kL/(R/b.r.R)**2)**.25,rhoc:b.r.rhoc*10**rc,Lcno:b.r.Lcno*kL,Lhe:b.r.Lhe*kL,Lpp:b.r.Lpp*kL}}}))}
const suave=t=>t*t*(3-2*t);

// ---- formato compacto de las vidas ya calculadas: enteros de 16 bits con minimo y maximo por serie ----
const LOG=new Set(['x','pp','cno','he','c','enu']);
export function desempaqueta(buf){
  const v=new DataView(buf),nc=v.getUint32(0,true),cab=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,nc)));let p=4+nc;p+=p%2;
  const n=cab.n,N=cab.fotos.length,cuerpo=new Uint8Array(buf,p),lo=new Uint8Array(N*cab.series.length*n*2),S=lo.length/2;for(let i=0;i<S;i++){lo[2*i]=cuerpo[i];lo[2*i+1]=cuerpo[S+i]}
  const D=new Int16Array(lo.buffer);let s=0;
  const F=cab.fotos.map(h=>{const f={r:h.r,fase:h.fase,X:[]};cab.series.forEach((id,j)=>{const[a,b]=h.l[j],o=new Float32Array(n);let ac=0;for(let k=0;k<n;k++){ac=(ac+D[s++])&65535;let y=a+ac/65535*(b-a);if(LOG.has(id))y=y<=-9.99?0:10**y;o[k]=y}if(id[0]==='X')f.X[+id.slice(1)]=o;else f[id]=o});f.q=Float64Array.from(f.q);f.conv=Uint8Array.from(f.conv,Math.round);return f});
  return{...cab,fotos:F}}
export function empaqueta(vida){
  const F=vida.fotos,n=F[0].q.length,series=['q','x','lT','lrho','lP','lkap','L','pp','cno','he','c','enu','conv',...F[0].X.map((_,j)=>'X'+j)],D=[];
  const fotos=F.map(f=>({r:Object.fromEntries(Object.entries(f.r).map(([k,v])=>[k,k==='edad'?v:+v.toPrecision(6)])),fase:f.fase,l:series.map(id=>{let a=id[0]==='X'?f.X[+id.slice(1)]:f[id];a=Array.from(a);if(LOG.has(id))a=a.map(v=>v>1e-10?Math.log10(v):-10);const lo=Math.min(...a),hi=Math.max(...a);let ac=0;for(const v of a){const q=hi>lo?Math.round((v-lo)/(hi-lo)*65535):0;let d=q-ac;if(d>32767)d-=65536;if(d<-32768)d+=65536;D.push(d);ac=q}return[lo,hi]})}));
  const c=new TextEncoder().encode(JSON.stringify({...vida,fotos,n,series})),p=4+c.length+((4+c.length)%2),o=new Uint8Array(p+D.length*2),v=new DataView(o.buffer);v.setUint32(0,c.length,true);o.set(c,4);const e=new Uint8Array(Int16Array.from(D).buffer);for(let i=0;i<D.length;i++){o[p+i]=e[2*i];o[p+D.length+i]=e[2*i+1]}return o}
