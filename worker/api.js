/*
 * OfertaGG · API de cuentas y avisos (Cloudflare Worker "ofertagg-api", dominio propio api.ofertagg.com)
 *
 * - Entrar con Google: la web manda el "credential" de Google; aquí se comprueba con Google y se crea la sesión.
 * - Lista de deseos (corazones) y avisos de precio guardados en la base de datos D1 (binding "DB").
 * - Cada día (Cron Trigger) mira los precios de la web y manda UN correo por persona con lo que ha bajado
 *   o ya ha salido a la venta. Solo si la variable ALERTAS = "on" (el dueño decide cuándo empezar).
 *
 * Variables del Worker (Settings > Variables):
 *   GOOGLE_CLIENT_ID  id de cliente de Google (público)
 *   RESEND_API_KEY    clave de Resend para enviar correos (SECRETO: tipo "Secret")
 *   ALERTAS           "on" para enviar correos; cualquier otra cosa = no se envía nada
 *   REMITE            remitente, p. ej. "OfertaGG <avisos@ofertagg.com>"
 */
const SITE = "https://ofertagg.com";
const DAY = 86400;
const MAX_CORREOS = 90; // plan gratis de Resend: 100 al día

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, created INTEGER, alerts INTEGER DEFAULT 1, weekly INTEGER DEFAULT 0, unsub TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER)`,
  `CREATE TABLE IF NOT EXISTS favs (user TEXT NOT NULL, game TEXT NOT NULL, name TEXT, target REAL, seen REAL, soon INTEGER DEFAULT 0, added INTEGER, PRIMARY KEY (user, game))`,
];
let ready = false;
async function init(env) {
  if (ready) return;
  for (const q of SCHEMA) await env.DB.prepare(q).run();
  ready = true;
}

const ORIGINS = ["https://ofertagg.com", "https://www.ofertagg.com", "https://ofertagg-web.ofertagg-oficial.workers.dev"];
let ORIGIN = SITE;
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
  "access-control-allow-origin": ORIGIN, "access-control-allow-headers": "content-type, authorization", "access-control-allow-methods": "GET, POST, OPTIONS", vary: "origin" } });
const now = () => Math.floor(Date.now() / 1000);
const rnd = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join("");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const eur = n => n.toFixed(2).replace(".", ",") + " €";

async function who(req, env) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!t) return null;
  return await env.DB.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.expires > ?").bind(t, now()).first();
}

async function me(env, u) {
  const { results } = await env.DB.prepare("SELECT game, target FROM favs WHERE user = ?").bind(u.id).all();
  return { user: { name: u.name, email: u.email, alerts: !!u.alerts, weekly: !!u.weekly }, favs: results };
}

async function login(req, env) {
  const { credential } = await req.json().catch(() => ({}));
  if (!credential) return json({ error: "falta credential" }, 400);
  // Google comprueba la firma del token y nos devuelve sus datos
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
  const t = await r.json().catch(() => ({}));
  if (!r.ok || t.aud !== env.GOOGLE_CLIENT_ID || !["accounts.google.com", "https://accounts.google.com"].includes(t.iss)
      || String(t.email_verified) !== "true" || Number(t.exp) < now()) return json({ error: "No se pudo comprobar tu cuenta de Google" }, 401);
  await env.DB.prepare("INSERT INTO users (id, email, name, created, unsub) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name")
    .bind(t.sub, t.email, t.given_name || t.name || t.email.split("@")[0], now(), rnd()).run();
  const token = rnd();
  await env.DB.prepare("INSERT INTO sessions (token, user, expires) VALUES (?, ?, ?)").bind(token, t.sub, now() + 180 * DAY).run();
  await env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now()).run();
  const u = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(t.sub).first();
  return json({ token, ...(await me(env, u)) });
}

export default {
  async fetch(req, env) {
    await init(env);
    const url = new URL(req.url);
    const o = req.headers.get("origin");
    ORIGIN = ORIGINS.includes(o) ? o : SITE;
    if (req.method === "OPTIONS") return json({});
    const path = url.pathname.replace(/^\/api/, "");
    if (req.method === "GET" && path === "/config") return json({ google: env.GOOGLE_CLIENT_ID || "" });
    if (req.method === "POST" && path === "/login") return login(req, env);
    if (req.method === "GET" && path === "/baja") {   // enlace de cada correo: dejar de recibir avisos sin entrar
      const k = url.searchParams.get("k") || "";
      const r = k && await env.DB.prepare("UPDATE users SET alerts = 0, weekly = 0 WHERE unsub = ?").bind(k).run();
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;background:#07080f;color:#eee;padding:40px;text-align:center">
        <h1>${r && r.meta.changes ? "Listo: ya no te mandaremos más correos" : "Enlace no válido"}</h1><p><a style="color:#ff8f55" href="${SITE}">Volver a OfertaGG</a></p>`, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    const u = await who(req, env);
    if (!u) return json({ error: "Tienes que entrar con Google" }, 401);
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    switch (path) {
      case "/me": return json(await me(env, u));
      case "/fav": {   // corazón o aviso de precio: {game, name, price, target, soon, on}
        const g = String(body.game || "").slice(0, 80);
        if (!g) return json({ error: "falta game" }, 400);
        if (body.on === false) await env.DB.prepare("DELETE FROM favs WHERE user = ? AND game = ?").bind(u.id, g).run();
        else {
          const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM favs WHERE user = ?").bind(u.id).first();
          if (n.n >= 300) return json({ error: "Máximo 300 juegos en la lista" }, 400);
          await env.DB.prepare(`INSERT INTO favs (user, game, name, target, seen, soon, added) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user, game) DO UPDATE SET name = excluded.name, target = excluded.target`)
            .bind(u.id, g, String(body.name || "").slice(0, 120), body.target > 0 ? +body.target : null, body.price > 0 ? +body.price : null, body.soon ? 1 : 0, now()).run();
        }
        return json(await me(env, u));
      }
      case "/prefs":
        await env.DB.prepare("UPDATE users SET alerts = ?, weekly = ? WHERE id = ?").bind(body.alerts ? 1 : 0, body.weekly ? 1 : 0, u.id).run();
        return json(await me(env, await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(u.id).first()));
      case "/logout":
        await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind((req.headers.get("authorization") || "").replace(/^Bearer /, "")).run();
        return json({ ok: true });
      case "/borrar":   // borrar la cuenta y todos sus datos (RGPD)
        for (const q of ["DELETE FROM favs WHERE user = ?", "DELETE FROM sessions WHERE user = ?", "DELETE FROM users WHERE id = ?"]) await env.DB.prepare(q).bind(u.id).run();
        return json({ ok: true });
    }
    return json({ error: "no existe" }, 404);
  },

  // Cron Trigger diario: avisos de bajada de precio y de lanzamiento
  async scheduled(_ev, env) {
    await init(env);
    if (env.ALERTAS !== "on" || !env.RESEND_API_KEY) return;
    const prices = {};
    for (const f of ["data.json", "tienda.json"]) {
      const r = await fetch(`${SITE}/${f}`, { cf: { cacheTtl: 0 } });
      if (!r.ok) continue;
      const d = await r.json();
      for (const g of d.games || []) {
        const ok = (g.o || []).filter(o => (o.rg === "Global" || o.rg === "Europa") && o.ed === "Standard" && o.p > 0);
        if (ok.length) prices[String(g.id)] = { p: Math.min(...ok.map(o => o.p)), soon: !!g.soon, n: g.n };
      }
    }
    const { results } = await env.DB.prepare(`SELECT f.*, u.email, u.name AS uname, u.unsub FROM favs f JOIN users u ON u.id = f.user WHERE u.alerts = 1`).all();
    const per = {};
    for (const f of results) {
      const c = prices[f.game];
      if (!c) continue;
      let why = null;
      if (f.target && c.p <= f.target && (!f.seen || c.p < f.seen - 0.01)) why = `ya está por debajo de tu precio (${eur(f.target)})`;
      else if (f.seen && c.p <= f.seen * 0.9) why = `ha bajado de ${eur(f.seen)}`;
      else if (f.soon && !c.soon) why = "¡ya ha salido!";
      if (why) (per[f.user] ||= { f, list: [] }).list.push({ game: f.game, n: c.n || f.name, p: c.p, why, soon: c.soon });
    }
    let sent = 0;
    for (const [user, { f, list }] of Object.entries(per)) {
      if (sent >= MAX_CORREOS) break;
      const rows = list.map(x => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee"><b>${esc(x.n)}</b><br><span style="color:#666">${esc(x.why)}</span></td>
        <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap"><b style="font-size:18px">${eur(x.p)}</b><br>
        <a href="${SITE}/#juego-${encodeURIComponent(x.game)}" style="color:#ff6b2c">Ver ofertas</a></td></tr>`).join("");
      const html = `<div style="font:15px/1.5 Arial,sans-serif;max-width:560px;margin:auto;color:#111">
        <h2 style="margin:0 0 6px">Hola ${esc(f.uname)}, buenas noticias de tu lista</h2>
        <p style="color:#555">Precios de claves que funcionan en España, comprobados hoy.</p><table style="width:100%;border-collapse:collapse">${rows}</table>
        <p style="color:#888;font-size:12px;margin-top:24px">Recibes este correo porque guardaste estos juegos en OfertaGG. Algunos enlaces son de afiliado.
        <a href="https://api.ofertagg.com/baja?k=${f.unsub}" style="color:#888">Dejar de recibir avisos</a></p></div>`;
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ from: env.REMITE || "OfertaGG <avisos@ofertagg.com>", to: [f.email],
          subject: list.length === 1 ? `${list[0].n}: ${list[0].why}` : `${list.length} juegos de tu lista han bajado`, html }),
      });
      if (!r.ok) { console.log("correo falló", r.status, await r.text()); continue; }
      sent++;
      for (const x of list) await env.DB.prepare("UPDATE favs SET seen = ?, soon = ? WHERE user = ? AND game = ?").bind(x.p, x.soon ? 1 : 0, user, x.game).run();
    }
    console.log(`Avisos enviados: ${sent}`);
  },
};
