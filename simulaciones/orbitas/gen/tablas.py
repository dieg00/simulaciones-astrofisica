"""Rellena las tablas de real.html con los numeros de esta historia"""
import json,os,sys
sys.path.insert(0,os.path.dirname(__file__)); from ver import lee; import numpy as np
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'');C=json.load(open(R+'gen/config.json'));M=json.load(open(R+'out/modos.json'));AS=np.pi/648000;MT=3.0034896e-6
co=lambda v,d:(f'{v:.{d}f}').replace('.',',').replace('-','−')
def fr(p,k,obj): return min((g/AS for g,*_ in M[p][k]),key=lambda g:abs(g-obj))
T=[('mercurio','z',5.59,'Perihelio, modo de Mercurio (g₁)',2),('venus','z',7.452,'Perihelio, modo de Venus (g₂)',3),('tierra','z',17.368,'Perihelio, modo de la Tierra (g₃)',2),('marte','z',17.916,'Perihelio, modo de Marte (g₄)',2),('jupiter','z',4.257452,'Perihelio, modo de Júpiter (g₅)',3),('saturno','z',28.245,'Perihelio, modo de Saturno (g₆)',3),('tierra','w',-18.85,'Nodo, modo de la Tierra (s₃)',2),('saturno','w',-26.347855,'Nodo, modo de Saturno (s₆)',3),('neptuno','w',-.691736,'Nodo, modo de Neptuno (s₈)',3)]
FREC='\n'.join(f'<tr><td>{n}</td><td>{co(fr(p,k,o),d)}</td><td>{co(o,d)}</td></tr>' for p,k,o,n,d in T)
D=json.load(open(R+'out/historia.json'));v=D['val'];_,Fc=lee(R+C['choques']+'.mar');_,Fg=lee(R+C['gigantes']+'.mar');nom=dict(mercurio='Mercurio',venus='Venus',tierra='Tierra',marte='Marte',jupiter='Júpiter',saturno='Saturno',urano='Urano',neptuno='Neptuno')
def med(F,i,n=60): q=[r for f in F[-n:] for r in f if int(r[0])==i]; return np.mean([r[2] for r in q]),q[-1][1]/MT
F=[];idg=dict(jupiter=1,saturno=2,urano=4,neptuno=5);idg.update(C.get('gigantesFinales',{}))
for p in nom:
    i=C['rocosos'].get(p) or idg[p];a,m=med(Fc if p in C['rocosos'] else Fg,i);ar=M[p]['a'];mr=M[p]['m']/MT;d=2 if a<10 else 1;F.append(f'<tr><td>{nom[p]}</td><td>{co(a,d)}</td><td>{co(ar,d)}</td><td>{co(m,2 if m<2 else 1 if m<90 else 0)}</td><td>{co(mr,2 if m<2 else 1 if m<90 else 0)}</td></tr>')
h=open(R+'gen/real_plantilla.html').read()
for k,x in(('@@FREC@@',FREC),('@@FINALES@@','\n'.join(F)),('@@SELEC@@',C['seleccion']),('@@EMPALME@@',f"{round(min(v['Tg1'],v['Tcf']))} y {round(v['Te1'])}")): h=h.replace(k,x)
open(R+'out/real.html','w').write(h);print(FREC);print('\n'.join(F))
