"""Optional chart for sharing. Requires Pillow and the Segoe UI font family."""
from pathlib import Path
import csv
from PIL import Image,ImageDraw,ImageFont

root=Path(__file__).parent
def read(name):
    with (root/name).open(newline='') as f:
        return list(csv.DictReader(f))
rows=read('trajectories.csv')
top=read('closest.csv')[1]
S=2
paper='#fbf8f8'
im=Image.new('RGB',(1400*S,830*S),paper)
draw=ImageDraw.Draw(im)
ink,muted,burgundy,amber,grid='#332b2a','#58504f','#671a10','#99531e','#e5dbda'
def label(x,y,t,size=24,color=ink,bold=0,anchor='lm'):
    font=ImageFont.truetype(['segoeui.ttf','seguisb.ttf','segoeuib.ttf'][bold],size*S)
    draw.text((x*S,y*S),t,font=font,fill=color,anchor=anchor)
def line(points,color,width=1):
    draw.line([(round(x*S),round(y*S)) for x,y in points],fill=color,width=width*S,joint='curve')
def dot(x,y):
    draw.ellipse(((x-8)*S,(y-8)*S,(x+8)*S,(y+8)*S),fill=burgundy,outline=paper,width=2*S)
def point(r):
    return 109+float(r['time_s'])*15.2, 200+float(r['tilt_deg'])*5.6

label(62,42,'NEWTONIAN SIMULATION    /    FIXED PIVOT    /    ZERO SUPPORT TORQUE',20,burgundy,2)
label(60,98,'The gyroscope rises as the rotor slows',48,ink,2)
label(62,151,'Axle tilt from vertical  ·  0° is upright',26,muted,1)
for a in range(0,81,20):
    y=200+5.6*a
    label(90,y,str(a)+'°',23,muted,0,'rm')
    line([(109,y),(1325,y)],grid,2)
for t in range(0,81,10):
    x=109+t*15.2
    label(x,680,str(t)+' s',22,muted,0,'mm')
for mode,color in [('axial',amber),('rim',burgundy)]:
    data=[r for r in rows if r['id']==mode]
    if mode=='rim':
        data=[r for r in data if not 57<=float(r['time_s'])<=68]+read('rim-detail.csv')+[top]
        data.sort(key=lambda r:float(r['time_s']))
    line([point(r) for r in data],color,3)
label(1320,562,'7.24 g centered on axle  ·  same drag',25,amber,1,'rm')
label(167,407,'7.24 g on one side of the rim',28,burgundy,2)
line([(470,433),(534,488)],burgundy,2)
x,y=point(top)
line([(715,223),(x-54,223),(x,y)],burgundy,2)
dot(x,y)
label(695,222,'0.445° at 62.84 s',31,burgundy,2,'rm')
label(695,261,'The casing spins near vertical.',23,muted,0,'rm')
label(1325,492,'47° at 80 s',23,burgundy,1,'rm')
line([(60,717),(1340,717)],grid,2)
label(62,750,'Both runs start at 70° and 10,000 rpm. The bearing transfers torque between rotor and frame.',24,ink,1)
label(62,792,'Illustrative inputs include a 31.25 mm rim offset and viscous drag of 1 µN·m·s. The curves are simulated.',23,muted)
im.resize((1400,830),Image.Resampling.LANCZOS).save(root/'Gyroscope.png')
