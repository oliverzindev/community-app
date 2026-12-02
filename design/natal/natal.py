import sys, os, re, subprocess
sys.path.insert(0, "/tmp/natal"); sys.path.insert(0, "/home/claude/r2")
import hero_n as H
from parts import FONTS, CARVAO, BLUE, INK

RED, RED2, GOLD, GREEN = "#E5334B", "#A3162B", "#FFD34D", "#22A45D"
# --- objetos de Natal (desenhos originais, centrados em 0,0) ---
GIFT = f'''<rect x="-21" y="-12" width="42" height="34" rx="4" fill="url(#scr)" stroke="{INK}" stroke-width="2.4"/>
<rect x="-25" y="-21" width="50" height="11" rx="3" fill="#3A63FF" stroke="{INK}" stroke-width="2.4"/>
<rect x="-4" y="-21" width="8" height="43" fill="{RED}"/>
<path d="M0 -21 C -6 -34, -22 -33, -17 -24 C -14 -19, -6 -20, 0 -21 Z M0 -21 C 6 -34, 22 -33, 17 -24 C 14 -19, 6 -20, 0 -21 Z" fill="{RED}" stroke="{INK}" stroke-width="2"/>'''
TREE = f'''<path d="M0 -30 L16 -6 L9 -6 L22 12 L-22 12 L-9 -6 L-16 -6 Z" fill="{GREEN}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="-5" y="12" width="10" height="9" rx="2" fill="#8A5A3C" stroke="{INK}" stroke-width="2"/>
<path d="M0 -40 L3 -33 L10 -33 L4.5 -28.5 L6.5 -21.5 L0 -25.5 L-6.5 -21.5 L-4.5 -28.5 L-10 -33 L-3 -33 Z" fill="{GOLD}"/>
<circle cx="-7" cy="2" r="2.6" fill="{RED}"/><circle cx="8" cy="-2" r="2.6" fill="{GOLD}"/><circle cx="2" cy="8" r="2.6" fill="#7FA2FF"/>'''
BAUBLE = f'''<rect x="-6" y="-27" width="12" height="8" rx="2" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>
<path d="M0 -27 C -4 -34, 4 -34, 0 -27" fill="none" stroke="{INK}" stroke-width="2"/>
<circle cx="0" cy="0" r="20" fill="{RED}" stroke="{INK}" stroke-width="2.4"/>
<path d="M-17 -4 C -8 2, 8 2, 17 -4" fill="none" stroke="{INK}" stroke-opacity=".55" stroke-width="2"/>
<ellipse cx="-7" cy="-8" rx="4.5" ry="7" fill="#fff" fill-opacity=".35" transform="rotate(30 -7 -8)"/>'''
H.ARTS = [GIFT, TREE, BAUBLE]
H.DUR = 24

# --- gorro de Natal no "C" (no sistema 600x340 do logo) ---
HAT = f'''<g transform="translate(178 100) rotate(-16)">
<defs><linearGradient id="hatg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{RED}"/><stop offset="1" stop-color="{RED2}"/></linearGradient></defs>
<path d="M-54 2 C -46 -38, -16 -86, 30 -90 C 58 -92, 80 -76, 88 -52 L 72 -47 C 62 -64, 44 -66, 34 -54 C 22 -38, 42 -12, 50 2 Z" fill="url(#hatg)" stroke="#7A0F20" stroke-width="2"/>
<path d="M-30 -30 C -18 -60, 6 -78, 28 -80" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="6" stroke-linecap="round"/>
<rect x="-64" y="-8" width="126" height="24" rx="12" fill="#F7F9FF" stroke="#C9D3EA" stroke-width="2"/>
<circle cx="84" cy="-46" r="14" fill="#F7F9FF" stroke="#C9D3EA" stroke-width="2"/>
</g>'''

def with_hat(svg):
    i = svg.index('<path class="cr-letters"'); j = svg.index("/>", i) + 2
    return svg[:j] + HAT + svg[j:]

def strip_svg(svg):
    svg = re.sub(r'^<svg[^>]*>', '', svg.strip())
    return svg[:svg.rindex("</svg>")]

def snow(n, seed, cx=120, cy=120, R=112, dur_opts=(6, 12, 4)):
    import random; r = random.Random(seed); out = []
    for k in range(n):
        x = r.uniform(cx - R, cx + R); rad = r.choice([1.1, 1.4, 1.8, 2.3]); d = r.choice(dur_opts)
        off = r.uniform(0, d); drift = r.uniform(-6, 6); op = r.uniform(.45, .95)
        out.append(f'<circle cx="{x:.1f}" cy="0" r="{rad}" fill="#fff" opacity="{op:.2f}">'
                   f'<animateTransform attributeName="transform" type="translate" values="0 {cy-R-6}; {drift:.1f} {cy+R+6}" dur="{d}s" begin="-{off:.2f}s" repeatCount="indefinite"/></circle>')
    return "".join(out)

def static_snow(n, seed, w, h):
    import random; r = random.Random(seed)
    return "".join(f'<circle cx="{r.uniform(0,w):.1f}" cy="{r.uniform(0,h):.1f}" r="{r.choice([1.2,1.6,2.1,2.8])}" fill="#fff" opacity="{r.uniform(.35,.9):.2f}"/>' for _ in range(n))
