/* Comprime las vidas calculadas (generar_vidas.js) en datos/vida_*.bin.gz. Uso: node herramientas/empaquetar_vidas.mjs carpeta_de_trabajo */
import fs from 'fs';import v8 from 'v8';import zlib from 'zlib';import path from 'path';import{fileURLToPath}from'url';
const aqui=path.dirname(fileURLToPath(import.meta.url)),{empaqueta}=await import('data:text/javascript;base64,'+fs.readFileSync(process.env.FINALES||path.join(aqui,'../3d/finales.js')).toString('base64'));
import{createRequire}from'module';const{salto}=createRequire(import.meta.url)(path.join(aqui,'../motor.js'));
// En el destello de helio y en los pulsos termicos se guardan muchas instantaneas para muy poco tiempo: ahi se aclara
function aclara(F){let u=F[0],punta=false;return F.filter((f,j)=>{const r=f.r;if(r.Lhe>5*r.L)punta=true;const veloz=(punta&&r.Yc>.96)||(r.Yc<1e-3&&r.Lhe>.3*r.L&&r.M<2.4&&r.L>1000)||(r.Lhe===0&&r.Yc<1e-3&&(r.R>100||r.R<.05));if(j&&j<F.length-1&&veloz&&salto(u.r,r)<2.8)return false;u=f;return true})}
for(const f of fs.readdirSync(process.argv[2]).filter(f=>/^vida_.*\.bin$/.test(f))){const v=v8.deserialize(fs.readFileSync(path.join(process.argv[2],f)));v.fotos=aclara(v.fotos);
  // con la capa de helio congelada, L y R oscilan unos pocos % de un paso a otro (ruido numerico): media movil de 7 instantaneas
  const G=v.fotos.filter(q=>q.r.Lhe===0&&q.r.Yc<1e-3&&q.r.R>100).map(q=>q.r),C=G.map(r=>({...r}));G.forEach((r,j)=>{for(const k of['L','R','Teff']){const w=C.slice(Math.max(0,j-Math.min(3,j,G.length-1-j)),j+Math.min(3,j,G.length-1-j)+1);r[k]=Math.exp(w.reduce((s,q)=>s+Math.log(q[k]),0)/w.length)}});
const g=zlib.gzipSync(empaqueta(v),{level:9});fs.writeFileSync(path.join(process.env.SALIDA||path.join(aqui,'../datos'),f+'.gz'),g);console.log(f,v.fin,v.fotos.length,'instantaneas',(g.length/1e6).toFixed(2),'MB')}
