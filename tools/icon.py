import math
defs='''<defs>
<radialGradient id="bg" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#8a2f2a"/><stop offset=".5" stop-color="#43152b"/><stop offset="1" stop-color="#160812"/></radialGradient>
<radialGradient id="sun" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff1cf"/><stop offset=".25" stop-color="#ffc56b"/><stop offset=".55" stop-color="#ff7a45"/><stop offset=".85" stop-color="#d6345a"/><stop offset="1" stop-color="#8a1f56"/></radialGradient>
<radialGradient id="ball" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f6eadb"/><stop offset="1" stop-color="#c9a892"/></radialGradient>
<linearGradient id="r1" x1="0" x2="1"><stop offset="0" stop-color="#ff9d62"/><stop offset=".3" stop-color="#fff6ea"/><stop offset=".7" stop-color="#fff0dc"/><stop offset="1" stop-color="#ff9d62"/></linearGradient>
<linearGradient id="r0" x1="0" x2="1"><stop offset="0" stop-color="#ff9d62"/><stop offset=".3" stop-color="#b8405a"/><stop offset=".7" stop-color="#b8405a"/><stop offset="1" stop-color="#ff9d62"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1030"/><stop offset=".4" stop-color="#a02a55"/><stop offset=".68" stop-color="#ff7a45"/><stop offset="1" stop-color="#ffc56b"/></linearGradient>
<filter id="b60" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="60"/></filter>
<filter id="b14" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="14"/></filter></defs>'''
def orb(cx,cy,s=1):
    # Ring hinter und vor der Kugel
    def ring(rx,ry,w,rot,balls):
        back=f'<path d="M{-rx} 0A{rx} {ry} 0 0 1 {rx} 0" fill="none" stroke="url(#r0)" stroke-width="{w}"/>'
        front=f'<path d="M{-rx} 0A{rx} {ry} 0 0 0 {rx} 0" fill="none" stroke="#2a0d08" stroke-opacity=".5" stroke-width="{w}" transform="translate(0 16)" filter="url(#b14)"/><path d="M{-rx} 0A{rx} {ry} 0 0 0 {rx} 0" fill="none" stroke="url(#r1)" stroke-width="{w}"/>'
        bb=fb=''
        for a,r in balls:
            x,y=rx*math.cos(a),ry*math.sin(a)
            c=f'<circle cx="{x}" cy="{y}" r="{r*1.5}" fill="#ffb27a" opacity=".5" filter="url(#b14)"/><circle cx="{x}" cy="{y}" r="{r}" fill="url(#ball)"/>'
            if y>0: fb+=c
            else: bb+=c
        return f'<g transform="rotate({rot})">{back}{bb}</g>',f'<g transform="rotate({rot})">{front}{fb}</g>'
    b1,f1=ring(385,132,34,-26,[(.55,66),(math.pi+.75,50)])
    return f'<g transform="translate({cx} {cy}) scale({s})"><circle r="250" fill="#ff6a3d" opacity=".55" filter="url(#b60)"/>{b1}<circle r="205" fill="url(#sun)"/>{f1}</g>'
A=f'<rect width="1024" height="1024" fill="url(#bg)"/>'+orb(512,512,1.0)
pin='M512 880C420 750 250 610 250 420A262 262 0 0 1 774 420C774 610 604 750 512 880Z'
B=f'''<rect width="1024" height="1024" fill="url(#bg)"/><clipPath id="p"><path d="{pin}"/></clipPath>
<path d="{pin}" fill="#ff6a3d" opacity=".5" filter="url(#b60)"/><g clip-path="url(#p)"><rect width="1024" height="1024" fill="url(#sky)" transform="translate(0 -110)"/>
<circle cx="512" cy="430" r="190" fill="#ffd28a" opacity=".5" filter="url(#b60)"/><circle cx="512" cy="430" r="118" fill="#fff1cf"/>
<path d="M200 640L330 560 392 482 632 482 690 560 830 640V1024H200Z" fill="#3a1026"/><path d="M200 700Q400 590 560 660T840 640V1024H200Z" fill="#1a0810"/></g>
<path d="{pin}" fill="none" stroke="#fff1e0" stroke-width="26" stroke-linejoin="round"/>'''
C='<rect width="1024" height="1024" fill="url(#sky)"/>'+''.join(f'<circle cx="512" cy="600" r="{r}" fill="none" stroke="#fff1cf" stroke-opacity="{o}" stroke-width="22"/>' for r,o in((270,.75),(390,.42),(510,.2)))+'''<circle cx="512" cy="600" r="210" fill="#ffd28a" opacity=".7" filter="url(#b60)"/><circle cx="512" cy="600" r="150" fill="#fff4dc"/><path d="M0 850L200 740 300 610 724 610 824 740 1024 830V1024H0Z" fill="#3a1026"/><path d="M0 900Q300 760 560 850T1024 850V1024H0Z" fill="#170709"/>'''
svg=lambda s,w=1024,h=1024:f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{defs}{s}</svg>'
if __name__=='__main__':
    for n,s in dict(A=A,B=B,C=C).items(): open(n+'.svg','w').write(svg(s))

    t='<text x="{}" y="{}" font-family="Mona" font-weight="500" font-stretch="125%" font-size="{}" fill="{}">{}</text>'
    og='<rect width="1200" height="630" fill="url(#bg)"/>'+orb(880,315,.66)+t.format(80,290,84,'#fff4e4','Um uns')+t.format(80,385,84,'#fff4e4','herum')+'<text x="84" y="455" font-family="Onest" font-size="30" fill="#f0c9ae">Orte, Bars und Nächte in eurer Nähe</text>'
    open('og.svg','w').write(svg(og,1200,630))
