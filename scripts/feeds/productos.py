"""
Productos que no son juegos: tarjetas regalo, monedas de juegos, suscripciones y mystery box.

kinguin.py y loaded.py llaman a classify() con cada producto de su feed. Aquí se decide:
  - si es algo que vendemos en OfertaGG (marcas de videojuegos, nada de PayPal, Tinder, etc.)
  - si es un CÓDIGO que se canjea en tu cuenta (nada de cuentas, top-ups con tu contraseña ni pruebas)
  - si sirve en España (país de la tarjeta y moneda)
y se devuelve una fila lista para feeds/*_productos.json.

build() junta las filas de todas las tiendas en site/productos.json (lo hace update.py).

Reglas de país (lo que importa al cliente):
  "es"  -> solo tarjetas de España o de "EU" (PlayStation, Xbox, Google Play: van ligadas al país de tu cuenta)
  "eur" -> tarjetas en euros de cualquier país de la zona euro (Steam, Nintendo eShop, Battle.net...)
  "eu"  -> monedas de juego y suscripciones: solo códigos de España, "EU" o Global (los de Alemania, Francia... no)
"""
import json, os, re

EUROZONE = {"AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"}
COUNTRY_NAME = {"ES": "España", "EU": "Europa", "AT": "Austria", "BE": "Bélgica", "CY": "Chipre", "DE": "Alemania", "EE": "Estonia",
                "FI": "Finlandia", "FR": "Francia", "GR": "Grecia", "HR": "Croacia", "IE": "Irlanda", "IT": "Italia", "LT": "Lituania",
                "LU": "Luxemburgo", "LV": "Letonia", "MT": "Malta", "NL": "Países Bajos", "PT": "Portugal", "SI": "Eslovenia",
                "SK": "Eslovaquia", "GL": "Global"}
CC = r"(AT|BE|CY|DE|EE|ES|FI|FR|GR|HR|IE|IT|LT|LU|LV|MT|NL|PT|SI|SK|EU|UK|US|PL|SE|NO|DK|CZ|HU|RO|BG|CH|TR|BR|MX|AR|IN|JP|KR|HK|SG|AU|NZ|CA|ZA|SA|AE|OM|KW|QA|BH|IL|RU|UA|KZ|CN|TW|TH|MY|ID|PH|VN|CL|CO|PE|GB)"

# marca -> datos. cat: tarjetas | monedas | suscripciones.  pf: plataforma.  pol: regla de país.
BRANDS = {
    # tarjetas regalo (saldo en euros para tu cuenta)
    "psn":       dict(cat="tarjetas", n="PlayStation Store", pf="ps", pol="es", c1="#0a3f9c", c2="#0070d1",
                      re=r"PlayStation Network|\bPSN\b.*(Card|Gift)|PlayStation Store", unit="€",
                      how="Canjéala en PlayStation Store (PS5, PS4 o la web) en una cuenta de España."),
    "xbox":      dict(cat="tarjetas", n="Xbox", pf="xbox", pol="es", c1="#0e5c0e", c2="#107c10",
                      re=r"XBOX Live.*(Card|Gift)|Xbox Gift Card|Xbox.*Prepaid Card", unit="€",
                      how="Canjéala en tu consola Xbox, en la app de Xbox o en microsoft.com/redeem con una cuenta de España."),
    "eshop":     dict(cat="tarjetas", n="Nintendo eShop", pf="switch", pol="eur", c1="#b3000c", c2="#e60012",
                      re=r"Nintendo eShop", unit="€",
                      how="Canjéala en Nintendo eShop desde tu Switch o Switch 2 con una cuenta europea en euros."),
    "steam":     dict(cat="tarjetas", n="Steam", pf="pc", pol="eur", c1="#0e1a2b", c2="#2a475e",
                      re=r"Steam (Wallet|Gift Card)", unit="€",
                      how="Canjéala en Steam (Juegos → Canjear un código) en una cuenta en euros."),
    "battlenet": dict(cat="tarjetas", n="Battle.net", pf="pc", pol="eur", c1="#06305e", c2="#148eff",
                      re=r"Battle\.?net|Blizzard (Gift|Balance)", unit="€",
                      how="Canjéala en Battle.net (Cuenta → Canjear código) en una cuenta europea."),
    "epic":      dict(cat="tarjetas", n="Epic Games", pf="pc", pol="eur", c1="#1a1a1a", c2="#3a3a3a",
                      re=r"Epic Games Gift Card|Fortnite (EUR|€)\s?\d+.*Gift Card", unit="€",
                      how="Canjéala en la Epic Games Store o en Fortnite con una cuenta en euros."),
    "googleplay": dict(cat="tarjetas", n="Google Play", pf="movil", pol="es", c1="#0b6b3a", c2="#01875f",
                      re=r"Google Play", unit="€",
                      how="Canjéala en la app Google Play de tu móvil Android con una cuenta de España."),
    # monedas de juegos
    "vbucks":    dict(cat="monedas", n="V-Bucks (pavos)", pf="multi", pol="eu", c1="#3d1f8f", c2="#7b3fe4",
                      re=r"V-?Bucks", unit="V-Bucks",
                      how="Se canjean en tu cuenta de Epic Games y los usas en Fortnite. Mira para qué plataforma es el código."),
    "robux":     dict(cat="monedas", n="Robux (Roblox)", pf="todas", pol="eu", c1="#2b2b2b", c2="#4a4a4a",
                      re=r"Robux|Roblox (Game )?(eCard|Gift Card)", unit="Robux",
                      how="Canjéalo en roblox.com/redeem con tu cuenta de Roblox."),
    "fcpoints":  dict(cat="monedas", n="FC Points", pf="multi", pol="eu", c1="#08233f", c2="#00b2a9",
                      re=r"\bFC\s?(2\d|Points)\b.*Points|FC Points|Ultimate Team Points", unit="FC Points",
                      how="Se canjean en EA SPORTS FC (Ultimate Team). Comprueba la plataforma del código."),
    "codpoints": dict(cat="monedas", n="COD Points", pf="multi", pol="eu", c1="#151515", c2="#4b5320",
                      re=r"COD Points|Call of Duty.*Points", unit="COD Points",
                      how="Se canjean en Call of Duty (Black Ops, Warzone). Comprueba la plataforma del código."),
    "valorant":  dict(cat="monedas", n="Valorant Points", pf="pc", pol="eu", c1="#5a0f18", c2="#ff4655",
                      re=r"Valorant.*(Points|Gift|Card)|VALORANT", unit="VP",
                      how="Se canjean en el cliente de Riot (Valorant) con una cuenta de la región Europa."),
    "lol":       dict(cat="monedas", n="League of Legends RP", pf="pc", pol="eu", c1="#0a1428", c2="#c89b3c",
                      re=r"League of Legends", unit="RP",
                      how="Se canjean en el cliente de League of Legends con una cuenta EUW o EUNE."),
    "apex":      dict(cat="monedas", n="Apex Coins", pf="multi", pol="eu", c1="#4d0f0f", c2="#da292a",
                      re=r"Apex (Legends )?.*Coins", unit="Apex Coins",
                      how="Se canjean en Apex Legends. Comprueba la plataforma del código."),
    "minecoins": dict(cat="monedas", n="Minecoins", pf="multi", pol="eu", c1="#2f4d1a", c2="#62a630",
                      re=r"Minecoins", unit="Minecoins",
                      how="Se canjean en Minecraft (Bedrock) para el Marketplace."),
    # suscripciones
    "gamepass":  dict(cat="suscripciones", n="Xbox Game Pass", pf="xbox", pol="es", c1="#0e5c0e", c2="#2ecc40",
                      re=r"Game Pass", unit="meses",
                      how="Se canjea en tu cuenta Microsoft (Xbox o PC). Las tarjetas de España o EU sirven en España."),
    "psplus":    dict(cat="suscripciones", n="PlayStation Plus", pf="ps", pol="es", c1="#6b4b00", c2="#f5a700",
                      re=r"PlayStation Plus|PS Plus", unit="meses",
                      how="Se canjea en PlayStation Store en una cuenta de España."),
    "nso":       dict(cat="suscripciones", n="Nintendo Switch Online", pf="switch", pol="eur", c1="#b3000c", c2="#ff3a43",
                      re=r"Switch Online", unit="meses",
                      how="Se canjea en Nintendo eShop con una cuenta europea."),
    "eaplay":    dict(cat="suscripciones", n="EA Play", pf="multi", pol="eu", c1="#1b0f3b", c2="#ff4747",
                      re=r"EA Play", unit="meses",
                      how="Se canjea en tu cuenta de EA (EA app, Xbox o PlayStation según el código)."),
    "ubisoft":   dict(cat="suscripciones", n="Ubisoft+", pf="pc", pol="eu", c1="#00103a", c2="#0070ff",
                      re=r"Ubisoft\s?\+|Ubisoft Plus", unit="meses",
                      how="Se canjea en Ubisoft Connect."),
    "wow":       dict(cat="suscripciones", n="World of Warcraft · tiempo de juego", pf="pc", pol="eu", c1="#2a1a00", c2="#f8b700",
                      re=r"World of Warcraft.*(Game ?Time|Days|Month|Subscription)", unit="días",
                      how="Se canjea en Battle.net en una cuenta europea de World of Warcraft."),
}
CATS = {"tarjetas": "Tarjetas regalo", "monedas": "Monedas de juegos", "suscripciones": "Suscripciones", "mystery": "Mystery box"}
ORDER = list(BRANDS)

BAD = re.compile(r"\bACCOUNT\b|Account\b|Top[- ]?up|ONLY FOR NEW|\bTrial\b|Boost|Gold\s+\d|Leveling|Skins? Bundle|Altergift|Gift\b(?!.*Card)"
                 r"|Code Delivery|Manual|Server|Coins? >|Currency >|Items? >", re.I)
NON_EUR = re.compile(r"\b(USD|GBP|SEK|NOK|DKK|PLN|CZK|HUF|RON|BGN|CHF|TRY|BRL|MXN|ARS|INR|JPY|KRW|HKD|SGD|AUD|NZD|CAD|ZAR|SAR|AED|"
                     r"OMR|KWD|QAR|BHD|ILS|RUB|UAH|KZT|CNY|TWD|THB|MYR|IDR|PHP|VND|CLP|COP|PEN|TL)\b|\$|£|₹|¥|₺", re.I)
PLAT_OF_TEXT = [(r"PS5|PS4|PlayStation|PSN", "ps"), (r"Xbox|XBOX", "xbox"), (r"Switch|Nintendo", "switch"),
                (r"\bPC\b|Epic Games|Steam|Windows|Battle\.net|Riot|EA App|Origin", "pc"), (r"Android|iOS|Mobile", "movil")]
PF_NAME = {"pc": "PC", "ps": "PlayStation", "xbox": "Xbox", "switch": "Nintendo Switch", "movil": "Móvil", "multi": "Varias"}


def _country(title, region):
    for word, c in (("Spain", "ES"), ("España", "ES"), ("Europe", "EU"), ("Eurozone", "EU")):
        if re.search(r"\b" + word + r"\b", title, re.I):
            return c
    t = re.sub(r"\(.*?\)", " ", title)
    m = re.findall(r"(?<![A-Za-z])" + CC + r"(?![A-Za-z])", t)
    if m:
        c = m[-1].upper()
        return "UK" if c == "GB" else c
    r = (region or "").upper()
    if "SPAIN" in r:
        return "ES"
    if "EUROPE" in r:
        return "EU"
    if "REGION FREE" in r or "GLOBAL" in r:
        return "GL"
    for k, v in (("GERMANY", "DE"), ("FRANCE", "FR"), ("ITALY", "IT"), ("UNITED KINGDOM", "UK"), ("AMERICAS", "US"),
                 ("ASIA", "AS"), ("AUSTRALIA", "AU")):
        if k in r:
            return v
    return "??"


def _eur_value(title):
    t = title.replace("�", "€")
    m = re.search(r"(?:EUR|€)\s?(\d{1,4}(?:[.,]\d{1,2})?)\b|\b(\d{1,4}(?:[.,]\d{1,2})?)\s?(?:EUR|€)", t)
    if not m:
        return None
    v = float((m.group(1) or m.group(2)).replace(",", "."))
    return v if 1 <= v <= 500 else None


def _amount(title, unit):
    words = {"V-Bucks": r"V-?Bucks", "Robux": r"Robux", "FC Points": r"(?:FC )?Points", "COD Points": r"(?:COD )?Points",
             "VP": r"(?:Valorant )?(?:Points|VP)", "RP": r"(?:RP|Riot Points)", "Apex Coins": r"(?:Apex )?Coins", "Minecoins": r"Minecoins"}
    m = re.search(r"(\d{1,3}(?:[ .,]\d{3})+|\d{2,6})\s*" + words.get(unit, unit), title, re.I)
    if not m:
        return None
    return int(re.sub(r"[ .,]", "", m.group(1)))


def _months(title):
    m = re.search(r"(\d{1,3})\s*(?:Months?|M)\b", title, re.I)
    if m:
        return int(m.group(1))
    m = re.search(r"(\d{2,3})\s*Days?\b", title, re.I)
    if m:
        d = int(m.group(1))
        return 12 if d >= 360 else round(d / 30) or None
    return None


def _plan(brand, title):
    t = title.lower()
    if brand == "gamepass":
        for p in ("ultimate", "premium", "essential", "core", "standard"):
            if p in t:
                return p.title()
        return "PC" if " pc" in t else None
    if brand == "psplus":
        for p in ("premium", "extra", "essential"):
            if p in t:
                return p.title()
        return "Essential"
    if brand == "nso":
        base = "Familiar" if "family" in t else "Individual"
        return base + (" + Paquete de expansión" if "expansion" in t else "")
    if brand == "eaplay":
        return "Pro" if "pro" in t.split() else None
    return None


def _platform(text, default):
    for pat, pf in PLAT_OF_TEXT:
        if re.search(pat, text or ""):
            return pf
    return default


def classify(title, ptype, platform, region, price, url, img, store):
    """Fila de producto o None. ptype = tipo de producto de la tienda (Kinguin: PREPAID, RANDOM_KEY...)."""
    title = (title or "").strip()
    if not title or not url or not price or price <= 0:
        return None
    if ptype == "RANDOM_KEY":
        return _mystery(title, platform, region, price, url, img, store)
    if ptype not in ("PREPAID", "SUBSCRIPTION", "", None):
        return None
    if BAD.search(title):
        return None
    brand = next((b for b in ORDER if re.search(BRANDS[b]["re"], title, re.I)), None)
    if not brand:
        return None
    B = BRANDS[brand]
    country = _country(title, region)
    pol = B["pol"]
    if pol == "es" and country not in ("ES", "EU"):
        return None
    if pol == "eur" and country not in EUROZONE | {"EU"}:
        return None
    if pol == "eu" and country not in ("ES", "EU", "GL"):     # códigos de PlayStation/Xbox/Epic van ligados al país: solo España, UE o Global
        return None
    if NON_EUR.search(title.replace("�", "€")) and B["unit"] == "€":
        return None
    row = dict(brand=brand, cat=B["cat"], store=store, country=country, price=round(price, 2), url=url, title=title, img=img or "")
    if B["unit"] == "€":
        v = _eur_value(title)
        if not v or price > v * 1.15 or price < v * 0.55:    # precios absurdos fuera (por encima del valor o sospechosos)
            return None
        row.update(val=v, unit="€", pf=B["pf"])
    elif B["unit"] in ("meses", "días"):
        mth = _months(title)
        if not mth:
            return None
        row.update(val=mth, unit="meses", plan=_plan(brand, title), pf=B["pf"] if B["pf"] != "multi" else _platform(title + " " + (platform or ""), "pc"))
        if brand == "gamepass" and row["plan"] == "PC":
            row["pf"] = "pc"
    else:
        a = _amount(title, B["unit"])
        if not a:
            return None
        pf = {"multi": _platform(title + " " + (platform or ""), "pc"), "todas": "multi"}.get(B["pf"], B["pf"])
        row.update(val=a, unit=B["unit"], pf=pf)
    return row


def _mystery(title, platform, region, price, url, img, store):
    if re.search(r"Roblox|Fortnite Skin|Account", title, re.I) or price > 30:
        return None
    rg = (region or "").upper()
    if "REST OF THE WORLD" in rg or "AMERICAS" in rg or "ASIA" in rg:
        return None
    m = re.match(r"(.+?)\s+(?:EU\s+)?(?:PC\s+)?(?:Steam\s+)?(?:CD Key\s+)?or\s+(?:or\s+)?Mystery", title, re.I)
    chance = m.group(1).strip() if m else None   # "GTA VI or Mystery key": puede tocarte ese juego, casi siempre no
    qty = re.match(r"(\d+)\s*x\s", title)
    tail = title[m.end():] if m else title       # la plataforma de la clave aleatoria va después de "or Mystery"
    pf = "xbox" if re.search(r"XBOX", tail, re.I) else "pc"
    if chance:
        chance = re.sub(r"\s+(?:EU/NA|EU|\(EU\)|PC|Steam|CD Key|Xbox Series X\|S|Rockstar|Ubisoft Connect|EA App|Windows)(?=\s|$)", "", chance, flags=re.I).strip()
    return dict(brand="mystery", cat="mystery", store=store, country="EU" if "EUROPE" in rg else "GL", price=round(price, 2), url=url,
                title=title, img=img or "", val=int(qty.group(1)) if qty else 1, unit="claves", pf=pf, chance=chance)


def mystery_name(title, chance, pf):
    """Nombre claro en español. Nunca prometemos el juego: es una clave aleatoria."""
    plat = "Xbox" if pf == "xbox" else "Steam"
    if chance:
        return f"Clave aleatoria de {plat} (puede tocar {chance})"
    t = re.sub(r"\s+by\s+[\w_ .-]+$", "", title)
    t = re.sub(r"\b(PC|Steam|CD Key|Key|EU)\b", " ", t, flags=re.I)
    t = re.sub(r"\(\s*\)", " ", t)
    t = " ".join(t.split()).strip(" -–")
    q = re.match(r"(\d+)\s*x\s+(.*)", t)
    if q:
        n = int(q.group(1))
        return f"{n} {'clave aleatoria' if n == 1 else 'claves aleatorias'} de {plat} · {q.group(2)}"
    return t


# ---------------------------------------------------------------- build (update.py)

def _slug(s):
    s = s.lower().replace("€", "eur").replace("+", "plus").replace("ó", "o").replace("í", "i").replace("á", "a").replace("é", "e")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def _name(r):
    B = BRANDS.get(r["brand"])
    if r["cat"] == "mystery":
        return mystery_name(r["title"], r.get("chance"), r["pf"])
    v = r["val"]
    vs = (f"{v:g}" if isinstance(v, float) else f"{v:,}".replace(",", "."))
    if r["unit"] == "€":
        return f"Tarjeta {B['n']} {vs} €"
    if r["cat"] == "suscripciones":
        if r["brand"] == "wow":
            return f"{B['n']} · {v * 30 if v < 12 else 365} días"
        plan = f" {r['plan']}" if r.get("plan") else ""
        return f"{B['n']}{plan} · {v} {'mes' if v == 1 else 'meses'}"
    pf = f" ({PF_NAME[r['pf']]})" if B["pf"] == "multi" else ""
    return f"{vs} {r['unit']}{pf}" if r["brand"] not in ("robux",) else f"{vs} Robux"


def build(rows, out_path):
    """Junta las ofertas de todas las tiendas en productos con varias ofertas, la más barata primero."""
    prods = {}
    for r in rows:
        if r["cat"] == "mystery":
            key = ("mystery", _slug(r["title"])[:70])
        else:
            key = (r["brand"], r.get("plan") or "", r["pf"] if BRANDS[r["brand"]]["pf"] == "multi" else "", r["unit"], r["val"])
        p = prods.get(key)
        if not p:
            pid = "-".join((f"{x:g}" if isinstance(x, float) else str(x)) for x in key if x not in ("", "€"))
            p = prods[key] = dict(id=_slug(pid), cat=r["cat"], brand=r["brand"], n=_name(r), val=r["val"], unit=r["unit"],
                                  pf=r["pf"], plan=r.get("plan"), chance=r.get("chance"), img="", o={}, _im=[])
        im = r.get("img") or ""
        if im.startswith("https://") and not re.search(r"/banners/|/category/cache/|placeholder", im):
            # foto del producto de la tienda: mejor la de una tarjeta de España, luego UE/Global, luego la más barata
            p["_im"].append(({"ES": 0, "EU": 1, "GL": 1}.get(r["country"], 2), r["price"], im))
        k = (r["store"], r["country"])
        if k not in p["o"] or r["price"] < p["o"][k]["p"]:
            p["o"][k] = dict(s=r["store"], c=r["country"], p=r["price"], url=r["url"])
    # precio por unidad (V-Bucks, Robux, meses...): fuera lo que se aleja mucho de lo normal de esa marca
    import statistics
    per_unit = {}
    for p in prods.values():
        if p["cat"] in ("monedas", "suscripciones"):
            for o in p["o"].values():
                per_unit.setdefault((p["brand"], p.get("plan") or ""), []).append(o["p"] / p["val"])
    med = {k: statistics.median(v) for k, v in per_unit.items() if len(v) >= 3}
    for p in prods.values():
        m = med.get((p["brand"], p.get("plan") or ""))
        if m:
            p["o"] = {k: o for k, o in p["o"].items() if 0.35 * m <= o["p"] / p["val"] <= 2.2 * m}
    prods = {k: p for k, p in prods.items() if p["o"]}
    items = []
    for p in prods.values():
        p["o"] = sorted(p["o"].values(), key=lambda o: o["p"])
        p["p"] = p["o"][0]["p"]
        im = sorted(p.pop("_im"))
        p["src"] = im[0][2] if im else ""     # update.py la descarga a site/img/p/<id>.webp
        p.pop("img", None)
        items.append(p)
    rank = {b: i for i, b in enumerate(ORDER + ["mystery"])}
    items.sort(key=lambda p: (rank.get(p["brand"], 99), p.get("plan") or "", p["pf"], p["val"] if isinstance(p["val"], (int, float)) else 0))
    brands = {b: dict(n=B["n"], cat=B["cat"], pf=B["pf"], c1=B["c1"], c2=B["c2"], how=B["how"], unit=B["unit"]) for b, B in BRANDS.items()}
    brands["mystery"] = dict(n="Mystery box", cat="mystery", pf="pc", c1="#2a0f4d", c2="#f26a28", unit="claves",
                             how="Recibes una clave de Steam ALEATORIA. No eliges el juego: suele ser un juego indie o antiguo.")
    data = dict(cats=CATS, brands=brands, countries=COUNTRY_NAME, items=items)
    json.dump(data, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    per = {}
    for p in items:
        per[p["cat"]] = per.get(p["cat"], 0) + 1
    return per
