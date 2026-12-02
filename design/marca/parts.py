# Peças SVG da identidade Ronda 2 (reutilizadas em todas as pranchas)
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&amp;display=swap" rel="stylesheet">'
BLUE = "#2E5BFF"; ICE = "#A9C0FF"; CARVAO = "#121316"; INK = "#F5F8FF"

def _defs(uid, rough=True):
    return f"""<defs>
<filter id="g{uid}" x="-15%" y="-40%" width="130%" height="180%">{'<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" result="d"/>' if rough else '<feOffset in="SourceGraphic" result="d"/>'}<feGaussianBlur in="d" stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="d"/></feMerge></filter>
<filter id="w{uid}" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="9" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .4 0" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<linearGradient id="lt{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset=".35" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C3D0FF"/></linearGradient>
</defs>"""

def mark(uid, ring=BLUE, letters="grad", glow=True, back=True, front=True):
    """Conteúdo do logo (coordenadas 600x340): órbita de trás, CR, órbita da frente."""
    fill = f"url(#lt{uid})" if letters == "grad" else letters
    gf = f' filter="url(#g{uid})"' if glow else ""
    wf = f' filter="url(#w{uid})"' if glow else ""
    # traço de marcador à mão: fino nas pontas, grosso no meio, a volta cruza-se a si própria
    b = f"""<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="{ring}"{gf} class="cr-back">
<path pathLength="1" d="M96 170 C 150 120, 320 84, 470 90 C 548 93, 594 114, 586 146" stroke-width="9"/>
<path pathLength="1" d="M190 128 C 290 98, 400 88, 480 93 C 540 97, 576 112, 580 132" stroke-width="16"/>
</g>"""
    t = f"""<text class="cr-letters" x="300" y="262" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="248" letter-spacing="-14" style="font-variation-settings: 'wdth' 125" fill="{fill}"{wf}>CR</text>"""
    f = f"""<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="{ring}"{gf} class="cr-front">
<path pathLength="1" d="M586 146 C 580 182, 470 226, 330 246 C 200 264, 72 262, 52 228 C 38 204, 74 176, 132 160 C 160 152, 190 146, 214 143" stroke-width="9"/>
<path pathLength="1" d="M566 172 C 520 210, 430 236, 330 247 C 220 260, 110 258, 70 236" stroke-width="23"/>
<path pathLength="1" d="M540 198 C 500 226, 420 244, 320 252 C 230 259, 150 257, 104 246" stroke="{ICE}" stroke-width="2.5" opacity=".6"/>
</g>"""
    return (b if back else "") + t + (f if front else "")

def master(uid, w=600, glow=True, ring=BLUE, letters="grad", bg=None):
    bgr = f'<rect width="600" height="340" fill="{bg}"/>' if bg else ""
    return f'''<svg viewBox="0 0 600 340" width="{w}" height="{round(w*340/600)}" role="img" aria-label="Logo Community Rep: monograma CR com órbita azul desenhada à mão">
{_defs(uid)}{bgr}{mark(uid, ring, letters, glow)}
</svg>'''

def icon(uid, size=200, bg=CARVAO, radius=44, glow=True):
    """Ícone quadrado (Discord, avatar, app): o mesmo logo, enquadrado."""
    rr = f'<rect width="200" height="200" rx="{radius}" fill="{bg}"/>' if bg else ""
    return f'''<svg viewBox="0 0 200 200" width="{size}" height="{size}" role="img" aria-label="Ícone Community Rep">
{_defs(uid, rough=False)}{rr}<g transform="translate(-5 39) scale(.35)">{mark(uid, glow=glow)}</g>
</svg>'''

def badge(uid, size=240, spin=False):
    """Selo redondo com texto a girar (autocolante, GIF do Discord)."""
    anim = ' style="transform-origin: 120px 120px; animation: cr-spin 16s linear infinite"' if spin else ""
    return f'''<svg viewBox="0 0 240 240" width="{size}" height="{size}" role="img" aria-label="Selo Community Rep: achados da China em português">
{_defs(uid, rough=False)}
<defs><path id="c{uid}" d="M120 120 m-94 0 a94 94 0 1 1 188 0 a94 94 0 1 1 -188 0"/></defs>
<circle cx="120" cy="120" r="118" fill="{CARVAO}"/>
<circle cx="120" cy="120" r="113" fill="none" stroke="{BLUE}" stroke-width="2"/>
<g{anim}><text font-family="Archivo, sans-serif" font-weight="800" font-size="14" fill="{INK}" style="font-variation-settings: 'wdth' 115"><textPath href="#c{uid}" textLength="580" lengthAdjust="spacing">COMMUNITY REP · ACHADOS DA CHINA · EM PORTUGUÊS · </textPath></text></g>
<circle cx="120" cy="120" r="74" fill="none" stroke="#2A2D35" stroke-width="1.5"/>
<g transform="translate(29 78) scale(.305)">{mark(uid, glow=False)}</g>
</svg>'''

TICKS = '<svg width="54" height="10" viewBox="0 0 54 10" aria-hidden="true"><g stroke="#5B6275" stroke-width="2"><line x1="2" y1="9" x2="6" y2="1"/><line x1="13" y1="9" x2="17" y2="1"/><line x1="24" y1="9" x2="28" y2="1"/><line x1="35" y1="9" x2="39" y2="1"/><line x1="46" y1="9" x2="50" y2="1"/></g></svg>'

def page(title, w, h, inner, bg=CARVAO, extra_css=""):
    return f'''<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
body{{margin:0}}
@keyframes cr-spin{{to{{transform:rotate(360deg)}}}}
{extra_css}
</style>
</helmet>
<div style="width: {w}px; height: {h}px; box-sizing: border-box; background: {bg}; color: {INK}; font-family: Archivo, system-ui, sans-serif; position: relative; overflow: hidden">
{inner}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>'''
