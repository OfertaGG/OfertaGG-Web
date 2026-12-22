#!/usr/bin/env python3
"""Páginas SEO de OfertaGG (las genera el robot después de update.py).

Lee site/data.json y crea páginas HTML normales (sin #) para que Google las encuentre:
  site/juego/<nombre>/index.html   una por juego, con sus precios por plataforma
  site/juegos/index.html           todos los juegos de la A a la Z
  site/<listas>/index.html         búsquedas típicas: juegos de PC baratos, claves de Xbox, géneros...
  site/sitemap.xml y site/llms.txt

Mismas reglas que la web: solo ofertas vivas; el precio principal es siempre Standard y en
una región que se activa en España (Global o Europa); "Resto del mundo" sale con aviso.
Nunca se inventa un descuento: el precio tachado solo aparece si es un descuento real.
"""
import datetime, html, json, os, re, shutil, unicodedata

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(R, "site")
# Cloudflare Web Analytics: cuenta visitas sin cookies (el token es público)
BEACON = '<!-- Cloudflare Web Analytics (sin cookies) --><script type=\'module\' src=\'https://static.cloudflareinsights.com/beacon.min.js\' data-cf-beacon=\'{"token": "8e40c011df3545b4a6baae2da6e9e786"}\'></script>'
URL = "https://ofertagg.com"
D = json.load(open(os.path.join(SITE, "data.json"), encoding="utf-8"))
GAMES = D["games"]
# catálogo de tiendas (todos los juegos de Kinguin y Loaded que no están en la lista principal), ver update.py
TJ = os.path.join(SITE, "tienda.json")
TIENDA = json.load(open(TJ, encoding="utf-8"))["games"] if os.path.exists(TJ) else []
# direcciones que ya existían (config/urls.json): el juego conserva su página aunque hoy no esté entre los 4.000 primeros
UF = os.path.join(R, "config", "urls.json")          # {dirección: número del juego}, todas las que hemos usado
urls_old = json.load(open(UF, encoding="utf-8")) if os.path.exists(UF) else {}
T2 = os.path.join(SITE, "tienda2.json")
_resto = TIENDA[4000:] + (json.load(open(T2, encoding="utf-8"))["games"] if os.path.exists(T2) else [])
_ya = set(urls_old.values())
SIGUEN = [g for g in _resto if str(g.get("sid") or g["id"]) in _ya][:1500]
TIENDA = TIENDA[:4000]   # página para Google: todos los de consola y los más vendidos de PC (el resto, solo en el comparador)
MAIN_IDS = {g["id"] for g in GAMES}
GAMES = GAMES + TIENDA + SIGUEN
NOIDX = '<meta name="robots" content="noindex,follow">'
UPDATED = datetime.datetime.fromisoformat(D["updated"].replace("Z", "+00:00"))
TODAY = datetime.date.today()
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
FECHA = f"{UPDATED.day} de {MESES[UPDATED.month - 1]} de {UPDATED.year}"

STORES = {"steam": "Steam", "eneba": "Eneba", "instant": "Instant Gaming", "kinguin": "Kinguin",
          "loaded": "Loaded", "gamivo": "Gamivo", "fanatical": "Fanatical", "g2a": "G2A"}
PLATS = {"pc": ("PC", "Clave de Steam"), "xbox": ("Xbox", "Clave de Xbox"),
         "ps": ("PlayStation", "Código de PlayStation"), "switch": ("Switch", "Código de Nintendo eShop")}
def kname(o):   # GOG, Rockstar, Microsoft Store... no son claves de Steam
    pv = o.get("pv") or "PC"
    return f"Clave de {pv}" if o.get("pf", "pc") == "pc" and pv != "PC" else PLATS[o.get("pf", "pc")][1]
PF_ORDER = ["pc", "xbox", "ps", "switch"]
REGION_OK = {"Global": True, "Europa": True, "Resto del mundo": False}

esc = lambda s: html.escape(str(s or ""), quote=True)
def eur(n): return f"{n:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") + " €"
def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:70] or "juego"
def alive(o):
    return not o.get("exp") or datetime.date.fromisoformat(o["exp"][:10]) >= TODAY
def is_deal(o):
    return o["p"] < o.get("was", o["p"]) and (o.get("official") or (o.get("exp") and alive(o)))
def offers(g): return [o for o in g.get("o", []) if alive(o)]
def best(g, pf):
    c = sorted((o for o in offers(g) if o.get("pf", "pc") == pf and o.get("ed") == "Standard" and REGION_OK.get(o.get("rg"))), key=lambda o: o["p"])
    return c[0] if c else None
def link(g, o):
    return o.get("url") or (f"https://store.steampowered.com/app/{g['id']}/" if o["s"] == "steam" else None)
def plats(g): return [k for k in PF_ORDER if any(o.get("pf", "pc") == k for o in offers(g))]
def join_es(xs): return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " y " + xs[-1]

# URLs estables y únicas
slugs, used = {}, set()
for g in sorted(GAMES, key=lambda g: (g["id"] not in MAIN_IDS, g["id"])):   # los juegos de siempre conservan su URL
    s = slugify(g["n"])
    if s in used: s = f"{s}-{g['id']}"
    used.add(s); slugs[g["id"]] = s
gurl = lambda g: f"/juego/{slugs[g['id']]}/"
himg = lambda g: g.get("cv") or f"/img/{g['id']}_h.webp"     # juegos de tiendas: portada de la tienda

def card(g):
    b = best(g, "pc") or next((best(g, k) for k in PF_ORDER if best(g, k)), None)
    if g.get("free"): price = '<b class="pr">Gratis</b>'
    elif b: price = (f'<s>{eur(b["was"])}</s> ' if is_deal(b) else "") + f'<b class="pr">desde {eur(b["p"])}</b>'
    else: price = '<span class="mut">Sin precio ahora</span>'
    return (f'<a class="card" href="{gurl(g)}"><img loading="lazy" src="{esc(himg(g))}" alt="{esc(g["n"])}" width="460" height="215">'
            f'<span class="cn">{esc(g["n"])}</span><span class="cp">{price}</span></a>')

NOINDEX = set()
def page(path, title, desc, body, ld=None, img=None, canon=None):
    lds = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False, separators=(",", ":"))}</script>' for x in (ld or []))
    doc = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}"><link rel="canonical" href="{URL}{canon or path}">{NOIDX if canon else ""}
<meta property="og:type" content="website"><meta property="og:site_name" content="OfertaGG"><meta property="og:locale" content="es_ES">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{URL}{path}">
<meta property="og:image" content="{img if img and img.startswith('http') else URL + (img or '/img/logo.png')}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/img/favicon.png"><link rel="stylesheet" href="/seo.css">{lds}
</head><body>
<header class="top"><div class="wrap row"><a class="logo" href="/"><img src="/img/logo_dark.png" alt="" width="36" height="36"><span>Oferta<em>GG</em></span></a>
<nav><a href="/juegos/">Juegos</a><a href="/juegos-pc-baratos/">PC baratos</a><a href="/tarjetas-regalo/">Tarjetas regalo</a><a href="/monedas/">Pavos</a><a href="/suscripciones/">Suscripciones</a><a class="cta" href="/">Comparador</a></nav></div></header>
<main class="wrap">{body}</main>
<footer class="foot"><div class="wrap"><p><b>OfertaGG</b> · El mismo juego. Menos dinero. Comparamos precios de claves de juegos; no vendemos juegos. Algunos enlaces son de afiliado: si compras, la tienda nos da una comisión y a ti no te cuesta más.</p>
<p>Precios comprobados el {FECHA}. Pueden cambiar: confirma siempre el precio en la tienda.</p>
<p><a href="/juegos/">Todos los juegos</a> · <a href="/#aviso-afiliados">Aviso de afiliación</a> · <a href="/#privacidad">Privacidad</a> · <a href="/#contacto">Contacto</a></p></div></footer>
{BEACON}
</body></html>
"""
    d = os.path.join(SITE, path.strip("/"))
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(doc)
    if canon: NOINDEX.add(path)
    PAGES.append(path); TITLES[path] = title.replace(" | OfertaGG", "")

# Empezar de cero (los juegos nunca se borran, pero si uno cambia de nombre no queda una página vieja)
# (también las listas de la ejecución anterior, apuntadas en site/.seo_pages.txt)
OLD = os.path.join(SITE, ".seo_pages.txt")
for sub in ["juego"] + (open(OLD, encoding="utf-8").read().split() if os.path.exists(OLD) else []):
    if re.fullmatch(r"[a-z0-9-]+", sub) and sub != "img":
        shutil.rmtree(os.path.join(SITE, sub), ignore_errors=True)
PAGES, TITLES = [], {}
by_genre = {}
for g in GAMES:
    for x in g.get("g", []): by_genre.setdefault(x, []).append(g)
# Nombre natural de cada género en la URL y el título ("juegos indie", no "juegos de indie")
GEN_NAME = {"Casual": "juegos casuales", "Indie": "juegos indie", "Multijugador": "juegos multijugador",
            "Cooperativo": "juegos cooperativos", "Mundo abierto": "juegos de mundo abierto", "Soulslike": "juegos soulslike",
            "RPG": "juegos RPG", "Simulación": "juegos de simulación"}
gen_name = lambda x: GEN_NAME.get(x, "juegos de " + x.lower())
gen_path = lambda x: "/" + slugify(gen_name(x)) + "/"
popular = lambda lst: sorted(lst, key=lambda g: -(g.get("rec") or g.get("rk") or 0))

# ---------- página de cada juego ----------
for g in GAMES:
    pfs = plats(g)
    pnames = [PLATS[k][0] for k in pfs] or ["PC"]
    rows, ld_offers = [], []
    for k in pfs:
        lst = sorted(offers(g), key=lambda o: (not REGION_OK.get(o.get("rg")), o.get("ed") != "Standard", o["p"]))
        lst = [o for o in lst if o.get("pf", "pc") == k][:8]
        trs = []
        for o in lst:
            ok = REGION_OK.get(o.get("rg"))
            u = link(g, o)
            btn = f'<a class="buy" href="{esc(u)}" rel="nofollow sponsored noopener" target="_blank">Ir a {esc(STORES.get(o["s"], o["s"]))}</a>' if u else ""
            reg = esc(o.get("rg")) if ok else f'<span class="bad">{esc(o.get("rg"))} · no se activa en España</span>'
            was = f'<s>{eur(o["was"])}</s> ' if is_deal(o) else ""
            trs.append(f'<tr><td><b>{esc(STORES.get(o["s"], o["s"]))}</b><small>{esc(o.get("pv"))}</small></td><td>{esc(o.get("ed"))}</td><td>{reg}</td><td class="num">{was}<b>{eur(o["p"])}</b></td><td>{btn}</td></tr>')
            if ok and o.get("ed") == "Standard" and u: ld_offers.append(o)
        b = best(g, k)
        head = f'desde <b>{eur(b["p"])}</b> en {esc(STORES.get(b["s"], b["s"]))}' if b else "solo en otras regiones ahora mismo"
        rows.append(f'<section class="pf"><h2>{PLATS[k][0]} <span>· {esc(kname(b) if b else PLATS[k][1])} · {head}</span></h2><div class="tw"><table><thead><tr><th>Tienda</th><th>Edición</th><th>Región</th><th>Precio</th><th></th></tr></thead><tbody>{"".join(trs)}</tbody></table></div></section>')
    bpc = best(g, "pc") or next((best(g, k) for k in PF_ORDER if best(g, k)), None)
    nstores = len({o["s"] for o in offers(g)})
    if g.get("free"):
        title = f"{g['n']}: ¿es gratis? Dónde descargarlo | OfertaGG"
        desc = f"{g['n']} es gratis para jugar. Te decimos dónde descargarlo y el precio de sus ediciones en {join_es(pnames)}."
    else:
        title = f"{g['n']}: precio más barato en {join_es(pnames)} | OfertaGG"
        desc = (f"Compara el precio de {g['n']} en {nstores} tienda{'s' if nstores != 1 else ''}. "
                + (f"{kname(bpc)} desde {eur(bpc['p'])} en {STORES.get(bpc['s'], bpc['s'])}. " if bpc else "")
                + "Solo regiones que se activan en España.")
    ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "OfertaGG", "item": URL + "/"},
        {"@type": "ListItem", "position": 2, "name": "Juegos", "item": URL + "/juegos/"},
        {"@type": "ListItem", "position": 3, "name": g["n"], "item": URL + gurl(g)}]}]
    if ld_offers:
        ps = [o["p"] for o in ld_offers]
        ld.append({"@context": "https://schema.org", "@type": "Product", "name": g["n"], "image": himg(g) if g.get("cv") else f"{URL}{himg(g)}",
                   "description": html.unescape(g.get("sd") or "")[:300], "brand": {"@type": "Brand", "name": (g.get("pub") or g.get("dev") or ["—"])[0]},
                   "category": "Videojuegos", "offers": {"@type": "AggregateOffer", "priceCurrency": "EUR", "lowPrice": f"{min(ps):.2f}",
                   "highPrice": f"{max(ps):.2f}", "offerCount": len(ld_offers), "availability": "https://schema.org/InStock"}})
    rel = [x for x in popular(by_genre.get((g.get("g") or [""])[0], [])) if x["id"] != g["id"]][:6]
    facts = []
    if g.get("dev"): facts.append(f"<li><b>Desarrollador:</b> {esc(', '.join(g['dev']))}</li>")
    if g.get("rel"): facts.append(f"<li><b>Lanzamiento:</b> {esc(g['rel'])}</li>")
    if g.get("g"): facts.append("<li><b>Género:</b> " + ", ".join(f'<a href="{gen_path(x)}">{esc(x)}</a>' if len(by_genre.get(x, [])) >= 6 and x != "Gratis" else esc(x) for x in g["g"]) + "</li>")
    if g.get("mc"): facts.append(f"<li><b>Metacritic:</b> {g['mc']}</li>")
    if g.get("rec"): facts.append(f"<li><b>Reseñas en Steam:</b> {g['rec']:,}".replace(",", ".") + "</li>")
    faq = []
    if bpc and not g.get("free"):
        faq.append((f"¿Dónde es más barato {g['n']}?", f"Ahora mismo, la {kname(bpc)[0].lower() + kname(bpc)[1:]} más barata que se activa en España está en {STORES.get(bpc['s'], bpc['s'])} por {eur(bpc['p'])} (edición Standard, región {bpc.get('rg')}). Precios comprobados el {FECHA}."))
    faq.append((f"¿En qué plataformas puedo comprar {g['n']}?", f"En OfertaGG comparamos {g['n']} para {join_es(pnames)}."))
    faq.append(("¿Las claves funcionan en España?", "Las claves Global y Europa se activan en España. Las de «Resto del mundo» no: las marcamos en rojo y nunca las usamos como precio principal."))
    ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
    hero = ""
    if g.get("free"): hero = '<p class="big">Gratis para jugar</p>'
    elif bpc: hero = f'<p class="big">{("<s>" + eur(bpc["was"]) + "</s> ") if is_deal(bpc) else ""}<b>desde {eur(bpc["p"])}</b></p><p class="mut">{esc(kname(bpc))} · {esc(STORES.get(bpc["s"], bpc["s"]))} · región {esc(bpc.get("rg"))}</p>'
    body = f"""<nav class="crumbs"><a href="/">Inicio</a> › <a href="/juegos/">Juegos</a> › {esc(g['n'])}</nav>
<article class="game"><img class="hdr" src="{esc(himg(g))}" alt="{esc(g['n'])}" width="460" height="215">
<div><h1>{esc(g['n'])}: precio más barato</h1>{hero}
<a class="btn" href="/#juego-{g['id']}">Comparar ediciones y regiones →</a>
<p class="mut small">Precios del {FECHA} en {nstores} tienda{'s' if nstores != 1 else ''}.</p></div></article>
<p>{esc(html.unescape(g.get('sd') or ''))}</p>
{''.join(rows) or '<p class="mut">Ahora mismo no tenemos precios de este juego. Vuelve pronto.</p>'}
<h2>Datos del juego</h2><ul class="facts">{''.join(facts)}</ul>
<h2>Preguntas frecuentes</h2>{''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in faq)}
{('<h2>Juegos parecidos</h2><div class="grid">' + ''.join(card(x) for x in rel) + '</div>') if rel else ''}"""
    page(gurl(g), title, desc, body, ld, himg(g))

# ---------- listas (búsquedas típicas) ----------
def list_page(path, h1, desc, lst, intro):
    if len(lst) < 3: return
    lst = lst[:240]          # páginas ligeras: los 240 primeros (el resto, en el comparador)
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": h1, "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": URL + gurl(g), "name": g["n"]} for i, g in enumerate(lst[:50])]}]
    page(path, f"{h1} | OfertaGG", desc, f'<nav class="crumbs"><a href="/">Inicio</a> › {esc(h1)}</nav><h1>{esc(h1)}</h1><p class="lead">{intro}</p><div class="grid">{"".join(card(g) for g in lst)}</div>', ld, himg(lst[0]))

pc_price = lambda g: (best(g, "pc") or {}).get("p", 9e9)
cheap = lambda lim: sorted((g for g in GAMES if not g.get("free") and pc_price(g) <= lim), key=lambda g: (-(g.get("rec") or g.get("rk") or 0)))
list_page("/juegos-pc-baratos/", "Juegos de PC baratos: claves de Steam por menos de 10 €", f"Juegos de PC por menos de 10 € con clave de Steam que se activa en España. Precios comparados el {FECHA}.", cheap(10), "Claves de Steam por menos de 10 €, ordenadas por popularidad. Solo regiones que se activan en España.")
list_page("/juegos-pc-menos-de-5-euros/", "Juegos de PC por menos de 5 €", f"Claves de Steam por menos de 5 € que funcionan en España ({FECHA}).", cheap(5), "Los juegos más baratos del catálogo: claves de Steam por menos de 5 €.")
list_page("/claves-steam-baratas/", "Claves de Steam baratas", "Compara precios de claves de Steam en varias tiendas y compra la más barata que se activa en España.", sorted((g for g in GAMES if best(g, "pc") and not g.get("free")), key=lambda g: -(g.get("rec") or g.get("rk") or 0)), "Los juegos más populares con su clave de Steam más barata en tiendas de claves.")
for k, path, h1 in [("xbox", "/claves-xbox-baratas/", "Claves de Xbox baratas"), ("ps", "/juegos-playstation-baratos/", "Juegos de PlayStation baratos"), ("switch", "/juegos-switch-baratos/", "Juegos de Switch baratos")]:
    lst = sorted((g for g in GAMES if best(g, k)), key=lambda g: best(g, k)["p"])
    list_page(path, h1, f"{h1}: comparamos precios de códigos para {PLATS[k][0]} que se activan en España.", lst, f"{PLATS[k][1]} al mejor precio, solo en regiones que funcionan en España.")
list_page("/juegos-gratis/", "Juegos gratis para PC", "Juegos gratis para jugar en PC (Free to Play).", [g for g in GAMES if g.get("free")], "Juegos gratuitos para jugar en PC.")
for gen, lst in sorted(by_genre.items()):
    if len(lst) >= 6 and gen != "Gratis":
        t = gen_name(gen); t = t[0].upper() + t[1:] + " baratos"
        list_page(gen_path(gen), t, f"{t}: los mejores al mejor precio en PC, Xbox, PlayStation y Switch.", popular(lst), f"{esc(t)}, ordenados por popularidad, con su precio más barato.")

# ---------- Black Friday (URL fija: sirve cada año) ----------
BF, CM = datetime.date(2026, 11, 27), datetime.date(2026, 11, 30)   # cambiar las fechas cada año
def steam_normal(g):
    s = next((o for o in offers(g) if o["s"] == "steam"), None)
    return s.get("was") or s["p"] if s else None
def deal_card(g, o, note, vs=None):
    pf = PLATS[o.get("pf", "pc")][0]
    old = f'<s>{eur(o["was"])}</s> ' if is_deal(o) else ""
    return (f'<a class="card" href="{gurl(g)}"><img loading="lazy" src="{esc(himg(g))}" alt="{esc(g["n"])}" width="460" height="215">'
            f'<span class="cn">{esc(g["n"])} <small class="mut">· {pf}</small></span><span class="cp">{old}<b class="pr">{eur(o["p"])}</b> <span class="tag{' vs' if vs else ''}">{note}</span>' + (f'<small class="mut vsn">En Steam: {eur(vs)}</small>' if vs else "") + '</span></a>')
# 1) rebajas de verdad: descuento oficial de Steam u oferta con fecha de fin
rebajas = []
for g in GAMES:
    ds = [o for o in offers(g) if is_deal(o) and o.get("ed") == "Standard" and REGION_OK.get(o.get("rg"))]
    if ds:
        o = max(ds, key=lambda o: 1 - o["p"] / o["was"])
        rebajas.append((round(100 * (1 - o["p"] / o["was"])), g, o))
rebajas.sort(key=lambda x: (-x[0], -(x[1].get("rec") or x[1].get("rk") or 0)))
# 2) clave mucho más barata que el precio normal de Steam (comparación, no descuento)
ahorro = []
for g in GAMES:
    b, sn = best(g, "pc"), steam_normal(g)
    if b and sn and b["s"] != "steam" and not g.get("free") and b["p"] < sn:
        ahorro.append((round(100 * (1 - b["p"] / sn)), g, b, sn))
ahorro.sort(key=lambda x: (-x[0], -(x[1].get("rec") or x[1].get("rk") or 0)))
low5 = cheap(5)[:12]
if TODAY < BF: cuando = f"El Black Friday es el viernes {BF.day} de noviembre y el Cyber Monday el lunes {CM.day}. Mientras tanto, estas son las mejores ofertas que hay ahora mismo."
elif TODAY <= CM + datetime.timedelta(days=2): cuando = "¡Ya es Black Friday! Revisamos los precios cada día mientras duren las ofertas."
else: cuando = f"El Black Friday de {BF.year} ya terminó. Estas son las mejores ofertas que hay ahora; el año que viene actualizamos esta misma página."
bf_faq = [
    (f"¿Cuándo es el Black Friday {BF.year}?", f"El Black Friday {BF.year} es el viernes {BF.day} de noviembre y el Cyber Monday el lunes {CM.day} de noviembre. Muchas tiendas de juegos empiezan sus rebajas días antes."),
    ("¿Las claves de esta página funcionan en España?", "Sí. Solo mostramos como precio principal ediciones Standard en regiones Global o Europa, que se activan en España. Si una oferta es de otra región, en la ficha del juego la marcamos en rojo."),
    ("¿Los descuentos son reales?", "Solo tachamos un precio cuando hay un descuento oficial de Steam o una oferta con fecha de fin. En la lista de «más baratos que en Steam» comparamos la clave con el precio normal de Steam, no inventamos precios anteriores."),
    ("¿Cada cuánto se actualizan los precios?", f"Durante la campaña de Black Friday revisamos los precios cada día. Última revisión: {FECHA}. Confirma siempre el precio final en la tienda.")]
body = (f'<nav class="crumbs"><a href="/">Inicio</a> › Black Friday {BF.year}</nav><h1>Black Friday {BF.year} en juegos: las mejores ofertas en claves</h1>'
        f'<p class="lead">{cuando} Comparamos Steam, Kinguin y Loaded para PC, Xbox, PlayStation y Switch, y solo mostramos claves que se activan en España.</p>'
        '<p class="chips"><a href="#rebajas">Rebajas</a><a href="#ahorro">Más baratos que en Steam</a><a href="#menos5">Menos de 5 €</a><a href="#faq">Preguntas</a></p>')
if rebajas:
    body += f'<h2 id="rebajas">Rebajas de verdad ahora mismo ({len(rebajas)})</h2><p class="mut small">Descuentos oficiales o con fecha de fin, ordenados por porcentaje.</p><div class="grid">' + "".join(deal_card(g, o, f"-{d}%") for d, g, o in rebajas[:24]) + "</div>"
if ahorro:
    body += '<h2 id="ahorro">Claves de PC mucho más baratas que en Steam</h2><p class="mut small">Precio de la clave más barata (Global o Europa) frente al precio normal en Steam.</p><div class="grid">' + "".join(deal_card(g, b, f"-{d}% vs Steam", sn) for d, g, b, sn in ahorro[:24]) + "</div>"
if low5:
    body += '<h2 id="menos5">Por menos de 5 €</h2><div class="grid">' + "".join(card(g) for g in low5) + '</div><p><a href="/juegos-pc-menos-de-5-euros/">Ver todos los juegos por menos de 5 €</a></p>'
body += '<h2 id="faq">Preguntas frecuentes</h2>' + "".join(f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in bf_faq)
bf_list = [g for _, g, *_ in rebajas[:24]] + [g for _, g, *_ in ahorro[:24]]
bf_ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": f"Ofertas de Black Friday {BF.year} en juegos", "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "url": URL + gurl(g), "name": g["n"]} for i, g in enumerate({x["id"]: x for x in bf_list}.values())]},
         {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in bf_faq]}]
page("/black-friday/", f"Black Friday {BF.year} juegos: ofertas en claves de PC, Xbox, PS y Switch | OfertaGG",
     f"Las mejores ofertas de Black Friday {BF.year} en juegos: rebajas reales y claves más baratas que en Steam que se activan en España. Revisado el {FECHA}.",
     body, bf_ld, himg(bf_list[0]) if bf_list else None)

# ---------- tarjetas regalo, monedas, suscripciones y mystery box ----------
PJ = os.path.join(SITE, "productos.json")
PD = json.load(open(PJ, encoding="utf-8")) if os.path.exists(PJ) else {"items": [], "brands": {}, "countries": {}}
PCAT = {"tarjetas": ("/tarjetas-regalo/", "Tarjetas regalo baratas: PSN, Xbox, eShop y Steam", "tarjetas regalo"),
        "monedas": ("/monedas/", "Pavos (V-Bucks), Robux y monedas de juegos baratas", "monedas"),
        "suscripciones": ("/suscripciones/", "Game Pass, PS Plus y Switch Online baratos", "suscripciones"),
        "mystery": ("/mystery-box/", "Mystery box: claves de Steam aleatorias", "mystery box")}
PINTRO = {"tarjetas": "Saldo para PlayStation Store, Xbox, Nintendo eShop, Steam y más a menos de su valor. Solo tarjetas que se canjean en cuentas de España o en euros.",
          "monedas": "V-Bucks (pavos) de Fortnite, Robux, FC Points, COD Points y Valorant Points. Solo códigos para canjear en tu cuenta: nunca te pedimos la contraseña.",
          "suscripciones": "Xbox Game Pass, PlayStation Plus, Nintendo Switch Online y EA Play con el precio de cada tienda.",
          "mystery": "Claves de Steam aleatorias muy baratas. No eliges el juego: casi siempre toca uno indie o antiguo. El juego del título es solo una posibilidad pequeña."}
def cname(c): return {"GL": "Global", "EU": "Europa (UE)"}.get(c, "Tarjeta de " + PD.get("countries", {}).get(c, c))
def ptable(lst):
    trs = []
    for p in lst:
        o = p["o"][0]
        trs.append(f'<tr><td><b>{esc(p["n"])}</b><small>{len(p["o"])} oferta{"s" if len(p["o"]) != 1 else ""} · {esc(cname(o["c"]))}</small></td><td><b>{esc(STORES.get(o["s"], o["s"]))}</b></td><td class="num"><b>{eur(o["p"])}</b></td>'
                   f'<td><a class="buy" href="{esc(o["url"])}" rel="nofollow sponsored noopener" target="_blank">Ir a {esc(STORES.get(o["s"], o["s"]))}</a></td></tr>')
    return '<div class="tw"><table><thead><tr><th>Producto</th><th>Tienda más barata</th><th>Precio</th><th></th></tr></thead><tbody>' + "".join(trs) + "</tbody></table></div>"
for cat, (path, h1, short) in PCAT.items():
    lst = [p for p in PD["items"] if p["cat"] == cat]
    if not lst: continue
    brands = list(dict.fromkeys(p["brand"] for p in lst))
    body = f'<nav class="crumbs"><a href="/">Inicio</a> › {esc(h1)}</nav><h1>{esc(h1)}</h1><p class="lead">{PINTRO[cat]}</p>'
    if cat == "mystery":
        body += '<p class="bad"><b>Aviso:</b> es una clave aleatoria. Compra solo si te gusta la sorpresa.</p>' + ptable(sorted(lst, key=lambda p: p["p"]))
    else:
        bpaths = {b: f"{path}{slugify(PD['brands'].get(b, {}).get('n', b))}/" for b in brands}
        body += '<p class="chips">' + "".join(f'<a href="{bpaths[b]}">{esc(PD["brands"].get(b, {}).get("n", b))}</a>' for b in brands) + "</p>"
        for b in brands:
            bl = [p for p in lst if p["brand"] == b]
            bn = PD["brands"].get(b, {}).get("n", b)
            body += f'<h2><a href="{bpaths[b]}">{esc(bn)}</a> <span>· desde {eur(min(p["p"] for p in bl))}</span></h2>' + ptable(bl[:8])
            bt = (f"Tarjetas {bn} baratas" if cat == "tarjetas" else f"{bn} baratos") + " · precios de hoy"
            bfaq = [(f"¿Dónde comprar {bn} más barato?", f"Ahora mismo lo más barato es {bl[0]['n'] if len(bl) == 1 else min(bl, key=lambda p: p['p'])['n']} por {eur(min(p['p'] for p in bl))}. Comparamos Kinguin, Loaded y otras tiendas cada día ({FECHA})."),
                    ("¿Funciona en España?", PD["brands"].get(b, {}).get("how") or "Solo mostramos códigos que funcionan en cuentas de España.")]
            bld = [{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in bfaq]},
                   {"@context": "https://schema.org", "@type": "Product", "name": bn, "category": short, "offers": {"@type": "AggregateOffer", "priceCurrency": "EUR",
                    "lowPrice": f"{min(p['p'] for p in bl):.2f}", "highPrice": f"{max(p['p'] for p in bl):.2f}", "offerCount": sum(len(p['o']) for p in bl), "availability": "https://schema.org/InStock"}}]
            page(bpaths[b], f"{bt} | OfertaGG", f"Compara precios de {bn}: {len(bl)} opciones desde {eur(min(p['p'] for p in bl))}. Solo códigos válidos en España. Precios del {FECHA}.",
                 f'<nav class="crumbs"><a href="/">Inicio</a> › <a href="{path}">{esc(h1)}</a> › {esc(bn)}</nav><h1>{esc(bt)}</h1><p class="lead">{esc(PD["brands"].get(b, {}).get("how", ""))}</p>'
                 + ptable(bl) + f'<p><a class="btn" href="/#marca-{b}">Ver todas las ofertas por país →</a></p><h2>Preguntas frecuentes</h2>'
                 + "".join(f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in bfaq), bld)
    body += f'<p><a class="btn" href="/#{cat}">Abrir en el comparador →</a></p>'
    page(path, f"{h1} | OfertaGG", f"{PINTRO[cat]} Precios del {FECHA}.", body)

# ---------- todos los juegos (A-Z) ----------
az = {}
for g in sorted(GAMES, key=lambda g: slugify(g["n"])):
    c = slugify(g["n"])[:1].upper()
    az.setdefault(c if c.isalpha() else "#", []).append(g)
body = '<nav class="crumbs"><a href="/">Inicio</a> › Juegos</nav><h1>Todos los juegos</h1><p class="lead">Precios de ' + str(len(GAMES)) + ' juegos para PC, Xbox, PlayStation y Switch.</p>'
body += '<p class="chips">' + "".join(f'<a href="{p}">{t}</a>' for p, t in [("/juegos-pc-baratos/", "PC por menos de 10 €"), ("/juegos-pc-menos-de-5-euros/", "Menos de 5 €"), ("/claves-xbox-baratas/", "Xbox"), ("/juegos-playstation-baratos/", "PlayStation"), ("/juegos-switch-baratos/", "Switch")] if p in PAGES)
body += "".join(f'<a href="{gen_path(x)}">{esc(x)}</a>' for x in sorted(by_genre) if gen_path(x) in PAGES) + "</p>"
body += "".join(f'<h2 id="l-{k}">{k}</h2><ul class="az">' + "".join(f'<li><a href="{gurl(g)}">{esc(g["n"])}</a></li>' for g in v) + "</ul>" for k, v in az.items())
page("/juegos/", "Todos los juegos y sus precios | OfertaGG", f"Lista de los {len(GAMES)} juegos que compara OfertaGG, con su precio más barato en PC, Xbox, PlayStation y Switch.", body)

# ---------- páginas para la gente que viene de los vídeos ----------
# /videos/ (la de la biografía), /yt/ /ig/ /tt/ /x/ /fb/ (la misma, para saber en Cloudflare de qué red llega cada visita)
# y una corta por personaje: ofertagg.com/leon/ . Se cambian en config/videos.json y config/codigo.json
def leer(n, defecto):
    f = os.path.join(R, "config", n)
    return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else defecto
COD = leer("codigo.json", {})
COD_OK = bool(COD.get("codigo")) and TODAY <= datetime.date.fromisoformat(COD.get("hasta", "2000-01-01"))
def codigo_box():
    if not COD_OK: return ""
    h = datetime.date.fromisoformat(COD["hasta"])
    return (f'<div class="code" data-hasta="{COD["hasta"]}"><div><small>Código para {STORES[COD["tienda"]]}</small><b>{esc(COD["codigo"])}</b><span>{esc(COD["texto"])} · hasta el {h.day} de {MESES[h.month - 1]}</span></div>'
            f'<button type="button" data-c="{esc(COD["codigo"])}" onclick="navigator.clipboard.writeText(this.dataset.c).then(()=>{{this.textContent=\'¡Copiado!\'}})">Copiar código</button></div>')
def mejor(g):      # la oferta más barata que se activa en España, en la plataforma que sea (primero PC)
    return best(g, "pc") or next((best(g, k) for k in PF_ORDER if best(g, k)), None)
def vcard(g):      # tarjeta con botón directo a la tienda y precio de Steam para comparar
    o = mejor(g)
    if not o: return card(g)
    st = next((x for x in offers(g) if x["s"] == "steam"), None)
    vs = f'<small class="mut">Hoy en Steam: {eur(st["p"])}</small>' if st and o["s"] != "steam" and st["p"] > o["p"] else ""
    return (f'<div class="card v"><a href="{gurl(g)}"><img loading="lazy" src="{esc(himg(g))}" alt="{esc(g["n"])}" width="460" height="215"><span class="cn">{esc(g["n"])} <small class="mut">· {PLATS[o.get("pf", "pc")][0]}</small></span></a>'
            f'<span class="cp"><b class="pr">{eur(o["p"])}</b> {vs}</span><a class="buy" href="{esc(link(g, o))}" target="_blank" rel="nofollow sponsored noopener">Ver en {esc(STORES[o["s"]])}</a><a class="more" href="{gurl(g)}">Comparar todas las tiendas</a></div>')
POR_NOMBRE = {}
for g in GAMES: POR_NOMBRE.setdefault(slugify(g["n"]), g)
OCUPADAS = {p.strip("/").split("/")[0] for p in PAGES} | {"img", "juego", "juegos", "videos", "yt", "ig", "tt", "x", "fb"}
PERS = []
for v in leer("videos.json", {}).get("personajes", []):
    js = [POR_NOMBRE[slugify(n)] for n in v["juegos"] if slugify(n) in POR_NOMBRE]
    js = [g for g in js if mejor(g)]
    if not re.fullmatch(r"[a-z0-9-]+", v["url"]) or v["url"] in OCUPADAS:
        print("  página corta no válida o ya usada:", v["url"]); continue
    if not js:
        print("  sin juegos con precio:", v["url"]); continue
    OCUPADAS.add(v["url"]); PERS.append((v, js))
for v, js in PERS:
    lo = min(js, key=lambda g: mejor(g)["p"])
    h1 = f'Juegos de {v["n"]}'
    otros = [(w, x) for w, x in PERS if w["saga"] == v["saga"] and w is not v][:8]
    page(f'/{v["url"]}/', f'{h1} ({v["saga"]}) y su precio más barato | OfertaGG',
         f'{"El juego" if len(js) == 1 else f"{len(js)} juegos"} de {v["n"]} al mejor precio: desde {eur(mejor(lo)["p"])}. Claves que se activan en España, comparadas el {FECHA}.',
         f'<nav class="crumbs"><a href="/">Inicio</a> › <a href="/videos/">Los vídeos</a> › {esc(v["n"])}</nav><h1>{esc(h1)}</h1>'
         f'<p class="lead">¿Vienes del vídeo? {"Este es el juego donde sale" if len(js) == 1 else "Estos son juegos donde sale"} {esc(v["n"])}, con la tienda más barata de hoy.</p>{codigo_box()}'
         f'<div class="grid">{"".join(vcard(g) for g in js)}</div>'
         + (f'<h2>Más de {esc(v["saga"])}</h2><p class="chips">' + "".join(f'<a href="/{w["url"]}/">{esc(w["n"])}</a>' for w, _ in otros) + "</p>" if otros else "")
         + '<p><a class="btn" href="/videos/">Todos los personajes y chollos →</a></p>', None, himg(js[0]))
# chollos de hoy: claves más baratas que el precio de HOY en Steam (rebajas incluidas), de juegos muy conocidos
chollos = []
for g in GAMES:
    b, st = best(g, "pc"), next((x for x in offers(g) if x["s"] == "steam"), None)
    if b and st and b["s"] != "steam" and (g.get("rec") or 0) >= 15000 and 1 <= b["p"] <= 25 and st["p"] - b["p"] >= 4:
        chollos.append(g)
chollos.sort(key=lambda g: -(g.get("rec") or 0))
if PERS:
    cuerpo = ('<h1>¿Vienes de un vídeo? Aquí están los juegos</h1><p class="lead">Elige el personaje o busca tu juego. Te decimos qué tienda lo tiene más barato hoy.</p>'
              + '<form class="find" action="/" onsubmit="location.href=\'/#buscar-\'+encodeURIComponent(this.q.value);return false"><input name="q" placeholder="Busca un juego: GTA, FC, Elden Ring…" aria-label="Busca un juego" required><button>Buscar</button></form>'
              + codigo_box()
              + '<h2>Por personaje</h2><div class="pers">' + "".join(f'<a href="/{v["url"]}/"><img loading="lazy" src="{esc(himg(js[0]))}" alt="" width="460" height="215"><b>{esc(v["n"])}</b><span>desde {eur(min(mejor(g)["p"] for g in js))}</span></a>' for v, js in PERS) + "</div>"
              + (f'<h2>Más baratos que en Steam hoy</h2><p class="mut small">Comparado con el precio de Steam del {FECHA}, rebajas incluidas.</p><div class="grid">' + "".join(vcard(g) for g in chollos[:12]) + "</div>" if len(chollos) >= 4 else "")
              + '<h2>Más ofertas</h2><p class="chips"><a href="/juegos-pc-menos-de-5-euros/">Juegos por menos de 5 €</a><a href="/tarjetas-regalo/">Tarjetas regalo</a><a href="/monedas/">Pavos y Robux</a><a href="/juegos-playstation-baratos/">PlayStation</a><a href="/claves-xbox-baratas/">Xbox</a><a href="/juegos-switch-baratos/">Switch</a></p>')
    for p in ("videos", "yt", "ig", "tt", "x", "fb"):
        page(f"/{p}/", "Los juegos de nuestros vídeos, al mejor precio | OfertaGG", f"Los juegos que salen en los vídeos de OfertaGG con su precio más barato hoy ({FECHA}).", cuerpo, None, himg(PERS[0][1][0]), canon=None if p == "videos" else "/videos/")

# ---------- direcciones antiguas ----------
# Si un juego cambia de nombre o pasa del catálogo a tener ficha propia, su dirección vieja lleva a la nueva (site/_redirects).
gkey = lambda g: str(g.get("sid") or g["id"])
by_key, now_slugs = {}, set(slugs.values())
for g in GAMES: by_key.setdefault(gkey(g), slugs[g["id"]])
manual = {}
try: manual = json.load(open(os.path.join(R, "config", "anadir.json"), encoding="utf-8")).get("redirecciones", {})
except (OSError, ValueError): pass
def destino(s, k):
    if s in manual: return manual[s] if manual[s] in now_slugs else None
    if by_key.get(str(k)): return by_key[str(k)]
    corto = re.sub(r"(-(eu|uk|pc|10|windows|cd|key))+-?$", "", s)      # "...-eu-pc-windows-cd-key"
    corto = re.sub(r"-the$", "", corto)
    if corto != s:
        for x in [corto] + [corto + f for f in ("-the-complete-edition", "-the-definitive-edition", "-the-revolution")]:
            if x in now_slugs: return x
        base = re.sub(r"-(elite|master-assassin|complete|vault|ultimate|deluxe|gold|premium)-edition$", "", corto)
        if base in now_slugs: return base
    return None
reds = sorted((s, d) for s, d in ((s, destino(s, k)) for s, k in urls_old.items() if s not in now_slugs) if d and d != s)
open(os.path.join(SITE, "_redirects"), "w", encoding="utf-8").write("".join(f"/juego/{s}/ /juego/{d}/ 301\n" for s, d in reds[:1900]))   # Cloudflare admite 2.000
urls_old.update({slugs[g["id"]]: gkey(g) for g in GAMES})
json.dump(urls_old, open(UF, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
print(f"Direcciones antiguas redirigidas: {len(reds)}")

# ---------- CSS, sitemap y llms.txt ----------
shutil.copyfile(os.path.join(R, "src", "seo.css"), os.path.join(SITE, "seo.css"))
lastmod = UPDATED.date().isoformat()
urls = [("/", "1.0")] + [(p, "0.8" if not p.startswith("/juego/") else "0.6") for p in PAGES if p not in NOINDEX]
open(os.path.join(SITE, "sitemap.xml"), "w", encoding="utf-8").write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "\n".join(f"  <url><loc>{URL}{p}</loc><lastmod>{lastmod}</lastmod><priority>{pr}</priority></url>" for p, pr in urls) + "\n</urlset>\n")
top = sorted((g for g in GAMES if best(g, "pc")), key=lambda g: -(g.get("rec") or g.get("rk") or 0))[:30]
open(os.path.join(SITE, "llms.txt"), "w", encoding="utf-8").write(
    f"# OfertaGG\n\n> Comparador de precios de claves de videojuegos en español (PC/Steam, Xbox, PlayStation y Switch), tarjetas regalo (PSN, Xbox, Nintendo eShop, Steam), pavos de Fortnite y otras monedas, y suscripciones (Game Pass, PS Plus). Compara Steam con tiendas de claves como Kinguin y solo usa como precio principal regiones que se activan en España (Global y Europa). Eslogan: «El mismo juego. Menos dinero.»\n\n"
    f"Precios comprobados el {FECHA}. {len(GAMES)} juegos y {len(PD['items'])} tarjetas regalo, monedas, suscripciones y mystery box.\n\n## Páginas\n- [Todos los juegos]({URL}/juegos/)\n"
    + "".join(f"- [{TITLES[p]}]({URL}{p})\n" for p in PAGES if not p.startswith("/juego/") and p != "/juegos/" and p not in NOINDEX)
    + "\n## Juegos populares (precio más barato de la clave de Steam)\n"
    + "".join(f"- [{g['n']}]({URL}{gurl(g)}): desde {eur(best(g, 'pc')['p'])} en {STORES.get(best(g, 'pc')['s'])}\n" for g in top))
open(OLD, "w", encoding="utf-8").write("\n".join(p.strip("/") for p in PAGES if not p.startswith("/juego/")))
print(f"Páginas SEO: {len(PAGES)} ({sum(p.startswith('/juego/') for p in PAGES)} juegos)")
