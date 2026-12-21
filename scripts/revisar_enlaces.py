#!/usr/bin/env python3
"""Revisión diaria de los enlaces de afiliado (la ejecuta el robot al final).

Comprueba en site/data.json y site/tienda.json (juegos) y site/productos.json (tarjetas, monedas...):
  - que ninguna oferta de tienda se quede sin enlace
  - Kinguin: que el enlace lleve tu ID de afiliado (&ref=...)
  - Loaded: que vaya por el enlace de Impact (go.loaded.com/c/7957250/...)
  - que todo sea https y que no haya precios a 0
Y en las páginas generadas, que los botones de compra lleven rel="sponsored".

Si encuentra algo raro, lo escribe en el registro del robot como AVISO (sale en amarillo en GitHub)
y lo guarda en config/revision_enlaces.txt. Nunca para la actualización de precios.
"""
import glob, json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(R, "site")
REF = (os.environ.get("KINGUIN_REF") or "").strip()
LOADED = "https://go.loaded.com/c/7957250/"
problems, counts = [], {}


def check(where, store, url, price, juego=True):
    counts[store] = counts.get(store, 0) + 1
    if store == "steam" and not url:
        return                                   # Steam: la web usa la página oficial del juego
    if not url:
        problems.append(f"{where}: oferta de {store} sin enlace")
        return
    if not url.startswith("https://"):
        problems.append(f"{where}: enlace sin https ({url[:60]})")
    if store == "kinguin":
        m = re.search(r"[?&]ref=([^&]+)", url)
        if not m:
            problems.append(f"{where}: Kinguin SIN tu ID de afiliado (ref=)")
        elif REF and m.group(1) != REF:
            problems.append(f"{where}: Kinguin con un ref distinto al tuyo")
    if store == "loaded" and not url.startswith(LOADED):
        problems.append(f"{where}: Loaded sin el enlace de afiliado de Impact")
    if not price or price <= 0:
        problems.append(f"{where}: precio {price}")
    elif juego and price > 200 and store != "steam":
        problems.append(f"{where}: precio muy alto ({price} €), puede ser de reventa")


def main():
    data = json.load(open(os.path.join(SITE, "data.json"), encoding="utf-8"))
    for g in data["games"]:
        for o in g.get("o", []):
            check(g["n"], o["s"], o.get("url"), o.get("p"))
    for tj in sorted(glob.glob(os.path.join(SITE, "tienda*.json"))):      # juegos del catálogo de Kinguin y Loaded (dos archivos)
        for g in json.load(open(tj, encoding="utf-8"))["games"]:
            for o in g.get("o", []):
                check(g["n"], o["s"], o.get("url"), o.get("p"))
    pj = os.path.join(SITE, "productos.json")
    if os.path.exists(pj):
        for p in json.load(open(pj, encoding="utf-8"))["items"]:
            for o in p["o"]:
                check(p["n"], o["s"], o.get("url"), o.get("p"), juego=False)
    # botones de compra de las páginas para Google
    bad_rel = 0
    for f in glob.glob(os.path.join(SITE, "**", "index.html"), recursive=True):
        for a in re.findall(r'<a class="buy"[^>]*>', open(f, encoding="utf-8").read()):
            if "sponsored" not in a:
                bad_rel += 1
    if bad_rel:
        problems.append(f"{bad_rel} botones de compra sin rel=\"sponsored\" en las páginas SEO")
    if not REF:
        print("Nota: esta revisión no tiene KINGUIN_REF, así que solo mira que haya un ref=, no que sea el tuyo.")

    total = sum(counts.values())
    lines = [f"Revisión de enlaces: {total} ofertas · " + " · ".join(f"{k}: {v}" for k, v in sorted(counts.items()))]
    if problems:
        lines.append(f"{len(problems)} problemas:")
        lines += ["  - " + p for p in problems[:200]]
        for p in problems[:30]:
            print(f"::warning title=Enlace de afiliado::{p}")
    else:
        lines.append("Todo bien: todos los enlaces llevan tu ID de afiliado.")
    print("\n".join(lines))
    open(os.path.join(R, "config", "revision_enlaces.txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
