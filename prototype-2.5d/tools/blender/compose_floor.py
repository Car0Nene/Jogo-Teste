"""
Chão pintado da arena + luz calculada no Blender -> chao-assado.webp (e -md para celular).
Uso: python tools/blender/compose_floor.py <chao-luz.exr> <pasta-da-arena>
Depende de: numpy, opencv-python-headless, OpenEXR, Pillow.
"""
import numpy as np, cv2, sys
import OpenEXR, Imath, os
def load(p):
    f=OpenEXR.InputFile(p); dw=f.header()['dataWindow']; W=dw.max.x-dw.min.x+1; H=dw.max.y-dw.min.y+1
    return np.stack([np.frombuffer(f.channel(c,Imath.PixelType(Imath.PixelType.FLOAT)),np.float32).reshape(H,W) for c in 'RGB'],-1)
OUTDIR=sys.argv[2]
from PIL import Image
rng=np.random.default_rng(7)
W,H=4096,2048; UW,UH=48.0,24.0; ppu=W/UW           # chão: x -24..24, z -14..10
L=load(sys.argv[1])
# pegadas pretas dos objetos (o bake não enxerga embaixo deles): preenche com o entorno, um pouco mais escuro
lum=L.mean(-1); hole=(lum<0.03).astype(np.uint8)
hole=cv2.dilate(hole,np.ones((5,5),np.uint8))
L8=np.clip(L/1.2*255,0,255).astype(np.uint8)
L8=cv2.inpaint(L8,hole*255,9,cv2.INPAINT_TELEA)
L=L8.astype(np.float32)/255*1.2
L[hole>0]*=0.72
L=cv2.GaussianBlur(L,(0,0),1.2)            # tira o granulado do Cycles
L=cv2.resize(L,(W,H),interpolation=cv2.INTER_CUBIC)
# --- azulejo de cerâmica pintado (vista de cima, escala real) ---
tile=0.75; gpx=max(3,int(ppu*0.035))
xs=np.arange(W)/ppu; zs=np.arange(H)/ppu
X,Z=np.meshgrid(xs,zs)
tx=np.floor(X/tile).astype(int); tz=np.floor(Z/tile).astype(int)
fx=(X/tile)%1; fz=(Z/tile)%1
nt=int(UW/tile)+2; nz=int(UH/tile)+2
base=np.array([0.74,0.47,0.32])            # terracota da pintura
var=rng.normal(0,1,(nz,nt,3))*np.array([0.010,0.009,0.008])+rng.normal(0,0.028,(nz,nt,1))
col=base+var[tz,tx]
def noise(scale,amp):
    n=rng.normal(0,1,(int(H/scale)+2,int(W/scale)+2)).astype(np.float32)
    n=cv2.resize(cv2.GaussianBlur(n,(0,0),1.0),(W,H),interpolation=cv2.INTER_CUBIC)
    return n/max(1e-6,n.std())*amp
mott=noise(110,0.045)+noise(30,0.025)+noise(7,0.012)
streak=cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),sigmaX=14,sigmaY=1.6); streak=streak/streak.std()*0.018
col=col*(1+mott+streak)[...,None]
# borda do azulejo levemente mais escura (bisotê) e rejunte creme
ed=np.minimum(np.minimum(fx,1-fx),np.minimum(fz,1-fz))*tile*ppu
bev=np.clip(ed/(ppu*0.09),0,1)**0.6
col=col*(0.86+0.14*bev)[...,None]
grout=np.array([0.66,0.48,0.35])*(1+noise(20,0.05))[...,None]
gm=np.clip((gpx/2+0.8-ed)/1.6,0,1)[...,None]
col=col*(1-gm)+grout*gm
col=np.clip(col,0,1)
# --- luz calculada no Blender ---
ref=np.median(L[int(H*0.55):,:].mean(-1))
F=np.clip(L/ref,0,1.6)
F=0.22+0.78*F**1.35                               # sombra nunca preta, poças de luz destacadas
out=np.clip(col*F,0,1)
# brilho suave da janela (faixa diagonal quente vindo da esquerda, como na pintura)
win=np.clip(1-np.abs((X-6)+(Z-4)*0.9)/7.5,0,1)**2*np.clip((14-Z)/14,0,1)
out=np.clip(out*(1+0.10*win[...,None]*np.array([1.0,0.85,0.6])),0,1)
# encontro com o balcão (oclusão) e frente do chão mais escura, como numa sala de verdade
ao=1-0.5*np.exp(-Z/0.45)-0.18*np.exp(-Z/1.6)
front=1-0.16*np.clip((Z-12)/10,0,1)
out=out*(ao*front)[...,None]*0.86
# fundo do chão some no escuro perto das bordas laterais
edge=np.clip((np.abs(X-24)-17)/7,0,1)[...,None]
out=out*(1-0.45*edge)
img=Image.fromarray((out**(1/1.0)*255+0.5).astype(np.uint8))
img.save(os.path.join(OUTDIR,'chao-assado.webp'),quality=84,method=6)
img.resize((2048,1024),Image.LANCZOS).save(os.path.join(OUTDIR,'chao-assado-md.webp'),quality=82,method=6)
print({f:os.path.getsize(os.path.join(OUTDIR,f)) for f in ['chao-assado.webp','chao-assado-md.webp']})
