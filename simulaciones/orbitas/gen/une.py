"""Une el tramo comun de la cadena resonante (h/a2, hasta 3 Ma) con el clon elegido (k/final)"""
import os,struct,sys;R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'')+'out/'
def marcos(f):
    b=open(f,'rb').read();i=0
    while i+8<=len(b):
        t,n=struct.unpack_from('<ff',b,i);e=i+8+28*int(n)
        if e>len(b):break
        yield t,b[i:e];i=e
o=open(R+'k/todo.mar','wb')
for t,b in marcos(R+'h/a2.mar'):
    if t<2.9995:o.write(b)
for t,b in marcos(R+'k/final.mar'):o.write(b)
open(R+'k/todo.suc','w').write(''.join(l for l in open(R+'h/a2.suc') if float(l.split()[0])<3)+(open(R+'k/final.suc').read() if os.path.exists(R+'k/final.suc') else sys.argv[1]+'\n'))
