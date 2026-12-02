import sys, os, re, subprocess, shutil
sys.path.insert(0, "/home/claude/r2")
import hero_anim
from parts import FONTS, CARVAO, BLUE, INK
W = INK
PHONE = hero_anim.PHONE
SHIRT = f'''<path d="M-11 -21 L-23 -15 L-30 -3 L-21 2 L-17 -4 L-17 22 L17 22 L17 -4 L21 2 L30 -3 L23 -15 L11 -21 C 7 -14, -7 -14, -11 -21 Z" fill="url(#scr)" stroke="{W}" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M-11 -21 C -7 -14, 7 -14, 11 -21" fill="none" stroke="{W}" stroke-width="2.4"/>'''
SNEAKER = f'''<path d="M-31 9 L-31 -4 C -31 -10, -26 -12, -21 -12 L-13 -12 L-6 -5 L5 -3 C 16 -1, 27 2, 31 8 L31 9 Z" fill="url(#scr)" stroke="{W}" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="-32" y="9" width="64" height="7" rx="3.5" fill="{W}"/>
<path d="M-9 -7 L-3 -11 M-4 -4 L2 -8 M1 -2 L7 -6" stroke="{W}" stroke-width="2" stroke-linecap="round"/>'''
hero_anim.ARTS = [PHONE, SHIRT, SNEAKER]
hero_anim.DUR = 24
logo = hero_anim.build(True)
logo = logo.replace('dur="4.8s"', 'dur="6s"').replace('values="1.15;1.35;1.1;0.85;1.15"', 'values="1.45;1.7;1.4;1.05;1.45"')
logo = re.sub(r'^<svg[^>]*>', '', logo.strip()); logo = logo[:-6]  # tira <svg ...> e </svg>
s = 0.27
x = 120 - (318 + 30) * s; y = 120 - (174 + 24) * s
txt = "COMMUNITY REP · " * 3
badge = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
<defs><path id="ring" d="M120 120 m-94 0 a94 94 0 1 1 188 0 a94 94 0 1 1 -188 0"/></defs>
<circle cx="120" cy="120" r="118" fill="{CARVAO}"/>
<circle cx="120" cy="120" r="113" fill="none" stroke="{BLUE}" stroke-width="2"/>
<g id="spin"><text font-family="Archivo, sans-serif" font-weight="800" font-size="15" fill="{INK}" style="font-variation-settings: 'wdth' 118"><textPath href="#ring" textLength="586" lengthAdjust="spacing">{txt}</textPath></text></g>
<circle cx="120" cy="120" r="78" fill="none" stroke="#2A2D35" stroke-width="1.5"/>
<svg x="{x:.2f}" y="{y:.2f}" width="{660*s:.2f}" height="{388*s:.2f}" viewBox="-30 -24 660 388" overflow="visible">{logo}</svg>
</svg>'''
open("/tmp/selo/selo.svg", "w").write(badge)
from playwright.sync_api import sync_playwright
os.makedirs("/tmp/selo/fr", exist_ok=True); [os.remove("/tmp/selo/fr/" + f) for f in os.listdir("/tmp/selo/fr")]
html = f'<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>html,body{{margin:0;background:{CARVAO}}}#a svg{{display:block}}</style></head><body><div id="a" style="width:480px;height:480px">{badge.replace(chr(39)+"240"+chr(39),"")}</div></body></html>'
html = html.replace('width="240" height="240"', 'width="480" height="480"', 1)
open("/tmp/selo/t.html", "w").write(html)
FPS, SECS = 15, 12
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 480, "height": 480})
    p.goto("file:///tmp/selo/t.html"); p.evaluate("document.fonts.ready"); p.wait_for_timeout(700)
    p.evaluate("document.querySelector('#a svg').pauseAnimations()")
    for i in range(FPS * SECS):
        t = i / FPS
        p.evaluate(f"(()=>{{const s=document.querySelector('#a svg'); s.setCurrentTime({t:.4f}); s.querySelector('#spin').setAttribute('transform','rotate({360*t/SECS:.3f} 120 120)')}})()")
        p.locator("#a").screenshot(path=f"/tmp/selo/fr/f{i:03d}.png")
    p.locator("#a").screenshot(path="/tmp/selo/still.png")
    b.close()
pal = "/tmp/selo/pal.png"
subprocess.run(["ffmpeg","-y","-loglevel","error","-framerate",str(FPS),"-i","/tmp/selo/fr/f%03d.png","-vf","scale=400:-1:flags=lanczos,palettegen=max_colors=128",pal],check=True)
subprocess.run(["ffmpeg","-y","-loglevel","error","-framerate",str(FPS),"-i","/tmp/selo/fr/f%03d.png","-i",pal,"-lavfi","scale=400:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a","-loop","0","/mnt/user-data/outputs/cr-selo-a-girar.gif"],check=True)
from PIL import Image
fr=[Image.open(f"/tmp/selo/fr/f{i:03d}.png") for i in (0,30,60,90)]
c=Image.new("RGB",(960,960)); [c.paste(im,((k%2)*480,(k//2)*480)) for k,im in enumerate(fr)]; c.save("/tmp/selo/sheet.png")
print(os.path.getsize("/mnt/user-data/outputs/cr-selo-a-girar.gif"))
