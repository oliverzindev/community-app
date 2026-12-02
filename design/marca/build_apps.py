from parts import *
R="/mnt/user-data/outputs/artifacts/5661d994-623c-409c-a224-3ce634b00cd2/project"
def label(t): return f'<p style="margin: 10px 0 0; font-size: 13px; color: #9AA3B8">{t}</p>'
ROUGH = '<filter id="rk{u}" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="d"/><feGaussianBlur in="d" stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="d"/></feMerge></filter>'
inner = f'''
<div style="position: absolute; inset: 0; padding: 56px 64px; display: flex; flex-direction: column; gap: 34px">
  <div>
    <h2 style="margin: 0; font-weight: 900; font-size: 40px; font-variation-settings: 'wdth' 125">NO DIA A DIA</h2>
    <p style="margin: 8px 0 0; font-size: 15px; color: #9AA3B8">Discord, redes e autocolantes, todos com o mesmo cartaz escuro e o mesmo traço.</p>
  </div>

  <div style="display: flex; gap: 36px; align-items: flex-start">
    <div>
      <div style="width: 816px; height: 459px; border-radius: 14px; overflow: hidden; position: relative; background: radial-gradient(ellipse 60% 70% at 72% 50%, #1A2450 0%, #0B0C0F 70%); border: 1px solid #23262E">
        <div style="position: absolute; top: 22px; left: 50%; transform: translateX(-50%)">{TICKS}</div>
        <div style="position: absolute; right: -70px; top: 96px">{master("bn", 470)}</div>
        <div style="position: absolute; left: 48px; top: 56px; bottom: 48px; width: 340px; display: flex; flex-direction: column; justify-content: space-between">
          <p style="margin: 0; font-weight: 800; font-size: 14px; letter-spacing: 0.16em; font-variation-settings: 'wdth' 125">COMMUNITY REP</p>
          <p style="margin: 0; font-weight: 900; font-size: 34px; line-height: 0.98; font-variation-settings: 'wdth' 125">ACHADOS<br>DA CHINA,<br>EM PORTUGUÊS.</p>
          <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #B9C1D3">Pesquisa no Xianyu, preço em euros e compra pela HipoBuy.</p>
        </div>
      </div>
      {label("Banner do servidor · Discord 960 × 540")}
    </div>
    <div style="display: flex; flex-direction: column; align-items: center">
      <div style="width: 190px; height: 190px; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 6px #1C1E24">{icon("di", 190, radius=0)}</div>
      {label("Ícone do servidor")}
      <div style="margin-top: 30px; display: flex; gap: 14px; align-items: center">
        <div style="width: 56px; height: 56px; border-radius: 50%; overflow: hidden">{icon("d2", 56, radius=0)}</div>
        <div style="width: 32px; height: 32px; border-radius: 50%; overflow: hidden">{icon("d3", 32, radius=0)}</div>
      </div>
      {label("Na lista de servidores")}
    </div>
  </div>

  <div style="display: flex; gap: 36px; align-items: flex-start">
    <div>
      <div style="width: 300px; height: 533px; border-radius: 16px; overflow: hidden; position: relative; background: #0B0C0F; border: 1px solid #23262E; box-sizing: border-box; padding: 26px 22px; display: flex; flex-direction: column; gap: 16px">
        <div style="display: flex; justify-content: space-between; align-items: center">{icon("st", 40, radius=12)}<span style="font-weight: 800; font-size: 11px; letter-spacing: 0.14em; color: #9AA3B8; font-variation-settings: 'wdth' 120">ACHADO DO DIA</span></div>
        <div style="flex-grow: 1; border-radius: 12px; background: #1B1D24; display: flex; align-items: center; justify-content: center; font-size: 13px; color: #9AA3B8">[FOTO DO PRODUTO]</div>
        <p style="margin: 0; font-weight: 900; font-size: 24px; line-height: 1; font-variation-settings: 'wdth' 120">[NOME DO PRODUTO]</p>
        <div style="position: relative; height: 70px; width: 190px">
          <span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 22px; font-variation-settings: 'wdth' 110">[PREÇO €]</span>
          <svg viewBox="0 0 190 80" width="190" height="70" aria-hidden="true" style="position: absolute; inset: 0"><defs>{ROUGH.format(u="s")}</defs><path d="M150 14 C 110 0, 26 6, 14 36 C 4 66, 90 78, 150 66 C 188 58, 184 22, 126 12" fill="none" stroke="{BLUE}" stroke-width="5" stroke-linecap="round" filter="url(#rks)"/></svg>
        </div>
        <p style="margin: 0; font-size: 12px; color: #9AA3B8">Link na bio · compra pela HipoBuy</p>
      </div>
      {label("Story · Instagram / TikTok 9:16")}
    </div>

    <div>
      <div style="width: 420px; height: 420px; border-radius: 16px; overflow: hidden; position: relative; background: {BLUE}">
        <div style="position: absolute; inset: 0; background: radial-gradient(ellipse 80% 60% at 50% 40%, rgba(255,255,255,.18), rgba(5,5,6,.35) 70%)"></div>
        <div style="position: absolute; inset: 30px; display: flex; flex-direction: column; justify-content: space-between">
          <span style="font-weight: 800; font-size: 12px; letter-spacing: 0.16em; font-variation-settings: 'wdth' 125">NOVO NO SITE</span>
          <p style="margin: 0; font-weight: 900; font-size: 54px; line-height: 0.92; font-variation-settings: 'wdth' 125">PESQUISA<br>POR FOTO.</p>
          <p style="margin: 0; font-size: 15px; line-height: 1.5; max-width: 300px">Tira uma foto, nós encontramos no Xianyu. Preço já em euros.</p>
          <div style="display: flex; align-items: center; gap: 10px">{icon("po", 36, radius=10)}<span style="font-weight: 800; font-size: 13px; letter-spacing: 0.12em; font-variation-settings: 'wdth' 125">COMMUNITY REP</span></div>
        </div>
      </div>
      {label("Post · anúncio de novidade 1:1")}
    </div>

    <div>
      <div style="width: 400px; height: 420px; border-radius: 16px; background: #E9ECF2; position: relative; overflow: hidden">
        <div style="position: absolute; left: 26px; top: 26px; transform: rotate(-8deg); filter: drop-shadow(0 6px 10px rgba(0,0,0,.25))">{badge("k1", 190)}</div>
        <div style="position: absolute; right: 28px; top: 60px; transform: rotate(7deg); border-radius: 36px; filter: drop-shadow(0 6px 10px rgba(0,0,0,.25))">{icon("k2", 140, radius=36)}</div>
        <div style="position: absolute; left: 40px; bottom: 36px; transform: rotate(3deg); padding: 14px 20px; border-radius: 14px; background: #121316; filter: drop-shadow(0 6px 10px rgba(0,0,0,.25))">{master("k3", 260)}</div>
      </div>
      {label("Autocolantes · para enviar com encomendas ou sortear")}
    </div>
  </div>
</div>'''
open(f"{R}/R2-Aplicacoes.dc.html","w").write(page("Ronda 2 · Aplicações", 1440, 1300, inner))
print("ok")
