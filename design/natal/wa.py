import sys; sys.path.insert(0,"/tmp/natal")
from natal import *
logo = with_hat(H.build(False))
inner = strip_svg(logo)
W = 640
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {W}" width="{W}" height="{W}">
<defs><radialGradient id="bgg" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#1B2347"/><stop offset=".55" stop-color="#15192A"/><stop offset="1" stop-color="{CARVAO}"/></radialGradient></defs>
<rect width="{W}" height="{W}" fill="url(#bgg)"/>
{static_snow(70, 7, W, W)}
<svg x="38" y="150" width="564" height="331" viewBox="-30 -24 660 388" overflow="visible">{inner}</svg>
</svg>'''
open("wa.svg","w").write(svg)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    p = b.new_page(viewport={"width": W, "height": W})
    p.set_content(f'<html><head>{FONTS}<style>body{{margin:0}}</style></head><body>{svg}</body></html>'); p.wait_for_timeout(800)
    p.screenshot(path="/mnt/user-data/outputs/whatsapp-foto-do-grupo-natal-640.png")
    p2 = b.new_page(viewport={"width": W, "height": W}, device_scale_factor=2)
    p2.set_content(f'<html><head>{FONTS}<style>body{{margin:0}}</style></head><body>{svg}</body></html>'); p2.wait_for_timeout(800)
    p2.screenshot(path="/tmp/natal/wa-1280.png")
