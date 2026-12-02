from parts import *
R="/mnt/user-data/outputs/artifacts/5661d994-623c-409c-a224-3ce634b00cd2/project"
css = """
.anim .cr-back path,.anim .cr-front path{stroke-dasharray:1;stroke-dashoffset:1;animation:cr-draw 5s cubic-bezier(.65,0,.35,1) infinite}
.anim .cr-front path{animation-delay:.3s}
@keyframes cr-draw{0%{stroke-dashoffset:1}38%,84%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
.anim .cr-letters{animation:cr-in 5s ease infinite}
@keyframes cr-in{0%,4%{opacity:0}22%,90%{opacity:1}100%{opacity:0}}
.pulse .cr-front path,.pulse .cr-back path{animation:cr-pulse 2.4s ease-in-out infinite}
@keyframes cr-pulse{0%,100%{opacity:1}50%{opacity:.45}}
@media (prefers-reduced-motion: reduce){.anim *,.pulse *,svg g{animation:none!important;stroke-dashoffset:0!important;opacity:1}}
"""
def label(t): return f'<p style="margin: 12px 0 0; font-size: 13px; color: #9AA3B8; text-align: center">{t}</p>'
inner = f'''
<div style="position: absolute; inset: 0; padding: 56px 64px; display: flex; flex-direction: column; gap: 28px">
  <div style="display: flex; justify-content: space-between; align-items: flex-end">
    <div>
      <h2 style="margin: 0; font-weight: 900; font-size: 40px; font-variation-settings: 'wdth' 125">EM MOVIMENTO</h2>
      <p style="margin: 8px 0 0; font-size: 15px; color: #9AA3B8; max-width: 640px">Base para os GIFs do Discord e para a entrada do site. O traço desenha-se como se fosse marcador, as letras acendem, e repete.</p>
    </div>
  </div>
  <div style="display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr); gap: 28px; flex-grow: 1">
    <div style="border-radius: 20px; background: radial-gradient(ellipse 70% 60% at 50% 50%, #1A2450 0%, #0B0C0F 72%); border: 1px solid #23262E; display: flex; flex-direction: column; align-items: center; justify-content: center">
      <div class="anim">{master("mo", 520)}</div>
      {label("Logo a desenhar-se · GIF de boas-vindas")}
    </div>
    <div style="border-radius: 20px; background: #0B0C0F; border: 1px solid #23262E; display: flex; flex-direction: column; align-items: center; justify-content: center">
      {badge("ms", 220, spin=True)}
      {label("Selo a girar · emoji animado / autocolante")}
    </div>
    <div style="border-radius: 20px; background: #0B0C0F; border: 1px solid #23262E; display: flex; flex-direction: column; align-items: center; justify-content: center">
      <div class="pulse" style="width: 180px; height: 180px; border-radius: 50%; overflow: hidden">{icon("mp", 180, radius=0)}</div>
      {label("Ícone a pulsar · avatar animado")}
    </div>
  </div>
</div>'''
open(f"{R}/R2-Movimento.dc.html","w").write(page("Ronda 2 · Movimento", 1440, 760, inner, extra_css=css))
print("ok")
