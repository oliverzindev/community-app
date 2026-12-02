from parts import *
R="/mnt/user-data/outputs/artifacts/5661d994-623c-409c-a224-3ce634b00cd2/project"
def sw(name, hexv, use, bg_style, dark_text=False):
    tc = "#121316" if dark_text else INK
    return f'''<div style="border-radius: 16px; overflow: hidden; border: 1px solid #23262E">
<div style="height: 120px; {bg_style}; display: flex; align-items: flex-end; padding: 12px 14px; box-sizing: border-box"><span style="font-weight: 800; font-size: 13px; color: {tc}; letter-spacing: 0.06em; font-variation-settings: 'wdth' 120">{hexv}</span></div>
<div style="padding: 12px 14px; background: #17181C"><p style="margin: 0; font-weight: 700; font-size: 15px">{name}</p><p style="margin: 3px 0 0; font-size: 12.5px; line-height: 1.45; color: #9AA3B8">{use}</p></div></div>'''
ROUGH = '<defs><filter id="rk" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="d"/><feGaussianBlur in="d" stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="d"/></feMerge></filter></defs>'
inner = f'''
<div style="position: absolute; inset: 0; padding: 60px 64px; display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 56px">
  <div style="display: flex; flex-direction: column; gap: 22px">
    <h2 style="margin: 0; font-weight: 900; font-size: 40px; letter-spacing: -0.01em; font-variation-settings: 'wdth' 125">CORES</h2>
    <div style="display: flex; height: 18px; border-radius: 6px; overflow: hidden" role="img" aria-label="Proporção: 55% carvão, 20% preto, 15% azul néon, 10% branco néon">
      <div style="flex: 55; background: #121316; box-shadow: inset 0 0 0 1px #2A2D35"></div><div style="flex: 20; background: #050506"></div><div style="flex: 15; background: {BLUE}"></div><div style="flex: 10; background: {INK}"></div>
    </div>
    <p style="margin: -8px 0 0; font-size: 13.5px; color: #9AA3B8">Base escura sempre. O azul é luz, não fundo: usa-se em traços, brilho e botões.</p>
    <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px">
      {sw("Carvão", "#121316", "Fundo principal, cartazes, Discord", "background: #121316")}
      {sw("Preto noite", "#050506", "Fundo profundo, vinhetas", "background: #050506")}
      {sw("Azul néon", "#2E5BFF", "O traço, brilho, botões", f"background: {BLUE}; box-shadow: inset 0 0 40px rgba(169,192,255,.45)")}
      {sw("Azul gelo", "#A9C0FF", "Reflexo do traço, texto de apoio", "background: #A9C0FF", True)}
      {sw("Branco néon", "#F5F8FF", "Letras do logo, títulos", "background: #F5F8FF", True)}
      {sw("Cinza aço", "#9AA3B8", "Texto pequeno, legendas", "background: #9AA3B8", True)}
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 22px">
    <h2 style="margin: 0; font-weight: 900; font-size: 40px; letter-spacing: -0.01em; font-variation-settings: 'wdth' 125">LETRA E TRAÇO</h2>
    <div style="border-radius: 18px; background: #0B0C0F; border: 1px solid #23262E; padding: 26px 28px">
      <p style="margin: 0; font-size: 12.5px; color: #9AA3B8">Títulos · Archivo, largura expandida, peso 900</p>
      <p style="margin: 12px 0 0; font-weight: 900; font-size: 50px; line-height: 0.95; letter-spacing: -0.01em; font-variation-settings: 'wdth' 125">ACHADOS<br>DA CHINA.</p>
      <p style="margin: 18px 0 0; font-size: 12.5px; color: #9AA3B8">Texto · Archivo, largura normal, 400 e 600</p>
      <p style="margin: 8px 0 0; font-size: 16px; line-height: 1.6; color: #D7DCE8">Uma só família para tudo: estica para os títulos, encolhe para o texto. Gratuita no Google Fonts.</p>
    </div>
    <div style="border-radius: 18px; background: #0B0C0F; border: 1px solid #23262E; padding: 26px 28px; display: flex; align-items: center; gap: 30px">
      <div style="position: relative; width: 190px; height: 110px; flex-shrink: 0">
        <span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 40px; font-variation-settings: 'wdth' 120">39 €</span>
        <svg viewBox="0 0 190 110" width="190" height="110" aria-hidden="true" style="position: absolute; inset: 0">{ROUGH}<path d="M150 22 C 110 4, 30 10, 18 48 C 6 86, 90 104, 150 90 C 190 80, 186 34, 128 20" fill="none" stroke="{BLUE}" stroke-width="6" stroke-linecap="round" filter="url(#rk)"/></svg>
      </div>
      <div>
        <p style="margin: 0; font-weight: 700; font-size: 16px">O traço é a assinatura</p>
        <p style="margin: 6px 0 0; font-size: 14px; line-height: 1.55; color: #9AA3B8">O mesmo marcador da logo serve para circular um preço, sublinhar um achado ou marcar um “esgotado”. Sempre azul néon, sempre à mão.</p>
      </div>
    </div>
  </div>
</div>'''
open(f"{R}/R2-Marca.dc.html","w").write(page("Ronda 2 · Cores, letra e traço", 1440, 700, inner))
print("ok")
