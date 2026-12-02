import sys, re, math
sys.path.insert(0, "/home/claude/r2")
import parts
P = open("/tmp/font/cr_path.txt").read()
def outl(svg):
    return re.sub(r'<text class="cr-letters"[^>]*?fill="([^"]+)"([^>]*)>CR</text>', lambda m: f'<path class="cr-letters" d="{P}" fill="{m.group(1)}"{m.group(2)}/>', svg)
def clean(svg):
    svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1)
    svg = re.sub(r' width="\d+" height="\d+"', '', svg, count=1)
    return outl(svg)

# órbita fechada que segue o traço desenhado: começa à direita, metade da frente primeiro, depois a de trás
FRONT = [((586,146),(580,182),(470,226),(330,246)), ((330,246),(200,264),(72,262),(52,228)), ((52,228),(38,204),(60,182),(96,170))]
BACK = [((96,170),(150,120),(320,84),(470,90)), ((470,90),(548,93),(594,114),(586,146))]
def blen(seg, n=400):
    (x0,y0),(x1,y1),(x2,y2),(x3,y3) = seg; L=0; px,py=x0,y0
    for i in range(1,n+1):
        t=i/n; u=1-t
        x=u**3*x0+3*u*u*t*x1+3*u*t*t*x2+t**3*x3; y=u**3*y0+3*u*u*t*y1+3*u*t*t*y2+t**3*y3
        L+=math.hypot(x-px,y-py); px,py=x,y
    return L
lf = sum(map(blen, FRONT)); lb = sum(map(blen, BACK)); f = lf/(lf+lb)
ORBIT = "M586 146 C 580 182, 470 226, 330 246 C 200 264, 72 262, 52 228 C 38 204, 60 182, 96 170 C 150 120, 320 84, 470 90 C 548 93, 594 114, 586 146 Z"

INK, BLUE, ICE = "#F5F8FF", "#2E5BFF", "#A9C0FF"
SCREEN = '<linearGradient id="scr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4F78FF"/><stop offset="1" stop-color="#1532A8"/></linearGradient>'
# desenhos genéricos (sem logótipos de marca), centrados em (0,0)
PHONE = f'''<rect x="-13" y="-25" width="26" height="50" rx="6.5" fill="#1B1D24" stroke="{INK}" stroke-width="2.4"/>
<rect x="-10" y="-21.5" width="20" height="43" rx="4" fill="url(#scr)"/>
<rect x="-4.5" y="-19.5" width="9" height="3" rx="1.5" fill="#050506"/>
<path d="M-7 8 L7 -6" stroke="{INK}" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>'''
LAPTOP = f'''<rect x="-26" y="-22" width="52" height="34" rx="4" fill="#1B1D24" stroke="{INK}" stroke-width="2.4"/>
<rect x="-22.5" y="-18.5" width="45" height="27" rx="2" fill="url(#scr)"/>
<path d="M-33 14 H33 L30 20 H-30 Z" fill="{INK}"/>
<rect x="-7" y="14" width="14" height="2.2" rx="1.1" fill="#9AA3B8"/>'''
DESKTOP = f'''<rect x="-28" y="-26" width="56" height="40" rx="4.5" fill="#1B1D24" stroke="{INK}" stroke-width="2.4"/>
<rect x="-24.5" y="-22.5" width="49" height="28" rx="2" fill="url(#scr)"/>
<path d="M-6 14 L-8 24 H8 L6 14 Z" fill="{INK}"/>
<rect x="-14" y="23" width="28" height="3.2" rx="1.6" fill="{INK}"/>'''

DUR = 15
def runner(art, idx, layer):
    begin = f"-{idx*DUR/3:.3f}s"
    # frente: visível de 0 a f; trás: de f a 1
    vis = ("1;0", f"0;{f:.4f}") if layer == "front" else ("0;1", f"0;{f:.4f}")
    k = f"0;{f/2:.4f};{f:.4f};{f+(1-f)/2:.4f};1"
    sc = "1.15;1.35;1.1;0.85;1.15"
    return f'''<g opacity="0">
<animate attributeName="opacity" values="{vis[0]}" keyTimes="{vis[1]}" calcMode="discrete" dur="{DUR}s" begin="{begin}" repeatCount="indefinite"/>
<animateMotion dur="{DUR}s" begin="{begin}" repeatCount="indefinite" calcMode="paced" path="{ORBIT}"/>
<g><animateTransform attributeName="transform" type="scale" values="{sc}" keyTimes="{k}" dur="{DUR}s" begin="{begin}" repeatCount="indefinite"/>
<g filter="url(#pg)">{art}</g></g>
</g>'''

ARTS = [PHONE, LAPTOP, DESKTOP]
def build(animated):
    svg = clean(parts.master("L", 600))
    extra = SCREEN + '<filter id="pg" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b"/><feFlood flood-color="#2E5BFF" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
    svg = svg.replace("</defs>", extra + "</defs>", 1)
    i = svg.index('<path class="cr-letters"'); j = svg.index("/>", i) + 2
    letters = svg[i:j]
    if animated:
        # balão: sobe e desce devagar, com abrandamento nas pontas
        letters = f'''<g>{letters}<animateTransform attributeName="transform" type="translate" values="0 4; 0 -7; 0 4" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1; .45 0 .55 1" dur="4.8s" repeatCount="indefinite"/></g>'''
        back = "".join(runner(a, n, "back") for n, a in enumerate(ARTS))
        front = "".join(runner(a, n, "front") for n, a in enumerate(ARTS))
    else:
        # versão parada (movimento reduzido): os três aparelhos pousados na órbita
        pos = [(476, 234, 1.15), (300, 252, 1.3), (116, 240, 1.15)]
        back = ""
        front = "".join(f'<g transform="translate({x} {y}) scale({s})"><g filter="url(#pg)">{a}</g></g>' for (x, y, s), a in zip(pos, ARTS))
    svg = svg[:i] + back + letters + svg[j:]
    k = svg.index('class="cr-front"'); k = svg.index("</g>", k) + 4
    svg = svg[:k] + front + svg[k:]
    svg = svg.replace('viewBox="0 0 600 340"', 'viewBox="-30 -24 660 388"', 1)
    return svg
pub = "/home/claude/community-app/apps/web/public"
open(pub + "/brand/cr-logo-anim.svg", "w").write(build(True))
open(pub + "/brand/cr-logo.svg", "w").write(build(False))
# ícone pequeno volta a ser estático (a luz branca sai)
ic = clean(parts.icon("I", 200))
open(pub + "/brand/cr-icon.svg", "w").write(ic); open(pub + "/icon.svg", "w").write(ic)
print("front fraction", round(f, 3))
