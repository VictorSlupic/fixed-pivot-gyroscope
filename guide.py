"""Rebuild the one-page handout from why.html with ReportLab and Windows fonts."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph

root=Path(__file__).resolve().parent
source=(root/'why.html').read_text(encoding='utf-8')
main=ET.fromstring('<main>'+source.split('<main>')[1].split('</main>')[0].replace('&nbsp;',' ')+'</main>')
art=[elem for elem in main.iter() if elem.tag.endswith('}svg')]
for name,file in [('Regular','segoeui.ttf'),('Bold','segoeuib.ttf'),('Headline','georgia.ttf'),
                  ('Label','arial.ttf'),('LabelB','arialbd.ttf'),('Math','cambria.ttc'),
                  ('Italic','cambriai.ttf'),('Vector','cambriaz.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+file,subfontIndex=int(name=='Math')))
pdfmetrics.registerFontFamily('Regular',normal='Regular',bold='Bold',italic='Italic',boldItalic='Vector')
W,H=A4
pdf=canvas.Canvas(str(root/'why.pdf'),pagesize=A4,invariant=True)
pdf.setTitle('Why can the axle rise?')
pdf.setAuthor('Fixed-pivot gyroscope')
pdf.setSubject('Gravity, bearing drag and the conservation of vertical angular momentum')
ink='#142e40'
green='#006e65'
border='#cbdcde'
left=35
width=W-left*2
gap=20
col=(width-gap)/2
right=left+col+gap

def rule(y,x=left,w=width):
    pdf.setStrokeColor(HexColor(border))
    pdf.setLineWidth(.6)
    pdf.line(x,H-y,x+w,H-y)

def text(x,y,string,size=11,face='Regular',color=ink):
    pdf.setFont(face,size)
    pdf.setFillColor(HexColor(color))
    pdf.drawString(x,H-y,string)
    return pdfmetrics.stringWidth(string,face,size)

def paragraph(key,x,y,w,size=10.6,leading=14.9):
    node=main.find(".//p[@id='"+key+"']")
    s=ET.tostring(node,encoding='unicode').strip()
    s=re.sub(r'^<p[^>]*>|</p>$','',s).replace('<strong>','<font color="#005c56"><b>').replace('</strong>','</b></font>')
    p=Paragraph(s,ParagraphStyle('normal',fontName='Regular',fontSize=size,leading=leading,textColor=HexColor(ink)))
    _,h=p.wrap(w,H)
    p.drawOn(pdf,x,H-y-h)
    return y+h

def diagram(svg,x,y,w,bg=True):
    _,_,vw,vh=map(float,svg.get('viewBox').split())
    scale=w/vw
    pdf.saveState()
    pdf.translate(x,H-y)
    pdf.scale(scale,scale)
    if bg:
        pdf.setFillColor(HexColor('#f1f7f7'))
        pdf.roundRect(0,-vh,vw,vh,10,stroke=0,fill=1)
    for obj in svg:
        name=obj.tag.split('}')[-1]
        attr=obj.attrib
        stroke=attr.get('stroke','none')
        fill=attr.get('fill','none')
        pdf.setLineWidth(float(attr.get('stroke-width',1)))
        if stroke!='none':pdf.setStrokeColor(HexColor(stroke))
        if fill!='none':pdf.setFillColor(HexColor(fill))
        pdf.setDash([float(i) for i in attr.get('stroke-dasharray','').split()])
        n=lambda k:float(attr[k])
        options=dict(stroke=int(stroke!='none'),fill=int(fill!='none'))
        if name=='line':
            pdf.line(n('x1'),-n('y1'),n('x2'),-n('y2'))
        elif name=='circle':
            pdf.circle(n('cx'),-n('cy'),n('r'),**options)
        elif name in ['polygon','polyline']:
            path=pdf.beginPath()
            for i,point in enumerate(attr['points'].split()):
                a,b=map(float,point.split(','))
                (path.lineTo if i else path.moveTo)(a,-b)
            if name=='polygon':path.close()
            pdf.drawPath(path,**options)
        elif name=='text':
            size=float(attr.get('font-size',15))
            pdf.setFont('LabelB' if attr.get('font-weight')=='bold' else 'Label',size)
            pdf.drawString(n('x'),-n('y'),obj.text,charSpace=float(attr.get('letter-spacing',0)))
        else:
            raise ValueError(name)
    pdf.restoreState()
    return y+vh*scale

text(left,39,'FIXED PIVOT     /     WEIGHT ON THE RIM',9,'Bold',green)
text(left,79,main.findtext('header/div/h1'),27,'Headline')
paragraph('lead',left,95,330,12.2,17.4)
diagram(art[0],W-left-186,31,186,False)
y=159
ends=[]
for i,(x,name) in enumerate([(left,'weight'),(right,'tilt')]):
    dy=diagram(art[i+1],x,y,col)
    text(x,dy+22,main.findall('div/figure/figcaption/h2')[i].text,13.6,'Bold')
    ends.append(paragraph(name,x,dy+31,col,10.8,15.2))
dy=max(ends)+17
rule(dy)
text(left,dy+23,main.findtext('section/h2'),14,'Bold')
dy+=34
rows=main.findall('section/div')
for i,key in enumerate(['drag','brake','torque','angle','energy']):
    end=paragraph(key,left+151,dy+7,width-151,10.3,14.4)+9
    cursor=left+3
    baseline=(end+dy)/2+4
    eq=rows[i].find('div')
    def part(content,tag=None):
        if not content:return 0
        sub=tag=='sub'
        return text(cursor,baseline+(3 if sub else 0),content,10 if sub else 15,
                    {'i':'Italic','b':'Vector'}.get(tag,'Math'),green)
    cursor+=part(eq.text)
    for piece in eq:
        cursor+=part(piece.text,piece.tag)
        cursor+=part(piece.tail)
    assert cursor<left+145
    rule(end)
    dy=end
dy=paragraph('test',left,dy+15,width,11,15.6)
print('Bottom of main text',round(dy,1),'of',round(H))
assert dy<H-50
base='https://victorslupic.github.io/fixed-pivot-gyroscope/'
cursor=left
for label,url in [('Try the simulator',base),('Read the full equations',base+'#equations'),
                  ('MIT mechanics notes',main.find('footer/a[last()]').get('href'))]:
    length=text(cursor,H-30,label,9.5,'Bold',green)
    pdf.linkURL(url,(cursor,26,cursor+length,42),relative=0,thickness=0)
    rule(H-27,cursor,length)
    cursor+=length+25
pdf.showPage()
pdf.save()
