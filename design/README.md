# Identidade visual — scripts

Estes scripts geram o logótipo, o selo animado e as variações (Natal). Foram criados numa sessão
com caminhos fixos; para voltar a correr:

1. Copiar `design/marca/*.py` para `/home/claude/r2/` e `design/font/cr_path.txt` para `/tmp/font/`
   (o `hero_anim.py` lê `/tmp/font/cr_path.txt`, que é o contorno das letras "CR" em Archivo wdth 125 / wght 900).
2. **Atenção:** `hero_anim.py` escreve `apps/web/public/brand/cr-logo-anim.svg` e `cr-logo.svg` ao ser importado.
   Para variações (ex.: Natal) usa-se uma cópia sem essa parte (`design/natal/hero_n.py`, em `/tmp/natal/`).
3. Precisa de Python com Playwright + Google Chrome (`/usr/bin/google-chrome`) e ffmpeg.

- `marca/` — partes do logo (`parts.py`: cores, fontes, `master()`, `icon()`, `badge()`), animação do logo com objetos a orbitar (`hero_anim.py`), páginas de apresentação.
- `selo/build.py` — selo redondo a girar ("COMMUNITY REP" à volta, CR ao centro, telemóvel/t-shirt/ténis a orbitar). Texto 24 s por volta, órbita 24 s, balão 6 s.
- `natal/` — versão de Natal (gorro no CR, prenda/árvore/bola a orbitar, neve, anel "COMMUNITY REP ✦ BOAS FESTAS", sem pontilhado vermelho e sem "Feliz Natal"). `wa.py` = foto do grupo WhatsApp 640; `selo.py gif|hq` = GIF Discord 400 px / MP4 1080p.
