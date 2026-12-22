"""Une los tramos de la fase de choques. uso: une_rocosos.py tramo1 tramo2 ...  (cada tramo empieza donde se clona el anterior)"""
import os,sys,struct;R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'')+'out/'
def marcos(f):
    b=open(f,'rb').read();i=0
    while i+8<=len(b):
        t,n=struct.unpack_from('<ff',b,i);e=i+8+28*int(n)
        if e>len(b):break
        yield t,b[i:e];i=e
v=sys.argv[1:];M=[list(marcos(R+x+'.mar')) for x in v];ini=[m[0][0] for m in M]+[1e9];suc=''
with open(R+'rocosos_todo.mar','wb') as o:
    for x,m,fin in zip(v,M,ini[1:]):
        for t,b in m:
            if t<fin-1e-4:o.write(b)
        suc+=''.join(l for l in open(R+x+'.suc') if float(l.split()[0])<fin)
open(R+'rocosos_todo.suc','w').write(suc);print('tramos desde',ini[:-1],'hasta',M[-1][-1][0])
