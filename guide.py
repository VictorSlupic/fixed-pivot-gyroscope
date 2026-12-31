"""Print the theory in why.html on A4 with ReportLab and Windows fonts."""
from pathlib import Path
import xml.etree.ElementTree as ET
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_JUSTIFY, TA_CENTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph

root = Path(__file__).resolve().parent
source = (root / 'why.html').read_text(encoding='utf-8')
main = ET.fromstring('<main>' + source.split('<main>')[1].split('</main>')[0] + '</main>')
for name, suffix in [('Regular',''),('Bold','bd'),('Italic','i'),('BoldItalic','bi')]:
    pdfmetrics.registerFont(TTFont(name, 'C:/Windows/Fonts/times' + suffix + '.ttf'))
pdfmetrics.registerFontFamily('Regular', normal='Regular', bold='Bold',
                              italic='Italic', boldItalic='BoldItalic')
W, H = A4
pdf = canvas.Canvas(str(root / 'why.pdf'), pagesize=A4, invariant=True)
pdf.setTitle(main.findtext('h1'))
pdf.setAuthor('Fixed-pivot gyroscope')
pdf.setSubject('Derivation of the change in axle height from bearing work')
ink = '#11111a'
left = 40
width = W-2*left
size, leading = 11.0, 13.0
eqsize = 11.8

def text(x, y, string, face, pts):
    pdf.setFont(face, pts)
    pdf.setFillColor(HexColor(ink))
    pdf.drawString(x, H-y, string)

def paragraph(node, y, caption=False):
    markup = ''.join([node.text or '']+[ET.tostring(t, encoding='unicode') for t in node])
    markup = markup.replace('<sub>', '<sub rise="2.4" size="8">')
    p = Paragraph(markup, ParagraphStyle('lab', fontName='Regular',
        fontSize=size-1 if caption else size, leading=leading, textColor=HexColor(ink),
        firstLineIndent=0 if caption else 22, alignment=TA_CENTER if caption else TA_JUSTIFY))
    _,height = p.wrap(width, H)
    p.drawOn(pdf, left, H-y-height)
    return y+height

def diagram(svg,x,y,w):
    _,_,vw,vh=map(float,svg.get('viewBox').split())
    scale=w/vw
    pdf.saveState()
    pdf.translate(x,H-y)
    pdf.scale(scale,scale)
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
            size=float(attr.get('font-size',18))
            pdf.setFont('Italic',size)
            pdf.drawString(n('x'),-n('y'),obj.text,charSpace=float(attr.get('letter-spacing',0)))
        else:
            raise ValueError(name)
    pdf.restoreState()
    return y+vh*scale

# Lay out the small MathML subset used in the lab. Each fragment returns its
# advance width and positioned glyphs, fraction rules and derivative dots.
def typeset(node, s):
    marks = []
    def place(item, x=0, y=0, scale=1):
        advance, parts = typeset(item, s*scale)
        marks.extend((a+x,b+y,*p) for a,b,*p in parts)
        return advance
    tag = node.tag
    if tag in ('math','mrow','div'):
        x = 0
        prev = None
        for child in node:
            if x and tag == 'div':
                x += (0.18 if child[0].text=='=' else 1.8)*s
            op = child.text if child.tag=='mo' else None
            pad = .22 if op=='=' else .16 if op in ('+','−') and x and prev not in ('=','(') else 0
            x += pad*s
            x += place(child, x)
            x += pad*s
            prev = op
        return x, marks
    if tag == 'mspace':
        return s*float(node.get('width').removesuffix('em')), []
    if tag in ('mi','mo','mn'):
        val = node.text
        italic = tag=='mi' and len(val)==1 and node.get('mathvariant')!='normal'
        face = 'Italic' if italic else 'Regular'
        return pdfmetrics.stringWidth(val,face,s), [(0,0,val,face,s)]
    if tag == 'mover':
        w = place(node[0])
        marks.append((w*.57,-s*(.65 if node[0].text=='ψ' else .81),'dot',None,s*.052))
        return w,marks
    if tag in ('msub','msup'):
        w = place(node[0])
        offset = -.41 if tag=='msup' else .23
        w += place(node[1], w, offset*s, .68)
        return w,marks
    if tag=='msubsup' and node[0].text=='∫':
        w = place(node[0],0,.15*s,1.52)
        lo = place(node[1],w-.09*s,.38*s,.68)
        hi = place(node[2],w+.03*s,-.68*s,.68)
        return w+max(lo,hi)+s*.12,marks
    if tag=='mfrac':
        a,b = (typeset(row,s*.89)[0] for row in node)
        w = max(a,b)+s*.25
        place(node[0],(w-a)/2,-s*.65,.89)
        place(node[1],(w-b)/2,s*.47,.89)
        marks.append((0,-s*.26,'rule',None,w))
        return w,marks
    raise ValueError(tag)

def equation(node,y):
    start = y
    pdf.bookmarkHorizontalAbsolute(node.get('id'),H-y+7)
    for line in node[0]:
        w,marks = typeset(line,eqsize)
        assert w<width-48
        y += eqsize*(1.42 if line.find('.//mfrac') is not None else
                     .98 if line.find('.//msubsup') is not None else .84)
        for dx,dy,val,face,pts in marks:
            x = (W-w)/2+dx
            if val=='dot':
                pdf.circle(x,H-y-dy,pts,stroke=0,fill=1)
            elif val=='rule':
                pdf.setLineWidth(.55)
                pdf.line(x,H-y-dy,x+pts,H-y-dy)
            else:
                text(x,y+dy,val,face,pts)
        y += eqsize*(.84 if line.find('.//mfrac') is not None else
                     .65 if line.find('.//msubsup') is not None else .40)
    label = node[1].text
    text(W-left-pdfmetrics.stringWidth(label,'Regular',size),
         (y+start)/2+size*.31,label,'Regular',size)
    return y

y = 25
for elem in main:
    if elem.tag=='h1':
        title = elem.text.upper()
        pdf.setFillColor(HexColor('#efefff'))
        pdf.rect(left,H-y-29,width,29,fill=1,stroke=0)
        text((W-pdfmetrics.stringWidth(title,'Bold',17))/2,y+20,title,'Bold',17)
        y += 33
    elif elem.tag=='h2':
        text(left,y+16,elem.text,'Bold',size+1)
        y += 20
    elif elem.tag=='p':
        y = paragraph(elem, y+1.15)
    elif elem.tag=='figure':
        w = 156
        for i,svg in enumerate(elem.find('div')):
            bottom = diagram(svg,W/2+(i-1)*w+(i-.5)*18,y+4,w)
        y = paragraph(elem.find('figcaption'),bottom+1,True)+2
    elif elem.tag=='div':
        y = equation(elem,y+2.4)+1.85
    elif elem.tag not in ('nav','footer'):
        raise ValueError(elem.tag)
print('Bottom of main text',round(y,1),'of',round(H))
assert y<H-40, 'Theory no longer fits on one A4 page'
base='https://victorslupic.github.io/fixed-pivot-gyroscope/'
for label,href,side in [('Theory and figure',base+'why.html',0),('Simulation and equations of motion',base+'#equations',1)]:
    w = pdfmetrics.stringWidth(label,'Italic',10)
    x = W-left-w if side else left
    text(x,H-23,label,'Italic',10)
    pdf.linkURL(href,(x,20,x+w,33),relative=0,thickness=0)
pdf.showPage()
pdf.save()
