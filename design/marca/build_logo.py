from parts import *
R="/mnt/user-data/outputs/artifacts/5661d994-623c-409c-a224-3ce634b00cd2/project"
def label(t): return f'<p style="margin: 10px 0 0; font-size: 13px; color: #9AA3B8">{t}</p>'
def tile(content, bg, h=150, border="#23262E"):
    return f'<div style="height: {h}px; border-radius: 18px; background: {bg}; border: 1px solid {border}; display: flex; align-items: center; justify-content: center; overflow: hidden">{content}</div>'

inner = f'''
<div style="position: absolute; inset: 0; padding: 56px 64px; display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 48px">

  <!-- cartaz principal, no estilo da logo original -->
  <div style="position: relative; border-radius: 22px; background: radial-gradient(ellipse 70% 55% at 50% 48%, #1A2450 0%, #0B0C0F 72%); border: 1px solid #23262E; overflow: hidden">
    <div style="position: absolute; top: 28px; left: 50%; transform: translateX(-50%)">{TICKS}</div>
    <div style="position: absolute; bottom: 28px; left: 50%; transform: translateX(-50%)">{TICKS}</div>
    <div style="position: absolute; left: 22px; top: 50%; transform: translateY(-50%) rotate(90deg)">{TICKS}</div>
    <div style="position: absolute; right: 22px; top: 50%; transform: translateY(-50%) rotate(90deg)">{TICKS}</div>
    <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px">
      {master("hero", 640)}
      <div style="text-align: center">
        <p style="margin: 0; font-weight: 800; font-size: 26px; letter-spacing: 0.16em; font-variation-settings: 'wdth' 125">COMMUNITY REP</p>
        <p style="margin: 8px 0 0; font-size: 13px; letter-spacing: 0.08em; color: #9AA3B8">Achados da China, em português</p>
      </div>
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 22px">
    <div>
      <h1 style="margin: 0; font-weight: 900; font-size: 46px; line-height: 0.95; letter-spacing: -0.02em; font-variation-settings: 'wdth' 125">A vossa logo,<br>afinada.</h1>
      <p style="margin: 14px 0 0; font-size: 16px; line-height: 1.6; color: #B9C1D3">Mantém a ideia original: o CR branco e o traço azul à volta. O traço passa a ser de marcador, cruza à frente e atrás das letras, e a letra é uma grotesca larga e pesada que se lê até no ícone do Discord.</p>
    </div>
    <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px">
      <div>{tile(icon("v1", 120), "#0B0C0F")}{label("Ícone quadrado (app, avatar)")}</div>
      <div>{tile(f'<div style="width: 120px; height: 120px; border-radius: 50%; overflow: hidden">{icon("v2", 120, radius=0)}</div>', "#0B0C0F")}{label("Ícone redondo (Discord)")}</div>
      <div>{tile(badge("v3", 136), "#0B0C0F")}{label("Selo (autocolante, GIF)")}</div>
      <div>{tile(master("v4", 230, glow=False, ring="#121316", letters="#121316"), "#F5F8FF", border="#F5F8FF")}{label("Uma cor, sobre branco")}</div>
      <div>{tile(master("v5", 230, glow=False, ring="#F5F8FF", letters="#F5F8FF"), BLUE, border=BLUE)}{label("Uma cor, sobre azul")}</div>
      <div>{tile(master("v6", 230, glow=False, ring=BLUE, letters="#121316"), "#F5F8FF", border="#F5F8FF")}{label("Duas cores, sobre branco")}</div>
    </div>
  </div>
</div>'''
open(f"{R}/R2-Logo.dc.html","w").write(page("Ronda 2 · Logo", 1440, 1000, inner))
print("ok")
