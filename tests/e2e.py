"""Testes E2E do Community Rep (Playwright, Chrome do sistema).

Uso: python3 e2e.py <BASE_URL> [--mock-search]
--mock-search intercepta /api/search com dados realistas (para testar a UI sem a
chave do fornecedor, que só existe no Vercel). Sem a flag, usa a pesquisa real.
"""
import json, time, re, sys, os
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/")
MOCK = "--mock-search" in sys.argv
AI_ON = os.environ.get("NEXT_PUBLIC_AI_ENABLED") != "0"
GOOGLE_ON = bool(os.environ.get("NEXT_PUBLIC_GOOGLE_CLIENT_ID"))  # botão oficial do Google (simulado nos testes)
GOOGLE_TOKENS = []
GOOGLE_AUTH = []  # IA "em breve" quando desligada
OUT = os.environ.get("SHOTS", "/home/claude/tests/shots")
os.makedirs(OUT, exist_ok=True)

PAGES = ["/", "/pesquisa", "/planos", "/favoritos", "/historico", "/guias", "/faq", "/sobre",
         "/termos", "/privacidade", "/como-comprar", "/login", "/registo"]
VIEWPORTS = {"desktop": (1440, 900), "tablet": (834, 1112), "mobile": (390, 844)}
PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                    "1f15c4890000000d49444154789c6360f8cf500f0005020180a3e2d8a20000000049454e44ae426082")

results = []
def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

CONDS = [("全新", "Novo", "novo"), ("几乎全新", "Quase novo", "usado"), ("少量磕碰划痕", "Alguns riscos", "usado")]
def mock_items(page_no, sort=""):
    items = [{"id": f"9{page_no}{i:02d}12345678", "marketplace": "xianyu",
             "title": f"苹果 iPhone 13 128G 自用 {page_no}-{i}", "titlePt": f"iPhone 13 128GB uso próprio {page_no}-{i}",
             "priceCny": 1500 + i * 37, "image": f"https://img.test/{page_no}-{i}.png",
             "url": f"https://www.goofish.com/item?id=9{page_no}{i:02d}12345678",
             "sellerName": ["Loja Alfa", "Loja Beta", "Loja Gama"][i % 3], "location": "上海",
             "sellerReviews": [320, 45, 2][i % 3], "sellerPositiveRate": [99, 92, 100][i % 3],
             "trustedSeller": i % 3 == 0, "wants": [25, 4, 0][i % 3], "priceDropCny": 50 if i == 1 else None,
             "condition": CONDS[i % 3][0], "conditionPt": CONDS[i % 3][1], "conditionKind": CONDS[i % 3][2],
             "inspection": i % 2 == 0} for i in range(10)]
    if sort == "price_asc": items.sort(key=lambda x: x["priceCny"])
    if sort == "price_desc": items.sort(key=lambda x: -x["priceCny"])
    return items
SENT_SORTS = []

FEED_TERMS = []
FEED_DIA = []
SENT_PAGES = []
SENT_BODIES = []
LOJA_CALLS = []
QUOTA = {"plan": "pro", "plan_name": "Pro", "limit": 10, "used": 3, "remaining": 7, "resets_at": "2026-12-03T00:00:00Z", "period": "day", "is_admin": False}
QUOTA_FREE = {"plan": "free", "plan_name": "Grátis", "limit": 6, "used": 2, "remaining": 4, "resets_at": "2026-12-07T00:00:00Z", "period": "week", "is_admin": False}
AI_MOCK = {"ok": True, "analysis": {"risco": "medio", "resumo": "Anúncio consistente, mas o vendedor tem poucas vendas.", "estado": "Usado, bom estado", "alertas": ["Vendedor com poucas vendas"], "positivos": ["Inclui caixa original"], "pesoG": 600, "tipo": "eletronica"},
           "cost": {"itemEur": 100, "chinaPostEur": 0, "pesoG": 600, "dimCm": {"c": 22, "l": 14, "a": 9}, "categoria": {"code": "ELECTRONICS_CELL_PHONE", "label": "Eletrónicos › telemóvel"},
               "bloqueadas": [{"name": "HIPO-SFF-DHL-PT-1", "carrier": "DHL", "motivo": "Não aceita este tipo de produto"}], "lines": [
               {"name": "PT AIR DHL-HIPO-EUCR1T", "carrier": "DHL", "via": "Avião + terra", "days": "10–16 dias úteis", "shipEur": 18.5, "originalEur": 21.2, "impostos": "incluidos", "impostosLabel": "Impostos pré-pagos", "impostosChegadaEur": 0, "totalEur": 118.5, "cobradoG": 600, "volumetricoG": 400},
               {"name": "PT LND DPD-XB1", "carrier": "DPD", "via": "Terra", "days": "25–30 dias úteis", "shipEur": 40.1, "originalEur": 53.0, "impostos": "incluidos", "impostosLabel": "Isento de impostos", "impostosChegadaEur": 0, "totalEur": 140.1, "cobradoG": 3000, "volumetricoG": 400}]}}
def install_mocks(ctx, videos_novos=False, loja_lenta=False, logged=True, limit_reached=False, recent=None, providers=None, plan="pro", uid="u-test", favs_table=True, fav_store=None, billing=False, sub=None, sub_calls=None):
    ctx.route("https://img.test/**", lambda r: r.fulfill(status=200, content_type="image/png", body=PNG))
    if not MOCK:
        return
    # favoritos da conta guardados "no servidor" (dicionário por conta, partilhado entre contextos)
    store = fav_store if fav_store is not None else {}
    def fav_route(r):
        if not logged:
            return r.fulfill(status=401, content_type="application/json", body=json.dumps({"ok": False, "code": "AUTH_REQUIRED"}))
        if not favs_table:
            return r.fulfill(status=503, content_type="application/json", body=json.dumps({"ok": False, "code": "NO_TABLE"}))
        lst = store.setdefault(uid, [])
        if r.request.method == "GET":
            return r.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "items": lst}))
        if r.request.method == "POST":
            b = json.loads(r.request.post_data or "{}")
            for p_ in (b.get("items") or [b.get("product")]):
                if not any(x["id"] == p_["id"] for x in lst): lst.insert(0, p_)
            return r.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
        if r.request.method == "DELETE":
            from urllib.parse import urlparse as _up, parse_qs as _pq
            i = _pq(_up(r.request.url).query).get("id", [""])[0]
            store[uid] = [x for x in lst if x["id"] != i]
            return r.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
    ctx.route("**/api/favoritos**", fav_route)
    def sub_route(r):
        b = json.loads(r.request.post_data or "{}")
        if sub_calls is not None: sub_calls.append(b.get("acao"))
        if sub is not None and b.get("acao") in ("cancelar", "retomar"):
            sub["cancel_at_period_end"] = b["acao"] == "cancelar"
        return r.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
    ctx.route("**/api/assinatura", sub_route)
    me = {"user": {"id": uid, "email": "teste@cr.pt", "confirmed": True}, "quota": QUOTA if plan == "pro" else QUOTA_FREE, "recent": recent or []} if logged else {"user": None, "quota": None}
    ctx.route("**/api/ia/produto**", lambda r: r.fulfill(status=200 if plan == "pro" else 403, content_type="application/json",
              body=json.dumps(AI_MOCK if plan == "pro" else {"ok": False, "code": "PRO_REQUIRED", "error": "Pro"})))
    if providers is not None:
        ext = {k: (k in providers) for k in ["google", "facebook", "discord", "apple", "email"]}
        ctx.route("**/auth/v1/settings", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"external": ext})))
        def google_auth(r):
            from urllib.parse import urlparse, parse_qs
            q = {k: v[0] for k, v in parse_qs(urlparse(r.request.url).query).items()}
            GOOGLE_AUTH.append(q)
            dest = q.get("redirect_uri", "") + "#id_token=cabecalho.corpo.assinatura&state=" + q.get("state", "") + "&token_type=Bearer"
            r.fulfill(status=302, headers={"Location": dest}, body="")
        ctx.route("https://accounts.google.com/o/oauth2/v2/auth**", google_auth)
        def id_token(r):
            GOOGLE_TOKENS.append(json.loads(r.request.post_data or "{}"))
            exp = int(time.time()) + 3600
            r.fulfill(status=200, content_type="application/json", body=json.dumps({"access_token": "a.b.c", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "refresh_token": "r1",
                      "user": {"id": "u-google", "aud": "authenticated", "role": "authenticated", "email": "g@cr.pt", "app_metadata": {"provider": "google"}, "user_metadata": {}, "created_at": "2026-12-04T00:00:00Z"}}))
        ctx.route("**/auth/v1/token?grant_type=id_token**", id_token)
    def me_route(r):
        m = dict(me); m["billing"] = billing
        if logged and sub is not None: m["sub"] = sub
        return r.fulfill(status=200, content_type="application/json", body=json.dumps(m))
    ctx.route("**/api/me", me_route)
    if limit_reached:
        lim = dict(QUOTA, used=10, remaining=0)
        ctx.route("**/api/search", lambda r: r.fulfill(status=402, content_type="application/json", body=json.dumps({"ok": False, "code": "LIMIT", "error": "Chegaste ao limite de pesquisas deste mês.", "quota": lim})))
        return
    def handle(route):
        body = json.loads(route.request.post_data or "{}")
        p = int(body.get("page") or 1)
        SENT_SORTS.append(body.get("sort"))
        SENT_PAGES.append((body.get("q"), p, body.get("qZh"), bool(body.get("qSig"))))
        n = max(1, min(3, int(body.get("pages") or 1)))
        SENT_BODIES.append(body)
        f = body.get("filtro")
        if f:
            # como o servidor: junta páginas (até 6 por pedido) até haver 10 que passem nos filtros
            def passa(it):
                if f.get("novo") != f.get("usado"):
                    if f.get("novo") and it["conditionKind"] != "novo": return False
                    if f.get("usado") and it["conditionKind"] != "usado": return False
                if f.get("inspecao") and not it["inspection"]: return False
                if plan == "pro" and f.get("confiavel") and not it["trustedSeller"]: return False
                if plan == "pro" and f.get("melhores") and not (it["trustedSeller"] or (it["sellerReviews"] >= 5 and it["sellerPositiveRate"] >= 50)): return False
                return True
            max_page = 50 if plan == "pro" else 2
            if p > max_page:
                return route.fulfill(status=403, content_type="application/json", body=json.dumps({"ok": False, "code": "PRO_REQUIRED", "error": "Pro"}))
            found, pg, vistas = [], p, 0
            while pg <= max_page and vistas < 5 and len(found) < 10:
                found += [it for it in mock_items(pg, body.get("sort", "")) if passa(it)]
                vistas += 1; pg += 1
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({
                "ok": True, "items": found, "tookMs": 900, "provider": "mock", "query": "测试 " + str(body.get("q")), "qSig": "sig123",
                "lastPage": pg - 1, "hasMore": True, "filtrado": True, "scanned": vistas,
                **({} if body.get("refiltro") or p > 1 else {"quota": QUOTA if plan == "pro" else QUOTA_FREE})}))
        items = []
        for pg in range(p, p + n):
            its = mock_items(pg, body.get("sort", ""))
            if "poucos" in str(body.get("q")):
                its = its[:8]  # o Xianyu mistura cartões que não são produtos: 8 produtos, mas há mais páginas
            items += its
        extra = {"lastPage": p + n - 1, "hasMore": True}
        route.fulfill(status=200, content_type="application/json",
                      body=json.dumps({"ok": True, "quota": QUOTA if plan == "pro" else QUOTA_FREE, "items": items, "tookMs": 900, "provider": "mock", "query": "测试 " + str(body.get("q")), "qSig": "sig123", **extra}))
    ctx.route("**/api/search", handle)
    FIX = json.load(open("/home/claude/tests/detail-fixture.json"))
    ctx.route("https://img.alicdn.com/**", lambda r: r.fulfill(status=200, content_type="image/png", body=PNG))
    def produto(route):
        from urllib.parse import urlparse, parse_qs
        pid = parse_qs(urlparse(route.request.url).query).get("id", ["0"])[0]
        body = json.loads(json.dumps(FIX)); body["item"]["id"] = pid
        (body["item"].get("seller") or body["item"].setdefault("seller", {"nick": "Loja Alfa"}))["userId"] = "120188"
        route.fulfill(status=200, content_type="application/json", body=json.dumps(body))
    ctx.route("**/api/produto?*", produto)
    def feed(route):
        from urllib.parse import urlparse, parse_qs
        qs = parse_qs(urlparse(route.request.url).query)
        term = qs.get("q", [""])[0]; pg = int(qs.get("page", ["1"])[0])
        FEED_TERMS.append(term)
        items = mock_items(pg)
        h = abs(hash(term)) % 9000 + 1000
        for it in items:
            it["id"] = f"{h}{it['id']}"; it["titlePt"] = f"{term} · {it['titlePt']}"
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "quota": QUOTA, "items": items, "provider": "mock"}))
    ctx.route("**/api/feed?*", feed)
    def feed_dia(route):
        FEED_DIA.append(1)
        terms = [["手办", "Figuras"], ["球鞋", "Sapatilhas"], ["卫衣", "Hoodies"], ["机械键盘", "Teclado mecânico"], ["拍立得", "Câmara instantânea"], ["古着", "Roupa vintage"]]
        items = []
        for k, (zh, pt) in enumerate(terms):
            for it in mock_items(1):
                it["id"] = f"7{k}{it['id']}"; it["titlePt"] = f"{pt} do dia · {it['titlePt']}"; it["feedTerm"] = zh
                items.append(it)
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "day": "2026-12-04", "terms": terms, "items": items}))
    ctx.route("**/api/feed/dia", feed_dia)
    import datetime as _dtv
    _agora = _dtv.datetime.utcnow()
    _vids = [{"id": "00kbzuX3CmU", "title": "Como importar da China (antigo)", "published": "2026-08-11T10:00:00+00:00", "short": False}]
    if videos_novos:
        _vids = [{"id": "NOVOshort01", "title": "Short acabado de sair", "published": (_agora - _dtv.timedelta(hours=3)).strftime("%Y-%m-%dT%H:%M:%S+00:00"), "short": True}] + _vids
    ctx.route("**/api/videos", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"canal": "https://www.youtube.com/@poncidonioo", "videos": _vids})))
    def loja(route):
        if plan != "pro":
            return route.fulfill(status=403, content_type="application/json", body=json.dumps({"ok": False, "code": "PRO_REQUIRED"}))
        items = mock_items(1)
        for it in items: it["id"] = "77" + it["id"]; it["titlePt"] = "Da loja · " + it["titlePt"]
        LOJA_CALLS.append(route.request.url)
        if loja_lenta and "run=" not in route.request.url:
            return route.fulfill(status=202, content_type="application/json", body=json.dumps({"ok": False, "code": "PENDING", "run": "tok123", "userId": "120188", "url": "https://www.goofish.com/personal?userId=120188", "seller": {"nick": "Loja Alfa"}}))
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "userId": "120188", "url": "https://www.goofish.com/personal?userId=120188", "seller": {"nick": "Loja Alfa"}, "items": items}))
    ctx.route("**/api/loja?*", loja)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

    # 1) Todas as páginas × 3 tamanhos: estado HTTP, consola, overflow horizontal
    for vp, (w, h) in VIEWPORTS.items():
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=(vp == "mobile"), has_touch=(vp != "desktop"))
        install_mocks(ctx)
        for path in PAGES:
            page = ctx.new_page()
            errors = []
            page.on("console", lambda m, e=errors: m.type == "error" and e.append(m.text[:160]))
            page.on("pageerror", lambda ex, e=errors: e.append("pageerror: " + str(ex)[:160]))
            failed = []
            page.on("response", lambda r, f=failed: (r.status >= 400 and BASE in r.url) and f.append(f"{r.status} {r.url}"))
            resp = page.goto(BASE + path, wait_until="networkidle")
            page.wait_for_timeout(600)
            overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"[{vp}] {path} HTTP {resp.status}", resp.status == 200)
            check(f"[{vp}] {path} sem erros na consola", not errors, "; ".join(errors[:2]))
            check(f"[{vp}] {path} sem erros de rede", not failed, "; ".join(failed[:2]))
            check(f"[{vp}] {path} sem scroll horizontal", overflow <= 1, f"overflow={overflow}px")
            if path in ("/", "/login", "/favoritos", "/faq"):
                page.screenshot(path=f"{OUT}/{vp}{path.replace('/', '_') or '_home'}.png", full_page=False)
            page.close()
        ctx.close()

    # 1a) /faq em qualquer maiúscula e o endereço antigo /suporte
    ctx = browser.new_context(); install_mocks(ctx); page = ctx.new_page()
    for src in ["/faq", "/FAQ", "/Faq/", "/suporte"]:
        r = page.goto(BASE + src, wait_until="domcontentloaded")
        ok = page.url.rstrip("/").endswith("/faq") and r.status == 200
        check(f"[faq] {src} abre o FAQ", ok and page.get_by_text("Sobre a IA e o preço final").count() == 1 and page.get_by_text("Quantas pessoas já estão na comunidade?").count() == 1, page.url)
    ctx.close()

    # 1b) Sugestões da barra de pesquisa
    for vp, (w, h) in VIEWPORTS.items():
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=(vp == "mobile"), has_touch=(vp != "desktop"))
        install_mocks(ctx, recent=["casaco north"])
        page = ctx.new_page()
        page.goto(BASE + "/", wait_until="networkidle")
        box = page.locator('input[aria-label="Pesquisar produto"]')
        box.click()
        page.wait_for_timeout(300)
        lb = page.locator("#sugestoes-pesquisa")
        check(f"[{vp}] sugestões abrem com a barra vazia", lb.count() == 1 and "Experimenta" in lb.inner_text(), lb.inner_text()[:80] if lb.count() else "")
        check(f"[{vp}] sugestões mostram pesquisas recentes", lb.count() == 1 and "casaco north" in lb.inner_text())
        box.fill("tenis")
        page.wait_for_timeout(200)
        opts = page.locator('#sugestoes-pesquisa [role="option"]')
        txts = [opts.nth(i).inner_text() for i in range(opts.count())]
        check(f"[{vp}] escrever sem acento sugere 'Ténis…'", any(t.startswith("Ténis") for t in txts), str(txts))
        ov = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(f"[{vp}] sugestões sem scroll horizontal", ov <= 1, f"{ov}px")
        page.screenshot(path=f"{OUT}/{vp}_sugestoes.png")
        box.press("ArrowDown")
        box.press("Enter")
        page.wait_for_selector("article.product-card", timeout=60000)
        check(f"[{vp}] escolher sugestão faz a pesquisa", page.input_value('input[aria-label="Pesquisar produto"]') == txts[0] and lb.count() == 0, page.url)
        ctx.close()

    # 2) Fluxo de pesquisa → resultados → carregar mais → favorito → histórico
    for vp, (w, h) in VIEWPORTS.items():
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=(vp == "mobile"), has_touch=(vp != "desktop"))
        install_mocks(ctx)
        page = ctx.new_page()
        page.goto(BASE + "/", wait_until="networkidle")
        page.fill('input[aria-label="Pesquisar produto"]', "iphone")
        page.click('form[role="search"] button[type="submit"]')
        # espera pelos resultados (no início também há cartões do feed)
        page.wait_for_url("**/pesquisa?q=*", timeout=60000)
        page.wait_for_selector("text=Resultados para", timeout=60000)
        page.wait_for_timeout(800)
        n1 = page.locator("article.product-card").count()
        check(f"[{vp}] pesquisa devolve produtos", n1 >= 1, f"{n1} cartões")
        check(f"[{vp}] URL passa para /pesquisa?q=", "/pesquisa?q=iphone" in page.url, page.url)
        eur = page.locator("article.product-card").first.inner_text()
        check(f"[{vp}] preço em euros visível", "€" in eur, eur.replace("\n", " | ")[:120])
        href = page.locator('article.product-card a:has-text("HipoBuy")').first.get_attribute("href")
        check(f"[{vp}] botão HipoBuy direto com convite", href and "hipobuy.com/product/" in href and "inviteCode=F9WKIDYKC" in href, href)
        if MOCK:
            # a 1.ª resposta traz 10; se o ecrã ainda não está cheio, os outros 10 chegam logo a seguir
            check(f"[{vp}] a 1.ª página tem no máximo 20 produtos (10 de cada vez)", n1 in (10, 20), f"{n1} cartões")
        if n1 == 10:
            check(f"[{vp}] sem botões de página antes de acabar a página", page.locator('nav[aria-label="Páginas de resultados"]').count() == 0)
        inner = page.evaluate("[...document.querySelectorAll('main *')].filter(e => ['auto','scroll'].includes(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 20 && e.querySelector('article.product-card')).length")
        check(f"[{vp}] produtos sem caixa de scroll própria (scroll da página)", inner == 0, f"{inner} caixas")
        t1 = page.locator("article.product-card h3").first.inner_text()
        for _ in range(8):
            page.evaluate("window.scrollBy(0, 4000)"); page.wait_for_timeout(500)
            if page.locator("article.product-card").count() > n1: break
        page.wait_for_timeout(800)
        n2 = page.locator("article.product-card").count()
        check(f"[{vp}] ao descer a página fica completa", n2 == 20 if MOCK else n2 >= n1, f"{n1} → {n2}")
        if MOCK:
            check(f"[{vp}] a página fica com 20 produtos (2.ª página da API)", n2 == 20 and "2-0" in page.locator("article.product-card h3").nth(10).inner_text(), f"{n2}")
            nav = page.locator('nav[aria-label="Páginas de resultados"]')
            check(f"[{vp}] no fim da página aparecem os botões de página", nav.count() == 1)
        check(f"[{vp}] os primeiros produtos continuam lá", page.locator("article.product-card h3").first.inner_text() == t1)
        if MOCK:
            page.locator('nav[aria-label="Páginas de resultados"] button', has_text=re.compile(r"^2$")).click(); page.wait_for_timeout(1500)
            check(f"[{vp}] Pro: a página 2 abre com os produtos da 3.ª página da API", page.locator("article.product-card").count() in (10, 20) and "3-0" in page.locator("article.product-card h3").first.inner_text(), page.locator("article.product-card h3").first.inner_text()[:30])
            for _ in range(8):
                page.evaluate("window.scrollBy(0, 4000)"); page.wait_for_timeout(500)
                if page.locator("article.product-card").count() > 10: break
            page.wait_for_timeout(600)
            check(f"[{vp}] Pro: na página 2 o scroll também junta os outros 10", page.locator("article.product-card").count() == 20)
            page.locator('nav[aria-label="Páginas de resultados"] button', has_text="Anterior").click(); page.wait_for_timeout(1500)
            check(f"[{vp}] 'Anterior' volta à página 1", "1-0" in page.locator("article.product-card h3").first.inner_text())
        page.evaluate("window.scrollTo(0, 0)"); page.wait_for_timeout(300)
        if vp == "desktop":
            page.screenshot(path=f"{OUT}/desktop_resultados.png")
        first_title = page.locator("article.product-card h3").first.inner_text()
        page.locator('article.product-card button[aria-label="Guardar nos favoritos"]').first.click()
        page.wait_for_timeout(400)
        page.goto(BASE + "/favoritos", wait_until="networkidle")
        favs = page.locator("article.product-card").count()
        fav_title = page.locator("article.product-card h3").first.inner_text() if favs else ""
        check(f"[{vp}] favorito guardado aparece em /favoritos", favs == 1 and fav_title.strip() == first_title.strip(), f"{favs} favoritos; {first_title[:50]!r} vs {fav_title[:50]!r}")
        page.locator('article.product-card button[aria-label="Remover dos favoritos"]').first.click()
        page.wait_for_timeout(700)
        check(f"[{vp}] remover favorito esvazia a lista", page.locator("article.product-card").count() == 0)
        page.goto(BASE + "/historico", wait_until="networkidle")
        check(f"[{vp}] histórico regista a pesquisa", page.locator('a[href*="/pesquisa?q=iphone"]').count() >= 1)
        ctx.close()

    # 2a) Ordenação e filtros de estado
    def prices_on_page(page):
        txt = page.locator("article.product-card").all_inner_texts()
        import re as _re
        return [float(_re.search(r"(?m)^¥([\d.,]+)", t).group(1).replace(".", "").replace(",", ".")) for t in txt if _re.search(r"(?m)^¥", t)]
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    install_mocks(ctx)
    page = ctx.new_page()
    page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle")
    page.wait_for_selector("article.product-card", timeout=60000)
    for val, label in [("price_asc", "crescente"), ("price_desc", "decrescente")]:
        with page.expect_response(lambda r: r.url.endswith("/api/search"), timeout=90000):
            page.select_option("select", val)
        page.wait_for_selector("article.product-card", timeout=30000)
        page.wait_for_timeout(1500)
        ps = prices_on_page(page)
        # a caixa alta pode já ter carregado a 2.ª página; os dados de teste só vêm ordenados dentro de cada página
        first = ps[:10]
        ok_order = first == sorted(first, reverse=(val == "price_desc"))
        if MOCK:
            check(f"[sort] envia '{val}' ao servidor", SENT_SORTS and SENT_SORTS[-1] == val, str(SENT_SORTS[-3:]))
            check(f"[sort] mudar para '{val}' não gasta pesquisa (refiltro)", any(b.get("refiltro") is True and b.get("page") == 1 and b.get("sort") == val for b in SENT_BODIES))
        check(f"[sort] preço {label} fica por ordem", len(ps) >= 5 and ok_order, str(ps[:6]))
    with page.expect_response(lambda r: r.url.endswith("/api/search"), timeout=90000):
        page.select_option("select", "relevance")
    page.wait_for_selector("article.product-card", timeout=30000); page.wait_for_timeout(1500)
    n_all = page.locator("article.product-card").count()
    for key, badge in [("Novo", "Novo"), ("Com inspeção", "Com inspeção")]:
        import re as _re2
        cb = page.locator("aside label").filter(has=page.locator("span > span", has_text=_re2.compile(f"^{key}$"))).locator("input[type=checkbox]")
        cb.check(); page.wait_for_timeout(1300)
        cards = page.locator("article.product-card").all_inner_texts()
        # com scroll infinito a lista volta a encher com mais produtos que passam o filtro, por isso conta só se TODOS têm o selo
        ok_f = all(badge in c for c in cards)
        if not MOCK and len(cards) == 0:
            ok_f = page.locator("text=Nenhum dos").count() == 1  # mensagem + "Carregar mais"
        elif MOCK:
            ok_f = ok_f and len(cards) > 0
        check(f"[filtro] '{key}' só mostra anúncios marcados", ok_f, f"{len(cards)}/{n_all}")
        cb.uncheck(); page.wait_for_timeout(400)
    import re as _re3
    cb_u = page.locator("aside label").filter(has=page.locator("span > span", has_text=_re3.compile("^Usado$"))).locator("input[type=checkbox]"); cb_u.check()
    page.wait_for_timeout(1300)
    cards = page.locator("article.product-card").all_inner_texts()
    check("[filtro] 'Usado' exclui os novos", len(cards) > 0 and not any("\nNovo\n" in "\n" + c + "\n" for c in cards), f"{len(cards)} cartões")
    ctx.close()

    # 2c) Pesquisa por foto
    for vp, (w, h) in [("desktop", VIEWPORTS["desktop"]), ("mobile", VIEWPORTS["mobile"])]:
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=(vp == "mobile"), has_touch=(vp != "desktop"))
        install_mocks(ctx)
        sent = {}
        if MOCK:
            def foto(route, _req=None, sent=sent):
                body = json.loads(route.request.post_data or "{}")
                sent["len"] = len(body.get("image", ""))
                route.fulfill(status=200, content_type="application/json",
                              body=json.dumps({"ok": True, "labelPt": "Nintendo Switch OLED branca", "queryZh": "任天堂 Switch OLED 白色"}))
            ctx.route("**/api/pesquisa-foto", foto)
            orig = ctx  # pesquisa já mockada; regista o termo enviado
        page = ctx.new_page()
        reqs = []
        page.on("request", lambda r, reqs=reqs: r.url.endswith("/api/search") and reqs.append(json.loads(r.post_data or "{}").get("q")))
        page.goto(BASE + "/pesquisa", wait_until="networkidle")
        page.set_input_files('input[type=file][accept="image/*"]', "/home/claude/tests/foto.jpg")
        if MOCK:
            page.wait_for_selector("text=Pesquisa pela foto", timeout=20000)
            page.wait_for_selector("article.product-card", timeout=60000)
            check(f"[{vp}] foto é comprimida antes de enviar", 0 < sent.get("len", 0) < 400_000, f"{sent.get('len')} caracteres base64")
            check(f"[{vp}] foto → pesquisa com termos em chinês", "任天堂 Switch OLED 白色" in reqs, str(reqs))
            check(f"[{vp}] caixa mostra o nome em português", page.input_value('input[aria-label="Pesquisar produto"]') == "Nintendo Switch OLED branca")
            if vp == "mobile":
                page.screenshot(path=f"{OUT}/mobile_foto.png")
        else:
            try:
                page.wait_for_selector("text=/pesquisa por foto ainda não está ligada|Não reconheci|Pesquisa pela foto/", timeout=40000)
                check(f"[{vp}] foto sem chave/sem produto dá mensagem clara", True)
            except Exception:
                check(f"[{vp}] foto sem chave/sem produto dá mensagem clara", False)
        ctx.close()

    # 2b) Janela de detalhe do produto
    for vp, (w, h) in VIEWPORTS.items():
        ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=(vp == "mobile"), has_touch=(vp != "desktop"))
        install_mocks(ctx)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda ex, e=errors: e.append(str(ex)[:160]))
        page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle")
        page.wait_for_selector("article.product-card", timeout=60000)
        check(f"[{vp}] botão 中文 removido", page.locator('article.product-card button:has-text("中文")').count() == 0)
        check(f"[{vp}] botão copiar link mantido", page.locator('article.product-card button[aria-label="Copiar link"]').count() >= 1)
        url_before = page.url
        page.locator('article.product-card button[aria-label^="Ver detalhes"]').first.click()
        dlg = page.locator('[role="dialog"]')
        dlg.wait_for(timeout=10000)
        try:
            page.wait_for_selector('[role="dialog"] dl dt', timeout=60000)
            loaded = True
        except Exception:
            loaded = False
        txt = dlg.inner_text() if dlg.count() else ""
        check(f"[{vp}] detalhe abre com especificações", loaded and "Especificações" in txt, txt[:140].replace("\n", " | "))
        check(f"[{vp}] detalhe mostra descrição e vendedor", "Descrição do vendedor" in txt and "vendas" in txt)
        check(f"[{vp}] detalhe mostra preço em euros", "€" in txt)
        buy = page.locator('[role="dialog"] a:has-text("Comprar na HipoBuy")').get_attribute("href") or ""
        check(f"[{vp}] detalhe tem link HipoBuy com convite", "hipobuy.com/product/" in buy and "F9WKIDYKC" in buy, buy)
        nxt = page.locator('[role="dialog"] button[aria-label="Foto seguinte"]')
        if nxt.count():
            nxt.click(); page.wait_for_timeout(300)
            check(f"[{vp}] galeria avança para a foto 2", "2 /" in dlg.inner_text())
        ov = page.locator('[role="dialog"] .overflow-y-auto').evaluate("e => e.scrollWidth - e.clientWidth")
        check(f"[{vp}] detalhe sem scroll horizontal", ov <= 1, f"overflow={ov}px")
        if vp == "desktop":
            page.screenshot(path=f"{OUT}/desktop_detalhe.png")
        if vp == "mobile":
            page.screenshot(path=f"{OUT}/mobile_detalhe.png")
            page.locator('[role="dialog"] .overflow-y-auto').evaluate("e => e.scrollTo(0, 99999)")
            page.wait_for_timeout(300)
            page.screenshot(path=f"{OUT}/mobile_detalhe_fim.png")
        page.keyboard.press("Escape")
        try:
            page.wait_for_selector('[role="dialog"]', state="detached", timeout=3000); closed = True
        except Exception:
            closed = False
        check(f"[{vp}] Esc fecha o detalhe", closed)
        page.wait_for_timeout(300)
        check(f"[{vp}] continua na mesma página após fechar", page.url == url_before, page.url)
        page.locator('article.product-card h3 button').nth(1).click()
        page.locator('[role="dialog"]').wait_for(timeout=10000)
        page.go_back()
        try:
            page.wait_for_selector('[role="dialog"]', state="detached", timeout=3000); closed = True
        except Exception:
            closed = False
        check(f"[{vp}] botão voltar fecha o detalhe", closed and page.url == url_before, page.url)
        check(f"[{vp}] detalhe sem erros JS", not errors, "; ".join(errors[:2]))
        ctx.close()

    # 3) Menu móvel
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.goto(BASE + "/", wait_until="networkidle")
    page.click('button[aria-label="Abrir menu"]')
    page.wait_for_selector("#menu-movel")
    page.screenshot(path=f"{OUT}/mobile_menu.png")
    page.click('#menu-movel a[href="/guias"]')
    page.wait_for_url("**/guias")
    check("[mobile] menu abre e navega para Guias", page.url.endswith("/guias"))
    check("[mobile] menu tem a aba Planos", page.locator('#menu-movel a[href="/planos"]').count() + page.locator('header a[href="/planos"]').count() >= 1)
    try:
        page.wait_for_selector("#menu-movel", state="detached", timeout=3000)
        closed = True
    except Exception:
        closed = False
    check("[mobile] menu fecha após navegar", closed)
    ctx.close()

    # 4) Autenticação (sem credenciais reais): validação e resposta do Supabase
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    page.goto(BASE + "/login", wait_until="networkidle")
    check("[auth] formulário de login presente", page.locator('input[type="email"]').count() == 1 and page.locator('input[type="password"]').count() == 1)
    page.fill('input[type="email"]', "nao-e-email")
    page.fill('input[type="password"]', "12345678")
    page.click('button[type="submit"]')
    page.wait_for_timeout(600)
    check("[auth] valida email inválido", "não parece válido" in page.content())
    page.fill('input[type="email"]', "teste-inexistente@example.com")
    page.click('button[type="submit"]')
    page.wait_for_selector("text=Email ou palavra-passe errados", timeout=15000)
    check("[auth] Supabase responde e mostra credenciais erradas", True)
    ctx.close()

    # Títulos que chegam depois da pesquisa (tradução lenta)
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx)
        def slow_titles(r):
            b = json.loads(r.request.post_data or "{}")
            if not b.get("pages"): return r.fallback()
            body = json.loads(json.dumps({"ok": True, "quota": QUOTA, "items": [dict(it, titlePt=None) for it in mock_items(1, "")], "lastPage": 3, "hasMore": True, "pendingTitles": True, "query": "测试", "qSig": "s"}))
            return r.fulfill(status=200, content_type="application/json", body=json.dumps(body))
        ctx.route("**/api/search", slow_titles)
        tit = []
        def titulos(r):
            b = json.loads(r.request.post_data or "{}"); tit.append(len(b.get("titles", [])))
            return r.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "map": {t: "Título traduzido " + str(i) for i, t in enumerate(b.get("titles", []))}}))
        ctx.route("**/api/titulos", titulos)
        page = ctx.new_page(); page.goto(BASE + "/pesquisa?q=lento&m=xianyu", wait_until="networkidle"); page.wait_for_timeout(1500)
        check("[rapidez] títulos em falta são pedidos depois e aparecem em português", bool(tit) and page.get_by_text(re.compile("Título traduzido")).count() >= 1, str(tit))
        ctx.close()

    # Notificações de vídeos novos do canal
    if MOCK:
        for vp, (w, h) in [("mobile", (390, 844)), ("desktop", (1280, 900))]:
            ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=(vp == "mobile"), has_touch=(vp == "mobile")); install_mocks(ctx, videos_novos=True)
            page = ctx.new_page(); page.goto(BASE + "/", wait_until="networkidle"); page.wait_for_timeout(1200)
            bell = page.locator('button[aria-label^="Notificações"]')
            check(f"[notif {vp}] sino mostra 1 novidade", bell.count() == 1 and "1 nova" in (bell.get_attribute("aria-label") or ""), bell.get_attribute("aria-label") if bell.count() else "sem sino")
            check(f"[notif {vp}] aviso no ecrã do Short novo", page.get_by_text(re.compile("Short novo no canal")).count() >= 1)
            ov = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(f"[notif {vp}] barra do topo sem scroll horizontal", ov <= 1, f"{ov}px")
            bell.click(); page.wait_for_timeout(500)
            dlg = page.locator('[role=dialog][aria-label="Notificações"]')
            check(f"[notif {vp}] lista abre com o vídeo novo", dlg.count() == 1 and "Short acabado de sair" in dlg.inner_text())
            page.screenshot(path=f"{OUT}/notif_{vp}.png")
            page.keyboard.press("Escape"); page.reload(wait_until="networkidle"); page.wait_for_timeout(1200)
            b2 = page.locator('button[aria-label^="Notificações"]')
            check(f"[notif {vp}] depois de ver, deixa de contar e não repete o aviso", b2.count() == 1 and b2.get_attribute("aria-label") == "Notificações" and page.get_by_text(re.compile("Short novo no canal")).count() == 0)
            ctx.close()

    # Páginas legais
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); install_mocks(ctx)
    page = ctx.new_page()
    page.goto(BASE + "/termos", wait_until="networkidle"); t = page.inner_text("main")
    check("[legal] termos: renovação automática, aviso 3 dias, 14 dias, cancelar", all(x in t for x in ["renova-se automaticamente", "3 dias antes", "14 dias", "Cancelar assinatura", "Livro de Reclamações"]))
    check("[legal] sem dados preenchidos: não mostra NIF/morada, só o email", "NIF" not in t and "preencher" not in t and "Informação legal" not in t and "communityreppt@gmail.com" in t)
    check("[legal] rodapé sem link de Informação legal", "Informação legal" not in page.inner_text("footer"))
    hrefs = page.eval_on_selector_all("footer ul a", "els => els.map(e => e.getAttribute('href'))")
    check("[rodapé] sem links repetidos", len(hrefs) == len(set(hrefs)), str(hrefs))
    page.goto(BASE + "/cookies", wait_until="networkidle")
    check("[legal] página de cookies existe", "Política de cookies" in page.inner_text("main") and "estritamente necessários" in page.inner_text("main"))
    page.goto(BASE + "/privacidade", wait_until="networkidle")
    check("[legal] privacidade fala de Stripe e direitos", "Stripe" in page.inner_text("main") and "CNPD" in page.inner_text("main"))
    ov = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check("[legal] sem scroll horizontal no telemóvel", ov <= 1, f"{ov}px")
    ctx.close()

    # Subscrição: pagamentos desligados → "em breve"; ligados → assinar, cancelar, retomar, aviso de renovação
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, plan="free")
        page = ctx.new_page(); page.goto(BASE + "/planos", wait_until="networkidle"); page.wait_for_timeout(500)
        check("[stripe] desligado: Pro mostra 'em breve' e sem botão de assinar", page.get_by_text("Pagamento com cartão em breve.").count() >= 1 and page.get_by_role("button", name="Assinar o Pro").count() == 0)
        ctx.close()
        calls = []
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, plan="free", billing=True, sub_calls=calls)
        page = ctx.new_page(); page.goto(BASE + "/planos", wait_until="networkidle"); page.wait_for_timeout(500)
        page.get_by_role("button", name="Assinar o Pro").first.click(); page.wait_for_timeout(600)
        check("[stripe] ligado: 'Assinar o Pro' pede a página de pagamento", calls == ["assinar"], str(calls))
        ctx.close()
        import datetime as _dt
        soon = (_dt.datetime.utcnow() + _dt.timedelta(days=2)).isoformat() + "Z"
        sub = {"status": "active", "renews_at": soon, "cancel_at_period_end": False, "first_paid_at": "2026-11-05T10:00:00Z"}
        calls = []
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); install_mocks(ctx, plan="pro", billing=True, sub=sub, sub_calls=calls)
        page = ctx.new_page(); page.goto(BASE + "/", wait_until="networkidle"); page.wait_for_timeout(600)
        check("[stripe] aviso de renovação aparece 3 dias antes", page.get_by_text(re.compile("A tua subscrição Pro renova")).count() == 1)
        page.screenshot(path=f"{OUT}/aviso_renovacao.png")
        page.goto(BASE + "/planos", wait_until="networkidle"); page.wait_for_timeout(600)
        check("[stripe] painel mostra renovação automática", page.get_by_text(re.compile("Renova automaticamente")).count() == 1)
        page.get_by_role("button", name="Cancelar assinatura").click(); page.wait_for_timeout(300)
        page.get_by_role("button", name="Sim, cancelar").click(); page.wait_for_timeout(900)
        check("[stripe] cancelar pede confirmação e cancela", calls == ["cancelar"] and page.get_by_text(re.compile("Cancelada. Tens o Pro até")).count() == 1, str(calls))
        page.screenshot(path=f"{OUT}/subscricao_cancelada.png", full_page=False)
        page.get_by_role("button", name="Retomar assinatura").click(); page.wait_for_timeout(900)
        check("[stripe] retomar volta a ativar a renovação", calls[-1] == "retomar" and page.get_by_text(re.compile("Renova automaticamente")).count() == 1)
        ctx.close()
        later = (_dt.datetime.utcnow() + _dt.timedelta(days=20)).isoformat() + "Z"
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, plan="pro", billing=True, sub={"status": "active", "renews_at": later, "cancel_at_period_end": False, "first_paid_at": None})
        page = ctx.new_page(); page.goto(BASE + "/", wait_until="networkidle"); page.wait_for_timeout(600)
        check("[stripe] sem aviso quando faltam mais de 3 dias", page.get_by_text(re.compile("A tua subscrição Pro renova")).count() == 0)
        ctx.close()

    # Favoritos sempre da conta
    if MOCK:
        shared = {}
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, logged=False, providers=["google", "discord"])
        page = ctx.new_page(); page.goto(BASE + "/", wait_until="networkidle")
        page.evaluate("""localStorage.setItem('community_app_favorites', JSON.stringify([{id:'fantasma',marketplace:'xianyu',title:'Favorito antigo do dispositivo',priceCny:10,image:'',url:''}]))""")
        page.goto(BASE + "/favoritos", wait_until="networkidle"); page.wait_for_timeout(600)
        check("[favoritos] sem sessão não aparece nenhum favorito (nem os antigos do dispositivo)", page.locator("article.product-card").count() == 0 and page.get_by_text("Entra para ver os teus favoritos").count() == 1)
        check("[favoritos] favoritos antigos do dispositivo são apagados", page.evaluate("localStorage.getItem('community_app_favorites')") is None)
        ctx.close()
        # conta A guarda um favorito; conta B no MESMO navegador não o vê; A noutro navegador vê-o
        ctxA = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctxA, uid="conta-a", fav_store=shared)
        pa = ctxA.new_page(); pa.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); pa.wait_for_selector("article.product-card", timeout=60000)
        t = pa.locator("article.product-card h3").first.inner_text()
        pa.locator('article.product-card button[aria-label="Guardar nos favoritos"]').first.click(); pa.wait_for_timeout(800)
        check("[favoritos] guardar grava na conta (servidor)", len(shared.get("conta-a", [])) == 1)
        state = ctxA.storage_state(); ctxA.close()
        ctxB = browser.new_context(viewport={"width": 1280, "height": 900}, storage_state=state); install_mocks(ctxB, uid="conta-b", fav_store=shared)
        pb = ctxB.new_page(); pb.goto(BASE + "/favoritos", wait_until="networkidle"); pb.wait_for_timeout(800)
        check("[favoritos] outra conta no mesmo navegador não vê os favoritos da primeira", pb.locator("article.product-card").count() == 0)
        ctxB.close()
        ctxA2 = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True); install_mocks(ctxA2, uid="conta-a", fav_store=shared)
        pa2 = ctxA2.new_page(); pa2.goto(BASE + "/favoritos", wait_until="networkidle"); pa2.wait_for_timeout(800)
        check("[favoritos] a mesma conta noutro dispositivo vê o favorito", pa2.locator("article.product-card").count() == 1 and pa2.locator("article.product-card h3").first.inner_text().lower() == t.lower())
        ctxA2.close()
        # tabela ainda não criada: guarda no dispositivo separado por conta, e sobe quando a tabela existir
        ctxL = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctxL, uid="conta-c", favs_table=False, fav_store=shared)
        pl = ctxL.new_page(); pl.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); pl.wait_for_selector("article.product-card", timeout=60000)
        pl.locator('article.product-card button[aria-label="Guardar nos favoritos"]').first.click(); pl.wait_for_timeout(600)
        pl.goto(BASE + "/favoritos", wait_until="networkidle"); pl.wait_for_timeout(600)
        check("[favoritos] sem tabela ainda: o favorito fica guardado para esta conta", pl.locator("article.product-card").count() == 1 and pl.evaluate("!!localStorage.getItem('cr_favoritos_conta-c')"))
        st = ctxL.storage_state(); ctxL.close()
        ctxL2 = browser.new_context(viewport={"width": 1280, "height": 900}, storage_state=st); install_mocks(ctxL2, uid="conta-c", favs_table=True, fav_store=shared)
        pl2 = ctxL2.new_page(); pl2.goto(BASE + "/favoritos", wait_until="networkidle"); pl2.wait_for_timeout(1000)
        check("[favoritos] quando a tabela existe, os favoritos do dispositivo sobem para a conta", len(shared.get("conta-c", [])) == 1 and pl2.locator("article.product-card").count() == 1 and not pl2.evaluate("!!localStorage.getItem('cr_favoritos_conta-c')"))
        ctxL2.close()

    # Conta obrigatória para pesquisar / ver produtos; limite do plano
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, logged=False, providers=["google", "discord"]); page = ctx.new_page()
        sreqs = []; page.on("request", lambda r: r.url.endswith("/api/search") and sreqs.append(1))
        page.goto(BASE + "/", wait_until="networkidle")
        page.get_by_label("Pesquisar produto").first.fill("iphone"); page.get_by_label("Pesquisar produto").first.press("Enter"); page.wait_for_timeout(1200)
        dlg = page.get_by_role("dialog")
        check("[conta] sem sessão, pesquisar abre a janela de login", dlg.count() == 1 and "entra para pesquisar" in dlg.inner_text().lower(), dlg.inner_text()[:80] if dlg.count() else "sem janela")
        check("[conta] a janela tem Google e Discord", dlg.count() == 1 and dlg.get_by_role("button", name="Continuar com Google").count() == 1 and dlg.get_by_role("button", name="Continuar com Discord").count() == 1)
        check("[conta] sem sessão não chama a API de pesquisa", len(sreqs) == 0, f"{len(sreqs)} pedidos")
        href = dlg.get_by_role("link", name="criar conta").get_attribute("href") if dlg.count() else ""
        check("[conta] 'criar conta' por email leva ao registo e volta depois", (href or "").startswith("/registo?next="), href)
        page.keyboard.press("Escape"); page.wait_for_timeout(500)
        check("[conta] Esc fecha a janela", page.get_by_role("dialog").count() == 0)
        page.wait_for_selector("article.product-card", timeout=30000)
        page.locator("article.product-card").first.get_by_role("button", name=re.compile("Ver detalhes", re.I)).first.click(); page.wait_for_timeout(1000)
        dlg = page.get_by_role("dialog")
        check("[conta] clicar num produto do feed pede login", dlg.count() == 1 and "Entra para ver este produto".lower() in dlg.inner_text().lower(), dlg.inner_text()[:60] if dlg.count() else "sem janela")
        page.keyboard.press("Escape"); page.wait_for_timeout(500)
        popups = []; ctx.on("page", lambda pg: popups.append(pg))
        page.locator('article.product-card a:has-text("HipoBuy")').first.click(); page.wait_for_timeout(900)
        dlg = page.get_by_role("dialog")
        check("[conta] sem sessão, o botão HipoBuy pede login e não abre a HipoBuy", dlg.count() == 1 and "entra para continuar" in dlg.inner_text().lower() and not popups, f"{len(popups)} separadores")
        page.keyboard.press("Escape"); page.wait_for_timeout(500)
        page.locator('article.product-card button[aria-label="Guardar nos favoritos"]').first.click(); page.wait_for_timeout(600)
        check("[conta] sem sessão, favoritar pede login", page.get_by_role("dialog").count() == 1)
        page.keyboard.press("Escape"); page.wait_for_timeout(500)
        page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_timeout(1200)
        check("[conta] abrir /pesquisa?q= sem sessão pede conta e não pesquisa", page.get_by_role("dialog").count() == 1 and len(sreqs) == 0)
        ctx.close()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx); page = ctx.new_page()
        page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_selector("article.product-card", timeout=30000)
        note = page.get_by_text(re.compile("Restam 7 de 10 pesquisas hoje"))
        check("[conta] com sessão mostra quantas pesquisas restam", note.count() >= 1)
        ctx.close()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, limit_reached=True); page = ctx.new_page()
        page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_timeout(2000)
        dlg = page.get_by_role("dialog")
        check("[conta] no limite mostra 'Chegaste ao limite' com os planos", dlg.count() == 1 and "Chegaste ao limite".lower() in dlg.inner_text().lower() and "Usaste 10 de 10" in dlg.inner_text(), dlg.inner_text()[:100] if dlg.count() else "sem janela")
        ctx.close()

    # Endereço antigo da Vercel reencaminha as páginas para o domínio próprio (a API continua)
    import urllib.request as _ur
    class _NoRedir(_ur.HTTPRedirectHandler):
        def redirect_request(self, *a, **k): return None
    _op = _ur.build_opener(_NoRedir)
    def _get(path, host):
        rq = _ur.Request(BASE + path, headers={"Host": host})
        try: r = _op.open(rq); return r.status, r.headers.get("Location")
        except _ur.HTTPError as e: return e.code, e.headers.get("Location")
    st, loc = _get("/pesquisa?q=t%C3%A9nis", "community-app-gules-beta.vercel.app")
    redir = "REDIRECIONAR_PARA_DOMINIO = true" in open(os.path.join(os.path.dirname(__file__), "..", "apps", "web", "middleware.ts")).read()
    if redir:
        check("[dominio] endereço antigo leva para www.communityrep.pt (mesma página)", st == 308 and loc == "https://www.communityrep.pt/pesquisa?q=t%C3%A9nis", f"{st} {loc}")
    else:  # domínio desligado: o endereço da Vercel tem de abrir normalmente
        check("[dominio] sem domínio próprio, o endereço da Vercel abre sem redirecionar", st == 200 and not loc, f"{st} {loc}")
    st, loc = _get("/api/videos", "community-app-gules-beta.vercel.app")
    check("[dominio] a API continua a responder no endereço antigo", st != 308, f"{st} {loc}")
    st, loc = _get("/", "localhost:3100")
    check("[dominio] o endereço normal não é reencaminhado", st == 200, f"{st} {loc}")

    # Botões de login social só quando o fornecedor está ligado
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, logged=False, providers=[]); page = ctx.new_page()
        page.goto(BASE + "/login", wait_until="networkidle"); page.wait_for_timeout(800)
        check("[social] sem fornecedores ligados não mostra botões", page.get_by_role("button", name=re.compile("Continuar com")).count() == 0)
        ctx.close()
        ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, logged=False, providers=["google", "discord"]); page = ctx.new_page()
        page.goto(BASE + "/login", wait_until="networkidle"); page.wait_for_timeout(800)
        names = page.get_by_role("button", name=re.compile("Continuar com")).all_inner_texts()
        check("[social] mostra só os fornecedores ligados", [n.strip() for n in names] == ["Continuar com Google", "Continuar com Discord"], str(names))
        ctx.close()
        if GOOGLE_ON:
            import hashlib
            ctx = browser.new_context(viewport={"width": 1280, "height": 900}); install_mocks(ctx, logged=False, providers=["google"]); page = ctx.new_page()
            GOOGLE_TOKENS.clear(); GOOGLE_AUTH.clear()
            page.goto(BASE + "/login?next=/planos", wait_until="networkidle"); page.wait_for_timeout(800)
            check("[google] botão do site (sem mostrar a conta do Google)", page.get_by_role("button", name="Continuar com Google").count() == 1 and page.locator("iframe[src*='accounts.google.com']").count() == 0)
            page.get_by_role("button", name="Continuar com Google").click(); page.wait_for_timeout(2500)
            a = GOOGLE_AUTH[0] if GOOGLE_AUTH else {}
            check("[google] o Google devolve a pessoa a este site (/auth/google), não ao supabase.co", a.get("redirect_uri") == BASE + "/auth/google" and a.get("response_type") == "id_token" and a.get("client_id") == os.environ["NEXT_PUBLIC_GOOGLE_CLIENT_ID"], str(a)[:160])
            t = GOOGLE_TOKENS[0] if GOOGLE_TOKENS else {}
            check("[google] entra na Supabase com o token do Google", t.get("provider") == "google" and t.get("id_token") == "cabecalho.corpo.assinatura", str(t)[:120])
            check("[google] o nonce confere com o que foi dado ao Google", bool(t.get("nonce")) and hashlib.sha256(t["nonce"].encode()).hexdigest() == a.get("nonce"))
            check("[google] depois de entrar volta para a página pedida e tira o token do endereço", page.url.rstrip("/").endswith("/planos") and "id_token" not in page.url, page.url)
            # ataque: alguém manda um link com um token e um state que não foram pedidos neste separador
            GOOGLE_TOKENS.clear()
            page.goto(BASE + "/auth/google#id_token=token.do.atacante&state=qualquer"); page.wait_for_timeout(2000)
            check("[google] recusa token com state que não foi pedido aqui (login forçado)", not GOOGLE_TOKENS and "/login" in page.url and "erro=google" in page.url, page.url)
            check("[google] mostra o erro ao voltar ao login", "Não foi possível entrar com o Google" in page.inner_text("body"))
            # ataque: desviar para outro site depois do login
            for mau in ["//evil.example", "/\\evil.example", "https://evil.example"]:
                GOOGLE_TOKENS.clear(); GOOGLE_AUTH.clear()
                page.goto(BASE + "/login?next=" + mau, wait_until="networkidle"); page.wait_for_timeout(600)
                page.get_by_role("button", name="Continuar com Google").click(); page.wait_for_timeout(2500)
                check(f"[google] next={mau} não leva para fora do site", page.url.startswith(BASE + "/") and "evil" not in page.url, page.url)
            ctx.close()

    # Selos do vendedor e "Melhores lojas"
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx); page = ctx.new_page()
        page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_selector("article.product-card", timeout=30000)
        first = page.locator("article.product-card").first.inner_text()
        check("[selos] cartão mostra 'Vendedor confiável'", "Vendedor confiável" in first, first.replace("\n", " | ")[:140])
        check("[selos] cartão mostra 'Mais procurado'", "Mais procurado" in first, first.replace("\n", " | ")[:140])
        shops = page.locator("#melhores-lojas").count()
        check("[lojas] secção 'Melhores lojas' aparece", shops == 1)
        names = page.locator('section[aria-labelledby="melhores-lojas"] li button').all_inner_texts()
        check("[lojas] loja confiável em 1.º lugar", bool(names) and "Loja Alfa" in names[0], str([n.split(chr(10))[1] for n in names if chr(10) in n]))
        page.wait_for_timeout(1500)
        page.locator('section[aria-labelledby="melhores-lojas"] li button').first.click(); page.wait_for_timeout(1500)
        dlg = page.locator('[role=dialog][aria-labelledby=loja-titulo]')
        check("[lojas] tocar numa loja abre a loja completa", dlg.count() == 1 and "Da loja" in dlg.inner_text() and "Abrir no Xianyu" in dlg.inner_text(), dlg.inner_text()[:80] if dlg.count() else "sem janela")
        dlg.get_by_text("Ver só os produtos desta loja na pesquisa atual").click(); page.wait_for_timeout(1200)
        txts = page.locator("article.product-card").all_inner_texts()
        check("[lojas] 'só desta pesquisa' filtra pelo vendedor", len(txts) > 0 and all("Loja Alfa" in t for t in txts), f"{len(txts)} cartões")
        page.locator('section[aria-labelledby="melhores-lojas"] button:has-text("Ver todos")').click(); page.wait_for_timeout(600)
        check("[lojas] 'Ver todos' volta a mostrar tudo", page.locator("article.product-card").count() > len(txts))
        import re as _re3
        def filtro_loja(nome):
            cb = page.locator("aside label").filter(has=page.locator("span > span", has_text=_re3.compile(f"^{nome}$"))).locator("input[type=checkbox]")
            return cb
        n_all = page.locator("article.product-card").count()
        filtro_loja("Melhores lojas").check(); page.wait_for_timeout(1500)
        t1 = page.locator("article.product-card").all_inner_texts()
        check("[filtro lojas] 'Melhores lojas' tira a loja sem historial", len(t1) > 0 and not any("Loja Gama" in t for t in t1), f"{len(t1)} cartões")
        filtro_loja("Melhores lojas").uncheck(); filtro_loja("Vendedor confiável").check(); page.wait_for_timeout(1500)
        t2 = page.locator("article.product-card").all_inner_texts()
        check("[filtro lojas] 'Vendedor confiável' só mostra vendedores confiáveis", len(t2) > 0 and all("Loja Alfa" in t for t in t2), f"{len(t2)} cartões")
        filtro_loja("Vendedor confiável").uncheck(); page.wait_for_timeout(800)
        ctx.close()

    # Bugs reportados: filtros na hora + mais produtos sozinhos, loja lenta, scroll depois da loja, menu
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, loja_lenta=True); page = ctx.new_page()
        page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_selector("article.product-card", timeout=30000); page.wait_for_timeout(800)
        check("[xianyu] sem abas nem filtro de outros marketplaces", page.locator('[role=group][aria-label=Marketplace]').count() == 0 and page.get_by_text("Taobao").count() == 0 and page.get_by_text("Weidian").count() == 0)
        check("[filtros] sem botão 'Aplicar filtros' (aplicam-se sozinhos)", page.locator('aside button:has-text("Aplicar filtros")').count() == 0)
        n0 = len(SENT_PAGES)
        import re as _re5
        for nome in ("Novo", "Com inspeção"):
            page.locator("aside label").filter(has=page.locator("span > span", has_text=_re5.compile(f"^{nome}$"))).locator("input[type=checkbox]").check()
        page.wait_for_timeout(3500)
        cards = page.locator("article.product-card").all_inner_texts()
        maxp = max(x[1] for x in SENT_PAGES[n0:]) if SENT_PAGES[n0:] else 0
        check("[filtros] 'Novo' + 'Com inspeção' aplicam-se na hora", len(cards) >= 1 and all("Novo" in c and "Com inspeção" in c for c in cards), f"{len(cards)} cartões, página máx. pedida {maxp}")
        check("[filtros] aparece 'Limpar filtros'", page.locator('aside button:has-text("Limpar filtros")').count() == 1)
        fb = [b for b in SENT_BODIES if b.get("filtro")]
        check("[filtros] pedem ao servidor a mesma pesquisa sem gastar (refiltro + pesquisa assinada)", bool(fb) and fb[0].get("refiltro") is True and fb[0].get("qSig") == "sig123", str(fb[:1])[:160])
        check("[filtros] juntam produtos de várias páginas (não fica com 1 ou 2)", len(cards) >= 8, f"{len(cards)} cartões")
        page.locator('aside button:has-text("Limpar filtros")').click(); page.wait_for_timeout(800)
        page.wait_for_timeout(1500)
        todos = page.locator("article.product-card").all_inner_texts()
        check("[filtros] 'Limpar filtros' mostra tudo outra vez", len(todos) >= 10 and any("Novo" not in c for c in todos), f"{len(todos)} cartões")
        # loja que demora: o site continua a perguntar até chegar
        page.evaluate("window.scrollTo(0, 0)")
        LOJA_CALLS.clear()
        page.locator('section[aria-labelledby="melhores-lojas"] li button').first.click(); page.wait_for_timeout(2500)
        dlg = page.locator('[role=dialog][aria-labelledby=loja-titulo]')
        check("[loja] leitura demorada: continua e mostra os produtos", dlg.count() == 1 and "Da loja" in dlg.inner_text() and any("run=" in u for u in LOJA_CALLS), str(LOJA_CALLS))
        page.keyboard.press("Escape"); page.wait_for_timeout(600)
        check("[loja] depois de fechar a loja o scroll da página volta", page.evaluate("document.body.style.overflow") == "")
        y0 = page.evaluate("window.scrollY"); page.mouse.wheel(0, 900); page.wait_for_timeout(500)
        check("[loja] a página rola depois de fechar a loja", page.evaluate("window.scrollY") > y0)
        # produto → ver loja → fechar: era aqui que o site ficava preso
        page.locator("article.product-card").first.locator("button").first.click(); page.wait_for_timeout(1500)
        ver = page.get_by_role("button", name="Ver loja do vendedor")
        if ver.count():
            ver.first.click(); page.wait_for_timeout(2500)
            page.keyboard.press("Escape"); page.wait_for_timeout(700)
            check("[loja] produto → loja → fechar não deixa a página presa", page.evaluate("document.body.style.overflow") == "" and page.locator('[role=dialog]').count() == 0)
        else:
            check("[loja] botão 'Ver loja do vendedor' no produto", False, "sem botão")
        nav = page.locator("header nav").inner_text()
        check("[menu] 'FAQ' em vez de 'Suporte'", "FAQ" in nav and "Suporte" not in nav, nav[:120])
        check("[rodapé] sem 'Novidades'", page.locator("footer").get_by_text("Novidades", exact=True).count() == 0)
        ctx.close()

    # Feed "Para ti" na página inicial (antes de pesquisar)
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx); page = ctx.new_page()
        FEED_TERMS.clear(); FEED_DIA.clear()
        page.goto(BASE + "/", wait_until="networkidle"); page.wait_for_selector("article.product-card", timeout=30000)
        check("[feed] título 'Recomendados do Xianyu'", page.locator("#para-ti").inner_text().strip().lower() == "recomendados do xianyu", page.locator("#para-ti").inner_text())
        import re as _re3
        check("[feed] abre com o feed do dia (um só pedido, em cache)", len(FEED_DIA) == 1 and len(FEED_TERMS) == 0 and page.get_by_text(re.compile("do dia ·")).count() >= 1, f"{len(FEED_DIA)} / {FEED_TERMS[:3]}")
        n_feed = page.locator("article.product-card").count()
        check("[feed] mostra produtos antes de pesquisar", n_feed >= 10, f"{n_feed} cartões")
        # no PC o feed rola dentro da sua caixa (como os resultados); no telemóvel rola a página
        page.evaluate("(()=>{const b=document.querySelector('section[aria-labelledby=para-ti] .results-scroll'); if(b && getComputedStyle(b).overflowY==='auto') b.scrollTop=1e6; else window.scrollTo(0,document.body.scrollHeight)})()"); page.wait_for_timeout(2500)
        check("[feed] carrega mais ao descer", page.locator("article.product-card").count() > n_feed, f"{n_feed} → {page.locator('article.product-card').count()}")
        for _ in range(8):
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)"); page.wait_for_timeout(1200)
        n_inf = page.locator("article.product-card").count()
        check("[feed] scroll infinito troca de termos", n_inf > 100 and len(set(FEED_TERMS)) >= 4 and all(_re3.search(r"[\u4e00-\u9fff]", t) for t in FEED_TERMS[:4]), f"{n_inf} cartões; {len(set(FEED_TERMS))} termos")
        check("[feed] rola com a página (sem caixa própria)", page.locator("section[aria-labelledby=para-ti] .results-scroll").count() == 0)
        ctx.close()
        # o feed é aleatório, não segue as pesquisas da conta (para incentivar a pesquisar)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, recent=["ténis jordan"]); page = ctx.new_page()
        FEED_TERMS.clear(); FEED_DIA.clear()
        page.goto(BASE + "/", wait_until="networkidle"); page.wait_for_selector("article.product-card", timeout=30000)
        check("[feed] não usa o histórico da conta", "ténis jordan" not in FEED_TERMS, str(FEED_TERMS[:5]))
        chip = page.locator("section[aria-labelledby=para-ti] button.rounded-full").first
        chip_txt = chip.inner_text().strip()
        chip.click()
        page.wait_for_url("**/pesquisa?q=*", timeout=30000)
        from urllib.parse import unquote_plus as _uq
        check("[feed] tocar num termo faz a pesquisa (em português)", chip_txt.lower() in _uq(page.url).lower(), f"{chip_txt} → {page.url}")
        ctx.close()
    # Regressão: página com menos de 10 produtos mas com mais páginas (cartões que não são produtos)
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, plan="pro")
        page = ctx.new_page(); SENT_PAGES.clear()
        page.goto(BASE + "/pesquisa?q=poucos&m=xianyu", wait_until="networkidle"); page.wait_for_timeout(3000)
        n = page.locator("article.product-card").count()
        for _ in range(8):
            page.evaluate("window.scrollBy(0, 4000)"); page.wait_for_timeout(500)
            if page.locator("article.product-card").count() > n: break
        later = [x for x in SENT_PAGES if x[1] > 1]
        check("[páginas] blocos seguintes reutilizam a pesquisa em chinês assinada", bool(later) and all(x[2] == "测试 poucos" and x[3] for x in later), str(later[:3]))
        check("[páginas] a 1.ª pesquisa pede 1 página e depois a 2.ª", [x[1] for x in SENT_PAGES][:2] == [1, 2], str([x[1] for x in SENT_PAGES][:4]))
        check("[páginas] com 8 produtos por página da API, a página junta as 2 partes", page.locator("article.product-card").count() == 16, f"{n} → {page.locator('article.product-card').count()}")
        ctx.close()

    # Plano Grátis: cadeados nas funções Pro; Pro: painel de IA
    if MOCK:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, plan="free")
        page = ctx.new_page(); page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_timeout(1500)
        check("[grátis] nota de quota semanal", page.get_by_text(re.compile("Restam 4 de 6 pesquisas esta semana")).count() >= 1)
        page.locator('button[aria-label*="foto" i]').first.click(); page.wait_for_timeout(500)
        dlg = page.locator('[role=dialog]')
        check("[grátis] câmara abre janela Pro", dlg.count() == 1 and "pesquisa por foto é pro" in dlg.inner_text().lower())
        page.keyboard.press("Escape"); page.wait_for_timeout(400)
        check("[grátis] filtro de lojas com selo Pro (sem emoji)", page.get_by_text("Pro", exact=True).count() >= 1 and page.get_by_text(re.compile("[🔒⚡]")).count() == 0)
        page.get_by_text("Melhores lojas", exact=True).first.click(); page.wait_for_timeout(400)
        check("[grátis] filtro de lojas abre janela Pro", page.locator('[role=dialog]').count() == 1 and "filtros de lojas são pro" in page.locator('[role=dialog]').inner_text().lower())
        page.keyboard.press("Escape"); page.wait_for_timeout(400)
        for _ in range(12):
            page.evaluate("window.scrollBy(0, 5000)"); page.wait_for_timeout(500)
            if page.get_by_role("button", name=re.compile("Ver a página 2 com o Pro")).count(): break
        page.wait_for_timeout(500)
        nc = page.locator("article.product-card").count()
        check("[grátis] vê a 1.ª página (20 produtos) e depois o convite Pro", nc == 20 and page.get_by_role("button", name=re.compile("Ver a página 2 com o Pro")).count() == 1, f"{nc} cartões")
        p2 = page.locator('nav[aria-label="Páginas de resultados"] button[title="Página do plano Pro"]')
        check("[grátis] botão da página 2 marcado como Pro, sem cadeado", p2.count() == 1 and p2.inner_text().strip() == "2")
        p2.click(); page.wait_for_timeout(400)
        check("[grátis] página 2 abre a janela Pro (não carrega)", page.locator('[role=dialog]').count() == 1 and "páginas seguintes com o pro" in page.locator('[role=dialog]').inner_text().lower() and page.locator("article.product-card").count() == 20)
        page.keyboard.press("Escape"); page.wait_for_timeout(400)
        page.get_by_role("button", name=re.compile("Ver a página 2 com o Pro")).click(); page.wait_for_timeout(400)
        check("[grátis] convite abre janela Pro", page.locator('[role=dialog]').count() == 1 and "páginas seguintes com o pro" in page.locator('[role=dialog]').inner_text().lower())
        page.screenshot(path=f"{OUT}/gratis_limite_scroll.png")
        page.keyboard.press("Escape"); page.wait_for_timeout(400)
        page.evaluate("window.scrollTo(0, 0)"); page.wait_for_timeout(300)
        page.locator("article.product-card").first.click(); page.wait_for_timeout(1500)
        if AI_ON:
            check("[grátis] produto mostra IA Pro bloqueada", page.get_by_text("Desbloquear com o Pro").count() == 1)
        else:
            ia = page.locator("section[aria-labelledby=ia-pro]")
            check("[grátis] IA aparece como 'Em breve'", ia.count() == 1 and "Em breve" in ia.inner_text() and page.get_by_text("Desbloquear com o Pro").count() == 0)
        ctx.close()

        ctx = browser.new_context(viewport={"width": 1440, "height": 900}); install_mocks(ctx, plan="pro")
        page = ctx.new_page(); page.goto(BASE + "/pesquisa?q=iphone&m=xianyu", wait_until="networkidle"); page.wait_for_timeout(1500)
        check("[pro] sem cadeados", page.get_by_text("🔒").count() == 0 and page.locator('button[title="Página do plano Pro"]').count() == 0)
        page.locator("article.product-card").first.click(); page.wait_for_timeout(1500)
        if not AI_ON:
            ia = page.locator("section[aria-labelledby=ia-pro]")
            check("[pro] IA aparece como 'Em breve', sem botão", ia.count() == 1 and "Em breve" in ia.inner_text() and page.get_by_role("button", name="Analisar com IA").count() == 0)
            page.screenshot(path=f"{OUT}/pro_ia_em_breve.png")
            ctx.close(); browser.close()
            fails = [r for r in results if not r[1]]
            print(f"\n{len(results) - len(fails)}/{len(results)} verificações passaram")
            sys.exit(1 if fails else 0)
        page.get_by_role("button", name="Analisar com IA").click()
        page.wait_for_selector("text=Preço final até Portugal", timeout=10000)
        txt = page.locator("section[aria-labelledby=ia-pro]").inner_text()
        check("[pro] IA mostra preço final e risco", "118,50" in txt and "Risco médio" in txt and "Vendedor com poucas vendas" in txt, txt[:120])
        check("[pro] mostra dimensões do pacote", "22 × 14 × 9 cm" in txt and "cobra 3 kg" in txt, txt[txt.find("Pacote"):txt.find("Pacote")+80])
        check("[pro] mostra categoria HipoBuy e linhas recusadas", "Eletrónicos › telemóvel" in txt and "1 linha não aceita" in txt, "")
        check("[pro] frete só DHL e DPD, sem CTT", "DHL-HIPO-EUCR1T" in txt and "DPD-XB1" in txt and "CTT" not in txt)
        page.screenshot(path=f"{OUT}/pro_ia.png")
        ctx.close()

    browser.close()

fails = [r for r in results if not r[1]]
print(f"\n{len(results) - len(fails)}/{len(results)} verificações passaram")
sys.exit(1 if fails else 0)
