"""Analisis de frecuencias (tipo NAFF) del pasado calculado: modos seculares de cada planeta. Salida: modos.json"""
import numpy as np, json, os
from scipy.optimize import minimize_scalar
D=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'')+'out/'; z=np.fromfile(D+'pasado.bin'); z=z[:len(z)//41*41].reshape(-1,41); N=len(z); print(N,z[-1,0])
t=z[:,0]; w=np.hanning(N); w/=w.sum(); AS=np.pi/648000
nom=['mercurio','venus','tierra','marte','jupiter','saturno','urano','neptuno']; est=json.load(open(D+'j2000inv.json')); sal={}
def naff(f,n,ex=[]):
    r=f.copy(); fr=[]; 
    for _ in range(n):
        F=np.fft.fft(r*w,4*N); fq=np.fft.fftfreq(4*N,t[1]-t[0])*2*np.pi; k=np.argmax(abs(F)); g0=fq[k]; dg=abs(fq[1])
        o=minimize_scalar(lambda g:-abs(np.sum(r*w*np.exp(-1j*g*t))),bounds=(g0-dg,g0+dg),method='bounded',options=dict(xatol=1e-13)); fr.append(o.x)
        A=np.exp(1j*np.outer(t,fr)); c,*_=np.linalg.lstsq(A*np.sqrt(w)[:,None],f*np.sqrt(w),rcond=None); r=f-A@c
    return np.array(fr),c,np.sqrt(np.mean(abs(r)**2)/np.mean(abs(f)**2))
for i,n in enumerate(nom):
    a,h,k,p,q=z[:,1+5*i:6+5*i].T
    fz,cz,ez=naff(h+1j*k,9); fw,cw,ew=naff(p+1j*q,8)
    sal[n]=dict(a=float(a.mean()),m=est[i]['m'],z=[[float(g),float(abs(c)),float(np.angle(c))] for g,c in zip(fz,cz)],w=[[float(g),float(abs(c)),float(np.angle(c))] for g,c in zip(fw,cw)])
    print(n,'a %.4f e_med %.4f'%(a.mean(),np.hypot(h,k).mean()),'res %.2f %.2f'%(ez,ew),'g:',' '.join('%.3f(%.4f)'%(g/AS,abs(c)) for g,c in zip(fz[:4],cz)),'| s:',' '.join('%.3f(%.4f)'%(g/AS,abs(c)) for g,c in zip(fw[:3],cw)))
json.dump(sal,open(D+'modos.json','w'))
