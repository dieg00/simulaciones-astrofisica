"""Une las cuatro fases calculadas en historia.json + historia.bin. La configuracion (que simulacion y que embrion es cada planeta) esta en config.json"""
import numpy as np, json, os, sys
sys.path.insert(0, os.path.dirname(__file__)); from ver import lee
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),''); C=json.load(open(sys.argv[1] if len(sys.argv)>1 else R+'gen/config.json')); MT=3.0034896e-6
blob=bytearray(); L0,L1=np.log(.05),np.log(3000)
def serie(T,F,cual,desf=0.):
    """recorta marcos y cuantiza; un cuerpo que desaparece y vuelve (orbita momentaneamente abierta) se corta en el primer hueco"""
    ids={}
    for k,f in enumerate(F):
        for r in f:
            if cual(int(r[0])): ids.setdefault(int(r[0]),{})[k]=r
    out=[]
    for i,d in sorted(ids.items()):
        k0=min(d); k=k0; fil=[]
        while k in d: fil.append(d[k]); k+=1
        a=np.array(fil,float); n=len(a); off=len(blob)
        la=np.clip((np.log(np.clip(a[:,2],.05,3000))-L0)/(L1-L0)*65535,0,65535).round().astype('<u2'); blob.extend(la.tobytes())
        for j in range(3,7): blob.extend(np.clip(a[:,j]*32767,-32767,32767).round().astype('<i2').tobytes())
        m=[[k0,float('%.5g'%a[0,1])]]
        for q in range(1,n):
            if abs(a[q,1]/m[-1][1]-1)>.01: m.append([k0+q,float('%.5g'%a[q,1])])
        out.append([i,k0,n,off,m])
    return dict(T=[round(float(t)+desf,6) for t in T],c=out)
def elige(T,F,n,foco=None):
    if len(T)<=n: return T,F
    peso=np.ones(len(T)) if foco is None else foco(np.array(T)); c=np.cumsum(peso); ix=np.unique(np.searchsorted(c,np.linspace(c[0],c[-1],n)).clip(0,len(T)-1)); ix=np.unique(np.r_[0,ix,len(T)-1]); return np.array(T)[ix],[F[i] for i in ix]
suc=lambda f:[(float(a),int(b),int(c),int(d)) for a,b,c,d in (l.split() for l in open(f))]
Td,Fd=lee(R+C['disco']+'.mar'); Tc,Fc=lee(R+C['choques']+'.mar'); Tg,Fg=lee(R+C['gigantes']+'.mar'); Sd,Sc,Sg=(suc(R+C[k]+'.suc') for k in('disco','choques','gigantes'))
Tins=C['Tinestabilidad']; ti=[s for s in Sg if s[1] in(1,2,3) and s[3]<10][0][0]; Tg0=Tins-ti; Tg1=Tg0+float(Tg[-1]); Tcf=float(Tc[-1]); Td0,Td1=float(Td[0]),float(Td[-1]); print('inestabilidad en t=%.2f; Tg0=%.2f Tg1=%.2f; choques hasta %.2f'%(ti,Tg0,Tg1,Tcf))
P=lambda i:i<1000; Q=lambda i:i>=1000; S={}
a=elige(Td,Fd,440); S['disco']=serie(*a,P); a=elige(Td,Fd,220); S['roca1']=serie(*a,Q)
a=elige(Tc,Fc,700,lambda t:1/(t-3.7)**.8); S['choques']=serie(*a,P); a=elige(Tc,Fc,220,lambda t:1/(t-3.7)); S['roca2']=serie(*a,Q)
foco=lambda t:np.where(abs(t-ti)<.4,14,np.where(abs(t-ti)<3,3,1.))*np.gradient(t)
a=elige(Tg,Fg,1500,foco); S['gigantes']=serie(*a,P,Tg0); a=elige(Tg,Fg,260,lambda t:np.where(abs(t-ti)<.4,5,np.where(abs(t-ti)<4,3,1.))*np.gradient(t)); S['hielo']=serie(*a,Q,Tg0)
FIN=4567.3; Tr=FIN-2.0
z=np.fromfile(R+'out/pasado.bin'); z=z[:len(z)//41*41].reshape(-1,41)[:2001][::-1]; est=json.load(open(R+'out/j2000inv.json')); nom=['mercurio','venus','tierra','marte','jupiter','saturno','urano','neptuno']
S['reciente']=serie([FIN+t/1e6 for t in z[:,0]],[np.array([[10+i,est[i]['m'],*r[1+5*i:6+5*i]] for i in range(8)]) for r in z],P)
modos=json.load(open(R+'out/modos.json'))
f=lambda s,i,T0,T1,w=0.,**k:dict(serie=s,id=i,T0=T0,T1=T1,w=w,**k)
F={}; idg=dict(jupiter=1,saturno=2,quinto=3,urano=4,neptuno=5)
idg.update(C.get('gigantesFinales',{})) # quien es quien tras la inestabilidad
muere={}
for n,i in idg.items():
    v=[f('disco',i,{'jupiter':.7,'saturno':.9}.get(n,1.2),Td1)]
    if n in('jupiter','saturno'): v.append(f('choques',i,Td1,Tcf,.05)); v.append(f('gigantes',i,min(Tcf,Tg0),1e9,.5))
    else: v.append(f('gigantes',i,Td1,1e9,.3))
    if n!='quinto': v.append(f('modos',0,Tg1,1e9,C['empalmeGigantes'])); v.append(f('reciente',10+nom.index(n),Tr,1e9,.3))
    else: v[-1]['T1']=float(S['gigantes']['T'][[c for c in S['gigantes']['c'] if c[0]==i][0][1]+[c for c in S['gigantes']['c'] if c[0]==i][0][2]-1])
    F[n]=v
for n,i in C['rocosos'].items(): F[n]=[f('disco',i,.6,Td1),f('choques',i,Td1,1e9,0),f('modos',0,Tcf,1e9,C['empalmeRocosos']),f('reciente',10+nom.index(n),Tr,1e9,.3)]
# destino de cada embrion
padre={s[3]:s[2] for s in Sd+Sc if s[1]==1}; pl={i:n for n,i in C['rocosos'].items()}
def dest(i):
    while i in padre: i=padre[i]
    return pl.get(i)
des={k:{i:dict(p=dest(i)) for i in range(100,1000) if dest(i)} for k in('disco','choques')}
masa=lambda i,T,F_,t:next((float(r[1])/MT for k in range(np.searchsorted(T,t)-1,-1,-1) for r in F_[k] if int(r[0])==i),0)
ev=[]
for SS,T_,F_ in((Sd,Td,Fd),(Sc,Tc,Fc)):
    for t,tp,x,y in SS:
        if tp==1 and 100<=y<1000: m=masa(y,T_,F_,t); ev.append(dict(T=t,tipo=1,k=pl.get(x,'jupiter' if x==1 else 'saturno' if x==2 else 'e%d'%x),grande=m>.09,m=round(m,3)))
        elif tp in(2,3) and 100<=y<1000: ev.append(dict(T=t,tipo=tp,k='e%d'%y))
for t,tp,x,y in Sg:
    if y<10: ev.append(dict(T=Tg0+t,tipo=tp,k='quinto'))
ti2=[e for e in ev if e['k']=='tierra' and e['tipo']==1]; print('choques de la Tierra',[(round(e['T'],2),e['m']) for e in ti2])
for e in C.get('eventos',[]):
    if 'k' in e and e.get('busca'):
        if not ti2: continue
        c=max((x for x in ev if x['k']==e['k'] and x['tipo']==1 and x['T']>e.get('desde',0)),key=lambda x:x['T'] if e['busca']=='ultimo' else x['m']); c['rot']=e['rot'].replace('{T}',str(round(c['T'])).replace('.',',')).replace('{m}',('%.2f'%c['m']).replace('.',','))
    else: ev.append(dict(T=(Tins if e.get('T','Tins')=='Tins' else Tcf if e['T']=='Tcf' else e['T']),tipo=e.get('tipo',0),k=e.get('k'),rot=e['rot']))
ev.sort(key=lambda e:e['T'])
val=dict(Td0=Td0,Td1=Td1,Tcf=Tcf,Tins=Tins,Tg0=Tg0,Tg1=Tg1,Tr=Tr,FIN=FIN,Te1=max(Tg1+C['empalmeGigantes'],Tcf+C['empalmeRocosos']))
ex=lambda x:eval(x,{},val) if isinstance(x,str) else x
D=dict(series=S,fuentes=F,modos=modos,destinos=des,eventos=ev,menores=[dict(serie='roca1',T0=1.0,T1=Td1,hielo=False),dict(serie='roca2',T0=Td1,T1=1e9,hielo=False),dict(serie='hielo',T0=.5,T1=1e9,hielo=True)],gas=[2.4,4.0],
  nodos=[[u,ex(T)] for u,T in C['nodos']],marcas=[[ex(T),t] for T,t in C['marcas']],capitulos=[dict(c,T0=ex(c['T0'])) for c in C['capitulos']],fin=FIN,duracion=C['duracion'],inicio=C['inicio'],estados=[dict(m=e['m'],s=e['s']) for e in est],val=val)
json.dump(D,open(R+'out/historia.json','w'),ensure_ascii=False,separators=(',',':')); open(R+'out/historia.bin','wb').write(blob); print('json %.2f MB, bin %.2f MB'%(os.path.getsize(R+'out/historia.json')/1e6,len(blob)/1e6))
