import sys, os, re, subprocess
sys.path.insert(0,"/tmp/natal")
from natal import *
logo = with_hat(H.build(True))
logo = logo.replace('dur="4.8s"', 'dur="6s"').replace('values="1.15;1.35;1.1;0.85;1.15"', 'values="1.45;1.7;1.4;1.05;1.45"')
inner = strip_svg(logo)
s = 0.27
x = 120 - (318 + 30) * s; y = 120 - (174 + 24) * s
txt = "COMMUNITY REP ✦ BOAS FESTAS ✦ " * 2
badge = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="SIZE" height="SIZE">
<defs><path id="ring" d="M120 120 m-94 0 a94 94 0 1 1 188 0 a94 94 0 1 1 -188 0"/>
<clipPath id="inside"><circle cx="120" cy="120" r="112"/></clipPath>
<radialGradient id="bgg" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#1B2347"/><stop offset="1" stop-color="{CARVAO}"/></radialGradient></defs>
<circle cx="120" cy="120" r="118" fill="url(#bgg)"/>
<g clip-path="url(#inside)">{snow(46, 3)}</g>
<circle cx="120" cy="120" r="113" fill="none" stroke="{BLUE}" stroke-width="2"/>
<g id="spin"><text font-family="Archivo, sans-serif" font-weight="800" font-size="12.5" fill="{INK}" style="font-variation-settings: 'wdth' 108"><textPath href="#ring" textLength="586" lengthAdjust="spacing">{txt}</textPath></text></g>
<circle cx="120" cy="120" r="78" fill="none" stroke="#2A2D35" stroke-width="1.5"/>
<svg x="{x:.2f}" y="{y:.2f}" width="{660*s:.2f}" height="{388*s:.2f}" viewBox="-30 -24 660 388" overflow="visible">{inner}</svg>
</svg>'''
OUT = "/mnt/user-data/outputs"
from playwright.sync_api import sync_playwright
FPS, SECS = 15, 12
def render(px, folder, fps):
    os.makedirs(folder, exist_ok=True); [os.remove(f"{folder}/{f}") for f in os.listdir(folder)]
    svg = badge.replace("SIZE", str(px))
    html = f'<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>html,body{{margin:0;background:{CARVAO}}}#a svg{{display:block}}</style></head><body><div id="a" style="width:{px}px;height:{px}px">{svg}</div></body></html>'
    open(f"{folder}.html","w").write(html)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        p = b.new_page(viewport={"width": px, "height": px})
        p.goto(f"file://{folder}.html"); p.evaluate("document.fonts.ready"); p.wait_for_timeout(900)
        p.evaluate("document.querySelector('#a svg').pauseAnimations()")
        for i in range(fps * SECS):
            t = i / fps
            p.evaluate(f"(()=>{{const s=document.querySelector('#a svg'); s.setCurrentTime({t:.4f}); s.querySelector('#spin').setAttribute('transform','rotate({360*t/SECS:.3f} 120 120)')}})()")
            p.locator("#a").screenshot(path=f"{folder}/f{i:04d}.png")
        b.close()
mode = sys.argv[1] if len(sys.argv) > 1 else "gif"
if mode == "gif":
    render(480, "/tmp/natal/fr", FPS)
    pal = "/tmp/natal/pal.png"
    subprocess.run(["ffmpeg","-y","-loglevel","error","-framerate",str(FPS),"-i","/tmp/natal/fr/f%04d.png","-vf","scale=400:-1:flags=lanczos,palettegen=max_colors=192:stats_mode=full",pal],check=True)
    subprocess.run(["ffmpeg","-y","-loglevel","error","-framerate",str(FPS),"-i","/tmp/natal/fr/f%04d.png","-i",pal,"-lavfi","scale=400:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a","-loop","0",f"{OUT}/cr-selo-natal-discord-400px.gif"],check=True)
    from PIL import Image
    fr=[Image.open(f"/tmp/natal/fr/f{i:04d}.png") for i in (0,45,90,135)]
    c=Image.new("RGB",(960,960)); [c.paste(im,((k%2)*480,(k//2)*480)) for k,im in enumerate(fr)]; c.save("/tmp/natal/sheet.png")
    print(os.path.getsize(f"{OUT}/cr-selo-natal-discord-400px.gif"))
else:
    render(1080, "/tmp/natal/hq", 30)
    subprocess.run(["ffmpeg","-y","-loglevel","error","-framerate","30","-i","/tmp/natal/hq/f%04d.png","-c:v","libx264","-preset","veryfast","-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",f"{OUT}/cr-selo-natal-1080p.mp4"],check=True)
    import shutil; shutil.copy("/tmp/natal/hq/f0000.png", f"{OUT}/cr-selo-natal-1080px.png")
    print(os.path.getsize(f"{OUT}/cr-selo-natal-1080p.mp4"))
