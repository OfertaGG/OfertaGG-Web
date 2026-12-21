(async function(){
"use strict";
document.getElementById("app").innerHTML='<div class="wrap"><div class="skel" style="height:420px;margin-top:20px;border-radius:28px"></div><div class="grid" style="margin-top:40px">'+'<div class="skel" style="height:220px"></div>'.repeat(8)+'</div></div>';
const getJ=u=>fetch(u,{cache:"no-cache"}).then(r=>{if(!r.ok)throw 0;return r.json()});
let D,PD,TD,PROMO;
try{[D,PD,TD,PROMO]=await Promise.all([getJ("data.json"),getJ("productos.json").catch(()=>null),getJ("tienda.json").catch(()=>null),getJ("promo.json").catch(()=>null)])}catch(e){document.getElementById("app").innerHTML='<div class="wrap"><div class="empty" style="margin-top:40px"><b>No se pudieron cargar los precios.</b><br>Recarga la página en unos segundos.</div></div>';return}
/* catálogo de tiendas (site/tienda.json): todos los juegos de Kinguin y Loaded que no están en la lista principal */
const CV={};
if(TD&&TD.games)TD.games.forEach(g=>{CV[g.id]=g.cv;g.o.forEach(o=>{o.was=o.p;o.exp=null;o.since=null});D.games.push(Object.assign({ab:g.sd||"",feats:[],langs:[],req:"",reqr:"",vid:0,hero:false,mc:null,ach:0,dlc:0,base:0,g:[],sd:"",dev:[],pub:[],ns:true,sh:1,rec:0,free:false,soon:false,rel:null,age:0},g))});
const GAMES=D.games;
const NG_TOTAL=GAMES.length+(TD&&TD.total?TD.total-TD.games.length:0);   // incluye los de tienda2.json
/* tarjetas regalo, monedas, suscripciones y mystery box (site/productos.json) */
PD=PD||{cats:{},brands:{},countries:{},items:[]};
const PRODS=PD.items, PBYID=Object.fromEntries(PRODS.map(p=>[p.id,p]));
const PCATS=[["tarjetas","Tarjetas regalo"],["monedas","Pavos y monedas"],["suscripciones","Suscripciones"],["mystery","Mystery box"]];
/* ---------- config ---------- */
const STORES={
  steam:{n:"Steam",c:"#1b2838",t:"#66c0f4",m:"S"},
  eneba:{n:"Eneba",c:"#7b3ff2",t:"#fff",m:"E"},
  instant:{n:"Instant Gaming",c:"#ff5400",t:"#fff",m:"IG"},
  kinguin:{n:"Kinguin",c:"#f2a900",t:"#1d1405",m:"K"},
  loaded:{n:"Loaded",c:"#00c2a0",t:"#03201a",m:"L"},
  fanatical:{n:"Fanatical",c:"#ff7a00",t:"#fff",m:"F"}
};
const REGIONS=["Global","Europa","Resto del mundo"];
const REGION_OK={"Global":true,"Europa":true,"Resto del mundo":false};
/* Platforms: every key is for one platform. PC = Steam key. */
const PLATS={pc:{n:"PC",key:"Clave de Steam",slug:"pc"},xbox:{n:"Xbox",key:"Clave de Xbox",slug:"xbox"},ps:{n:"PlayStation",key:"Código de PlayStation",slug:"playstation"},switch:{n:"Switch",key:"Código de Nintendo eShop",slug:"switch"}};
const PF_ORDER=["pc","xbox","ps","switch"];
const PF_BY_SLUG=Object.fromEntries(PF_ORDER.map(k=>[PLATS[k].slug,k]));
const GENRE_ORDER=["Acción","Aventura","RPG","Mundo abierto","Shooter","Soulslike","Terror","Fútbol","Deportes","Carreras","Estrategia","Simulación","Indie","Cooperativo","Multijugador","Casual","Gratis"];
const GENRE_IMG={"Acción":2807960,"Aventura":1174180,"RPG":1086940,"Mundo abierto":1091500,"Shooter":553850,"Soulslike":1245620,"Terror":3764200,"Fútbol":3405690,"Deportes":2878980,"Carreras":1551360,"Estrategia":3551340,"Simulación":413150,"Indie":367520,"Cooperativo":1426210,"Multijugador":2767030,"Casual":1868140,"Gratis":1665460};
/* Real site: dates come from the affiliate feeds as-is. Demo feeds only: shift dates so the demo stays "live". */
const UPDATED=new Date(D.updated);
const DATA_DAY=new Date(UPDATED.getFullYear(),UPDATED.getMonth(),UPDATED.getDate());
const now=new Date(); const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
const SHIFT=D.demo?Math.max(0,Math.round((today-DATA_DAY)/864e5)):0;
const DAY=864e5;
function shiftISO(iso){if(!iso)return null;const d=new Date(iso+"T23:59:59");return new Date(d.getTime()+SHIFT*DAY)}
GAMES.forEach(g=>{g.o.forEach(o=>{o.pf=o.pf||"pc";o.pv=o.pv||"PC";o.end=shiftISO(o.exp);o.sinceD=o.since?new Date(new Date(o.since+"T00:00:00").getTime()+SHIFT*DAY):null});g.relD=g.rel?new Date(g.rel+"T00:00:00"):null;g.sh=Math.min(g.sh,4)});
const BYID=Object.fromEntries(GAMES.map(g=>[g.id,g]));

/* ---------- helpers ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const eur=n=>n.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2})+" €";
const norm=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[™®©:’'\-]/g," ").replace(/\s+/g," ").toLowerCase().trim();
const img=(id,k)=>CV[id]||`img/${id}_${k}.webp`;
const fmtD=d=>d.toLocaleDateString("es-ES",{day:"numeric",month:"short"});
const fmtDL=d=>d.toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
const STEAM=id=>`https://store.steampowered.com/app/${id}/`;
function store(k,lg){const s=STORES[k];return `<span class="st${lg?" st-lg":""}"><i style="background:${s.c};color:${s.t}">${s.m}</i>${s.n}</span>`}
function daysLeft(d){return Math.ceil((d-now)/DAY)}
function leftTxt(d){const n=daysLeft(d);return n<=0?"Termina hoy":n===1?"Termina mañana":`Termina en ${n} días`}
const ICON={
  search:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  heart:'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  heartO:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  bell:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  clock:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  ext:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  l:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>',
  r:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>',
  x:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="m5 12 5 5L20 7"/></svg>',
  play:'<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  warn:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>'
};

/* ---------- price engine ---------- */
/* An offer is alive when it has no end date (regular price) or its end date has not passed. Expired offers never reach the page. */
const alive=o=>!o.end||o.end>=now;
function liveOffers(g){return g.o.filter(alive)}
function isDeal(o){return (o.end&&alive(o))||(o.official&&o.p<o.was)}
/* Card price: cheapest live offer, Standard edition, region that activates in Spain. */
function bestFor(g,pf){
  if(g.free&&pf==="pc") return {free:true};
  const c=liveOffers(g).filter(o=>o.pf===pf&&o.ed==="Standard"&&REGION_OK[o.rg]).sort((a,b)=>a.p-b.p);
  if(!c.length) return null;
  const b=c[0]; const deals=c.filter(isDeal);
  const off=Math.round((1-b.p/b.was)*100);
  return {o:b,p:b.p,was:b.was,off:off>0?off:0,deal:deals.length>0,count:new Set(c.map(o=>o.s)).size};
}
/* Juegos que no están en Steam (consola): su mejor precio es el de la plataforma más barata. */
const best=g=>bestFor(g,"pc")||(g.ns?PF_ORDER.map(k=>bestFor(g,k)).filter(Boolean).sort((a,b)=>a.p-b.p)[0]||null:null);
GAMES.forEach(g=>{g.b=best(g);g.pfs=PF_ORDER.filter(k=>liveOffers(g).some(o=>o.pf===k));g.af=liveOffers(g).some(o=>o.s!=="steam"&&REGION_OK[o.rg])});
const pfCount=k=>GAMES.filter(g=>g.pfs.includes(k)).length;
const CONTACT_EMAIL="ofertagg.oficial@gmail.com";
const LIVE_STORES=Object.keys(STORES).filter(k=>GAMES.some(g=>g.o.some(o=>o.s===k)));
const SOON_STORES=Object.keys(STORES).filter(k=>!LIVE_STORES.includes(k));
const soonRow=()=>SOON_STORES.length?`<span class="soon-l">Próximamente</span>${SOON_STORES.map(k=>`<span class="st-soon">${store(k)}</span>`).join("")}`:"";
/* "Nueva oferta": a deal that appeared in the last few days. On popular games it goes straight to the top of the home page. */
const NUEVA=(D.nueva_dias||7)*DAY;
/* Only a real, live discount counts: it must have an end date, be cheaper than the normal price by at least 5%, and be recent. */
const isNew=o=>o.end&&alive(o)&&o.p<=o.was*0.95&&o.sinceD&&(now-o.sinceD)<NUEVA&&o.sinceD.getFullYear()>2001;
GAMES.forEach(g=>{const n=liveOffers(g).filter(o=>o.pf==="pc"&&isNew(o)&&o.ed==="Standard"&&REGION_OK[o.rg]).sort((a,b)=>a.p-b.p);g.nw=n[0]||null;g.hot=!!(g.pop&&g.nw)});
const POP_HI=250000, POP_MID=60000;
const RK=g=>(g.rec||g.rk||0)*(g.af||g.free||g.soon?1:0.35);   // los que solo están en Steam (sin comisión) bajan en el orden   // popularidad: reseñas de Steam, o una estimación para juegos que no están en Steam
const tierOf=g=>RK(g)>=POP_HI?3:(RK(g)>=POP_MID||g.pop)?2:1;

/* ---------- state ---------- */
const LS={get(k,d){try{const v=localStorage.getItem("ofertagg_"+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem("ofertagg_"+k,JSON.stringify(v))}catch(e){}}};
const S={token:LS.get("token",null),user:LS.get("token",null)?LS.get("user",null):null,wish:new Set(LS.get("wish",[])),prefs:LS.get("prefs",{weekly:true,drops:true,launch:false}),alerts:LS.get("alerts",{})};
function saveWish(){LS.set("wish",[...S.wish]);updWish()}
function updWish(){const c=$("#wishCount");c.textContent=S.wish.size;c.hidden=!S.wish.size}
function toast(t){const el=document.createElement("div");el.className="toast";el.setAttribute("role","status");el.textContent=t;document.body.append(el);setTimeout(()=>el.remove(),2600)}

/* ---------- components ---------- */
function priceBlock(g,compact,bo){
  const b=bo===undefined?g.b:bo;
  if(!b) return `<span class="base-tag">Sin stock</span>`;
  if(b.free) return `<div class="price"><span class="now">Gratis</span></div>`;
  return `<div class="price">${b.off&&b.deal?`<span class="off">-${b.off}%</span>`:""}<span class="now num">${eur(b.p)}</span>${b.off&&b.deal&&!compact?`<span class="was num">${eur(b.was)}</span>`:""}</div>`;
}
function flags(g){
  const f=[];
  if(g.nw) f.push(`<span class="pill pill-hot">Nueva oferta</span>`);
  if(g.soon) f.push(`<span class="pill pill-soon">Reserva · ${fmtD(g.relD)}</span>`);
  else if(g.relD&&(now-g.relD)/DAY<75) f.push(`<span class="pill pill-new">Nuevo</span>`);
  if(g.free) f.push(`<span class="pill pill-free">Gratis</span>`);
  return f.length?`<div class="flag">${f.join("")}</div>`:"";
}
function pfBadges(g){return g.pfs.length>1||g.pfs[0]!=="pc"?`<div class="pfs">${g.pfs.map(k=>`<span class="pfb pf-${k}">${PLATS[k].n}</span>`).join("")}</div>`:""}
function card(g){return cardB(g,g.b)}
function cardB(g,b){
  const on=S.wish.has(g.id);
  let lbl="";
  if(b&&!b.free) lbl=b.deal?`<div class="lbl">Mejor precio</div>${store(b.o.s)}`:`<div class="lbl">Precio base</div>${store(b.o.s)}`;
  if(b&&b.free) lbl=`<div class="lbl">Disponible en</div>${store("steam")}`;
  return `<a class="card" href="#juego-${g.id}" aria-label="${esc(g.n)}">
    <div class="card-img"><img loading="lazy" src="${img(g.id,"h")}" alt="">${flags(g)}
      <button class="heart${on?" on":""}" data-wish="${g.id}" aria-label="${on?"Quitar de":"Añadir a"} la lista de deseos">${on?ICON.heart:ICON.heartO}</button></div>
    <div class="card-b"><div class="card-t">${esc(g.n)}</div>${pfBadges(g)}
      <div class="card-p"><div>${lbl}</div>${priceBlock(g,true,b)}</div></div></a>`;
}
function tierMark(t){return `<b>${[1,2,3].map(i=>`<i class="${i<=t?"":"off"}"></i>`).join("")}</b>`}
function shelf({title,sub,items,more,tier,row,big}){
  if(!items.length) return "";
  return `<section class="shelf"><div class="shelf-h"><div>${tier?`<div class="tier">${tierMark(tier)}${["","Menos conocidos","Popularidad media","Los más populares"][tier]}</div>`:""}<h2>${title}</h2>${sub?`<p>${sub}</p>`:""}</div>${more?`<a class="more" href="${more}">Ver todos →</a>`:""}</div>
  <div class="${row?"row":"grid"+(big?" big":"")}">${items.map(card).join("")}</div></section>`;
}
function genreCount(gn){return GAMES.filter(g=>g.g.includes(gn)).length}
function gtile(gn){return `<a class="gtile" href="#juegos-${slug(gn)}"><img loading="lazy" src="${img(GENRE_IMG[gn],"h")}" alt=""><span>${gn}</span><small>${genreCount(gn)}</small></a>`}
const slug=s=>norm(s).replace(/ /g,"-");
const GENRE_BY_SLUG=Object.fromEntries(GENRE_ORDER.map(g=>[slug(g),g]));

/* ---------- weekly update info ---------- */
function lastMonday(d0){const d=new Date(d0);const k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return d}
const UPD=D.demo?today:DATA_DAY; const NEXT=new Date(lastMonday(UPD).getTime()+7*DAY);

/* ---------- views ---------- */
const app=$("#app");
/* ---------- productos: tarjetas regalo, monedas, suscripciones, mystery box ---------- */
const BR=k=>PD.brands[k]||{n:k,c1:"#2a2d55",c2:"#4a4f8a",how:""};
const fmtN=v=>Number(v).toLocaleString("es-ES",{maximumFractionDigits:2});
const UNIT_S={"V-Bucks":"V-Bucks","Robux":"Robux","FC Points":"FC Points","COD Points":"COD Points","VP":"VP","RP":"RP","Apex Coins":"Coins","Minecoins":"Minecoins"};
const PF_N={pc:"PC",ps:"PlayStation",xbox:"Xbox",switch:"Switch",movil:"Móvil",multi:"Varias"};
const GIFT='<svg viewBox="0 0 64 64" width="100%" height="100%" fill="none"><rect x="8" y="26" width="48" height="32" rx="5" fill="#ff6b2c"/><rect x="5" y="17" width="54" height="13" rx="4" fill="#ff8f55"/><rect x="28" y="17" width="8" height="41" fill="#ffd36b"/><path d="M32 17c-6-11-17-9-15-2 1 4 9 3 15 2zm0 0c6-11 17-9 15-2-1 4-9 3-15 2z" fill="#ffd36b"/><text x="32" y="50" text-anchor="middle" font-family="Unbounded,Arial Black" font-weight="800" font-size="16" fill="#1a0903">?</text></svg>';
function valTxt(p){
  if(p.cat==="mystery") return p.val>1?`${p.val}<small>claves</small>`:`?`;
  if(p.unit==="€") return `${fmtN(p.val)}<small>€</small>`;
  if(p.unit==="meses") return p.brand==="wow"?`${p.val>=12?365:p.val*30}<small>días</small>`:`${p.val}<small>${p.val==1?"mes":"meses"}</small>`;
  return `${fmtN(p.val)}<small>${UNIT_S[p.unit]||p.unit}</small>`;
}
function gcard(p,lg){
  if(p.im) return `<div class="gc photo${lg?" lg":""}" style="--bgi:url('${p.im}')"><img src="${p.im}" alt="${esc(p.n)}" loading="lazy" decoding="async"></div>`;
  if(p.cat==="mystery") return `<div class="gc mystery${lg?" lg":""}"><span class="gc-brand">Mystery box${p.pf==="xbox"?" · Xbox":" · Steam"}</span><span class="gc-val">${valTxt(p)}</span><span class="q">?</span></div>`;
  const b=BR(p.brand);
  return `<div class="gc${lg?" lg":""}" style="--c1:${b.c1};--c2:${b.c2}"><span class="gc-chip"></span><span class="gc-brand">${esc(b.n)}${p.plan?" "+esc(p.plan):""}${PD.brands[p.brand]&&PD.brands[p.brand].pf==="multi"&&p.pf?` · ${PF_N[p.pf]||""}`:""}</span><span class="gc-val${p.unit!=="€"&&p.unit!=="meses"?" stack":""}">${valTxt(p)}</span></div>`;
}
function saveTxt(p){return p.unit==="€"&&p.p<p.val-0.05?`<span class="save">Pagas ${Math.round((1-p.p/p.val)*100)}% menos que su valor</span>`:""}
function pcard(p){
  const o=p.o[0];
  return `<a class="pcard" href="#producto-${p.id}">${gcard(p)}<div class="pcard-t">${esc(p.n)}</div>
    <div class="pcard-m"><div><div class="lbl">${p.o.length>1?`${p.o.length} ofertas · desde`:"Precio"}</div>${store(o.s)}</div><div class="price"><span class="now num">${eur(p.p)}</span></div></div>${saveTxt(p)}</a>`;
}
const pOf=(cat,brand)=>PRODS.filter(p=>p.cat===cat&&(!brand||p.brand===brand));
const minP=list=>list.length?Math.min(...list.map(p=>p.p)):null;
function brandsOf(cat){const seen=[];PRODS.forEach(p=>{if(p.cat===cat&&!seen.includes(p.brand))seen.push(p.brand)});return seen}
function btile(brand,cat){
  const list=pOf(cat,brand); if(!list.length) return "";
  const rep=list.find(p=>p.unit==="€"&&p.val>=20)||[...list].sort((a,b)=>a.val-b.val)[Math.floor(list.length/3)];
  return `<a class="btile" href="#marca-${brand}">${gcard(rep)}<b>${esc(BR(brand).n)}</b><small>${list.length} ${list.length===1?"opción":"opciones"} · desde <b>${eur(minP(list))}</b></small></a>`;
}
const CAT_INFO={
  tarjetas:{t:"Tarjetas regalo",d:"Saldo para PlayStation Store, Xbox, Nintendo eShop, Steam, Battle.net y más, a menos de su valor. Solo mostramos tarjetas que se canjean en cuentas de España o en euros.",g:"radial-gradient(600px 300px at 100% 0%,#0070d155,transparent 70%),radial-gradient(500px 260px at 0% 100%,#e6001233,transparent 70%)"},
  monedas:{t:"Pavos y monedas de juegos",d:"V-Bucks (pavos) de Fortnite, Robux, FC Points, COD Points, Valorant Points y más. Códigos para canjear en tu cuenta: nunca te pedimos tu contraseña.",g:"radial-gradient(600px 300px at 100% 0%,#7b3fe455,transparent 70%),radial-gradient(500px 260px at 0% 100%,#00b2a933,transparent 70%)"},
  suscripciones:{t:"Suscripciones",d:"Xbox Game Pass, PlayStation Plus, Nintendo Switch Online, EA Play y más, con el precio de cada tienda. Códigos válidos para cuentas de España o Europa.",g:"radial-gradient(600px 300px at 100% 0%,#2ecc4055,transparent 70%),radial-gradient(500px 260px at 0% 100%,#f5a70033,transparent 70%)"},
  mystery:{t:"Mystery box · claves sorpresa",d:"Claves de Steam aleatorias desde menos de 1 €. Es una lotería: casi siempre toca un juego indie o antiguo, y muy rara vez el juego grande del título.",g:"radial-gradient(600px 300px at 100% 0%,#a77bff55,transparent 70%),radial-gradient(500px 260px at 0% 100%,#ff6b2c33,transparent 70%)"}
};
const MYSTERY_NOTE=`<div class="note warn">${ICON.warn}<span><b>Qué es una mystery box:</b> pagas poco y recibes una clave de Steam <b>al azar</b>. No eliges el juego. Si el título dice "puede tocar GTA VI" (u otro juego), la probabilidad de que toque es muy pequeña: lo normal es recibir un juego indie o antiguo. Cómprala solo si te gusta la sorpresa.</span></div>`;

let PF_SEL="all", P_SORT="val";
function viewProducts(cat,brand){
  const info=CAT_INFO[cat]; const all=pOf(cat);
  const brands=brandsOf(cat);
  if(brand&&!brands.includes(brand)) brand=null;
  const title=brand?(cat==="tarjetas"?`Tarjetas ${BR(brand).n}`:BR(brand).n):info.t;
  const rep=(brand?pOf(cat,brand):all).find(p=>p.unit==="€"&&p.val>=20)||(brand?pOf(cat,brand):all)[0];
  app.innerHTML=`<div class="wrap"><nav class="crumbs"><a href="#">Inicio</a><span>/</span>${brand?`<a href="#${cat}">${info.t}</a><span>/</span>`:""}<span>${esc(title)}</span></nav>
    <section class="cathero" style="--chg:${info.g}"><div><span class="eyebrow">${all.length} productos · ${brands.length} marcas</span><h1 style="margin-top:8px">${esc(title)}</h1>
      <p>${brand&&BR(brand).how?esc(BR(brand).how):info.d}</p></div><div class="art">${rep?gcard(rep,1):""}</div></section>
    ${cat==="mystery"?`<div style="margin-top:14px">${MYSTERY_NOTE}</div>`:""}
    <div class="chiprow">${cat!=="mystery"?`<a class="chip${brand?"":" on"}" href="#${cat}">Todas<small>${all.length}</small></a>${brands.map(b=>`<a class="chip${b===brand?" on":""}" href="#marca-${b}">${esc(BR(b).n)}<small>${pOf(cat,b).length}</small></a>`).join("")}`:""}
      <span style="flex:1"></span><select class="sel" id="psort" aria-label="Ordenar"><option value="val">Ordenar por valor</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option>${cat==="tarjetas"?'<option value="save">Más ahorro</option>':""}</select></div>
    <div id="plist"></div>
    ${PRODS.length?"":`<div class="empty"><b>Estamos cargando los productos.</b><br>El robot los añade en la próxima actualización (cada día).</div>`}
    <section class="shelf faq"><div class="shelf-h"><h2>Preguntas frecuentes</h2></div>${prodFaq(cat)}</section></div>`;
  $("#psort").value=P_SORT;
  $("#psort").onchange=e=>{P_SORT=e.target.value;draw()};
  function sorted(list){const f={val:(a,b)=>a.brand===b.brand?((a.plan||"").localeCompare(b.plan||"")||a.val-b.val):0,asc:(a,b)=>a.p-b.p,desc:(a,b)=>b.p-a.p,save:(a,b)=>(b.val-b.p)/b.val-(a.val-a.p)/a.val}[P_SORT];return [...list].sort(f)}
  function draw(){
    const el=$("#plist");
    if(cat==="mystery"||brand||P_SORT!=="val"){el.innerHTML=`<div class="pgrid">${sorted(brand?pOf(cat,brand):all).map(pcard).join("")}</div>`;return}
    el.innerHTML=brands.map(b=>{const list=sorted(pOf(cat,b));return `<section class="shelf" style="margin-top:30px"><div class="shelf-h"><div><h2>${esc(BR(b).n)}</h2><p>${list.length} opciones · desde ${eur(minP(list))}</p></div><a class="more" href="#marca-${b}">Ver todas →</a></div><div class="row">${list.map(pcard).join("")}</div></section>`}).join("");
  }
  draw();
}
function prodFaq(cat){
  const q={
    tarjetas:[["¿Puedo usar una tarjeta de otro país?","PlayStation, Xbox y Google Play solo aceptan tarjetas del mismo país que tu cuenta: por eso solo te enseñamos tarjetas de España (o de la UE cuando la tienda lo indica). Steam, Nintendo eShop y Battle.net aceptan tarjetas en euros de cualquier país de la zona euro, y te decimos de qué país es cada una."],
      ["¿Por qué cuesta menos que su valor?","Las tiendas de claves compran tarjetas al por mayor y las revenden más baratas. El saldo que recibes es el mismo que el de la tarjeta oficial."],
      ["¿Cómo recibo el código?","La tienda te lo envía por correo o lo ves en tu cuenta de la tienda justo después de pagar. Luego lo canjeas en tu consola, PC o móvil."]],
    monedas:[["¿Me pedirán mi contraseña?","No. Solo mostramos códigos que canjeas tú en tu cuenta. Las recargas que piden tus datos de acceso las quitamos de la web."],
      ["¿Sirve en cualquier plataforma?","Depende del código. Lo indicamos en el nombre: V-Bucks para PC, PlayStation, Xbox... Mira siempre la plataforma antes de comprar."]],
    suscripciones:[["¿Se suman al tiempo que ya tengo?","Normalmente sí: el tiempo se añade a tu suscripción actual. Algunas tiendas marcan códigos que no se acumulan; míralo en la tienda antes de pagar."],
      ["¿Qué diferencia hay entre Essential, Extra y Premium?","Son niveles de la misma suscripción: cuanto más alto, más juegos incluidos y más ventajas. Compara el precio de cada nivel aquí mismo."]],
    mystery:[["¿Qué juego me va a tocar?","No se sabe: es una clave aleatoria de Steam. Lo más habitual es un juego indie o antiguo. El juego del título es solo una posibilidad, normalmente muy pequeña."],
      ["¿Es legal?","Sí. Son claves de Steam normales que la tienda reparte al azar. Las mostramos con su aviso para que sepas exactamente qué compras."]]
  }[cat]||[];
  return q.map(([a,b])=>`<details><summary>${a}</summary><p>${b}</p></details>`).join("");
}
let PSEL=null;
function countryTxt(p,c){
  const cn=PD.countries[c]||c, pol=(PD.brands[p.brand]||{}).pf;
  if(p.cat==="mystery") return c==="EU"?"Europa":"Global";
  if(c==="GL") return "Global";
  if(c==="EU") return "Europa (UE)";
  return `Tarjeta de ${cn}`;
}
function regionNote(p){
  const b=PD.brands[p.brand]||{}; const cs=new Set(p.o.map(o=>o.c));
  if(p.cat==="mystery") return MYSTERY_NOTE;
  if(["psn","xbox","googleplay","gamepass","psplus"].includes(p.brand)) return `<div class="reg-note ok">${ICON.check}<span>Solo te mostramos códigos de <b>España</b>${cs.has("EU")?" o de la <b>UE</b>":""}: son los que funcionan en una cuenta española.</span></div>`;
  if(p.unit==="€") return `<div class="reg-note ok">${ICON.check}<span>Tarjeta en <b>euros</b>: funciona en cuentas europeas en euros. Te indicamos el país de cada tarjeta.</span></div>`;
  return `<div class="reg-note ok">${ICON.check}<span>Códigos para <b>Europa o Global</b>: funcionan en cuentas de España.</span></div>`;
}
function viewProduct(id){
  const p=PBYID[id]; if(!p){location.hash="#tarjetas";return}
  PSEL=0;
  const b=BR(p.brand), info=CAT_INFO[p.cat];
  const sib=PRODS.filter(x=>x.brand===p.brand&&x.id!==p.id&&(x.plan||"")===(p.plan||"")).slice(0,12);
  app.innerHTML=`<div class="wrap"><nav class="crumbs"><a href="#">Inicio</a><span>/</span><a href="#${p.cat}">${info.t}</a><span>/</span>${p.cat!=="mystery"?`<a href="#marca-${p.brand}">${esc(b.n)}</a><span>/</span>`:""}<span>${esc(p.n)}</span></nav>
    <div class="pp-top"><div style="min-width:0;display:flex;flex-direction:column;gap:18px">
      <div class="pp-art">${gcard(p,1)}</div>
      <div><span class="eyebrow">${info.t}${p.pf&&PF_N[p.pf]?" · "+PF_N[p.pf]:""}</span><h1 class="gp-title">${esc(p.n)}</h1>
      ${p.chance?`<p style="color:var(--muted);margin:10px 0 0">Clave aleatoria de ${p.pf==="xbox"?"Xbox":"Steam"}. Puede tocar <b style="color:var(--fg)">${esc(p.chance)}</b>, pero lo normal es que toque otro juego.</p>`:""}</div>
      <dl class="facts" style="grid-template-columns:auto 1fr"><dt>Qué compras</dt><dd>${p.cat==="mystery"?"Una clave de juego aleatoria":p.cat==="suscripciones"?"Un código de suscripción":p.cat==="monedas"?"Un código de monedas para el juego":"Un código de saldo (tarjeta digital)"}</dd>
        <dt>Entrega</dt><dd>Digital, por correo o en tu cuenta de la tienda</dd>
        ${p.unit==="€"?`<dt>Valor</dt><dd class="num">${eur(p.val)}</dd>`:""}
        <dt>Plataforma</dt><dd>${PF_N[p.pf]||"Varias"}</dd></dl>
      <div><h2 style="font-size:18px;margin-bottom:12px">Cómo se canjea</h2><ol class="steps">${(p.cat==="mystery"?["Compra la clave en la tienda.","Copia el código que te envían.",`Ábrelo en ${p.pf==="xbox"?"tu Xbox o microsoft.com/redeem":"Steam: Juegos → Activar un producto en Steam"}.`,"Descubre qué juego te ha tocado."]:["Compra el código en la tienda que elijas aquí.","Te llega al momento por correo o en tu cuenta de la tienda.",b.how||"Canjéalo en tu cuenta."]).map(t=>`<li>${esc(t)}</li>`).join("")}</ol></div>
    </div><aside class="buy" id="pbuy" aria-label="Comparar precios"></aside></div>
    ${sib.length?`<section class="shelf"><div class="shelf-h"><div><h2>Otros valores de ${esc(b.n)}</h2></div><a class="more" href="#marca-${p.brand}">Ver todos →</a></div><div class="row">${sib.map(pcard).join("")}</div></section>`:""}
  </div>
  <div class="mbuy"><div><div class="lbl" style="font-size:11px;color:var(--dim)">Mejor precio</div><span class="now num">${eur(p.p)}</span></div><a class="btn btn-gold" href="#pbuy" onclick="document.getElementById('pbuy').scrollIntoView({behavior:'smooth'});return false">Comparar tiendas</a></div>`;
  renderPBuy(p);
}
function renderPBuy(p){
  const el=$("#pbuy"); const best=p.o[0];
  el.innerHTML=`<div><span class="eyebrow">Mejor precio ahora</span><div class="buy-best" style="margin-top:6px"><span class="now num">${eur(p.p)}</span>${store(best.s,1)}</div>
    ${p.unit==="€"?`<div style="font-size:12.5px;color:var(--dim);margin-top:6px">Valor de la tarjeta: ${eur(p.val)}${p.p<p.val?` · <b style="color:var(--ok)">ahorras ${eur(p.val-p.p)}</b>`:""}</div>`:""}</div>
    ${regionNote(p)}
    <div class="offers" role="radiogroup" aria-label="Elige tienda">${p.o.map((o,i)=>`<label class="offer${PSEL===i?" on":""}"><input type="radio" name="ppick" value="${i}" ${PSEL===i?"checked":""}><span class="radio"></span>
      <span class="offer-m">${store(o.s)}<span class="offer-sub"><span>${esc(countryTxt(p,o.c))}</span></span></span>
      <span class="price">${i===0?`<span class="best-badge">Más barato</span>`:""}<span class="now num">${eur(o.p)}</span></span></label>`).join("")}</div>
    ${(()=>{const o=PSEL!=null?p.o[PSEL]:null;return o?`<a class="btn btn-gold go" href="${esc(o.url)}" target="_blank" rel="sponsored noopener">Ir a comprar en ${STORES[o.s].n} · ${eur(o.p)} ${ICON.ext}</a>${codeBox(o.s)}`:`<button class="btn btn-gold go" disabled>Elige una tienda para continuar</button>`})()}
    <p class="buy-foot" style="margin:0">Te llevamos a la tienda que elijas; la compra se hace allí. Precios comprobados el ${fmtDL(UPD)}. Pueden cambiar en la tienda.</p>`;
  el.querySelectorAll("[name=ppick]").forEach(r=>r.onchange=()=>{PSEL=+r.value;renderPBuy(p);const go=$("#pbuy .go");go&&go.focus({preventScroll:true})});
}

/* ---------- home ---------- */
function viewHome(){
  const pop=GAMES.filter(g=>!g.soon);
  const hotG=GAMES.filter(g=>g.hot).sort((a,b)=>RK(b)-RK(a));
  // juego del mes y destacado de hoy (site/promo.json, lo elige el robot: lo más jugado en Steam con oferta de nuestras tiendas)
  const PM=PROMO&&PROMO.juego_del_mes&&BYID[PROMO.juego_del_mes.id], PH=PROMO&&PROMO.destacado_hoy&&BYID[PROMO.destacado_hoy.id];
  const promoTag=g=>g===PM?`<span style="color:var(--gold-2)">★ Juego del mes${PROMO.juego_del_mes.top?` · nº ${PROMO.juego_del_mes.top} en jugadores de Steam`:""}</span>`:g===PH?`<span style="color:var(--gold-2)">Destacado de hoy</span>`:"";
  const feat=[...new Set([PM,PH,...hotG,...GAMES.filter(g=>g.hero&&!g.hot)].filter(Boolean))].slice(0,7);
  const masJugados=PROMO&&PROMO.mas_jugados?PROMO.mas_jugados.map(x=>BYID[x.id]).filter(Boolean):[];
  const deals=GAMES.filter(g=>!g.soon&&g.b&&!g.b.free).map(g=>{
      const ds=liveOffers(g).filter(o=>o.end&&o.ed==="Standard"&&REGION_OK[o.rg]).sort((a,b)=>a.p-b.p);
      return ds.length?{g,o:ds[0],off:Math.round((1-ds[0].p/ds[0].was)*100)}:null}).filter(Boolean)
    .sort((a,b)=>b.off-a.off).slice(0,8);
  const steamDeals=GAMES.filter(g=>!g.soon&&g.b&&g.b.deal&&g.b.off>=20).sort((a,b)=>RK(b)-RK(a));
  const newRel=GAMES.filter(g=>!g.soon&&g.relD&&(now-g.relD)/DAY<420).sort((a,b)=>b.relD-a.relD);
  const soon=GAMES.filter(g=>g.soon).sort((a,b)=>a.relD-b.relD);
  const t3=pop.filter(g=>tierOf(g)===3&&!g.free), t2=pop.filter(g=>tierOf(g)===2&&!g.free), t1=pop.filter(g=>tierOf(g)===1&&!g.free);
  const under5=pop.filter(g=>g.b&&!g.b.free&&g.b.p<5).sort((a,b)=>RK(b)-RK(a));
  const under10=pop.filter(g=>g.b&&!g.b.free&&g.b.p>=5&&g.b.p<10).sort((a,b)=>RK(b)-RK(a));
  const foot=GAMES.filter(g=>g.g.includes("Fútbol")||g.g.includes("Deportes")).sort((a,b)=>RK(b)-RK(a));
  const free=GAMES.filter(g=>g.free);
  const consoleOnly=GAMES.filter(g=>g.pfs.some(k=>k!=="pc")).sort((a,b)=>RK(b)-RK(a));
  const cards=pOf("tarjetas"), myst=pOf("mystery").sort((a,b)=>a.p-b.p);
  const cardPick=["psn","xbox","eshop"].map(b=>cards.find(p=>p.brand===b&&p.val>=20)).filter(Boolean);
  const nProd=PRODS.length;
  const NG=Math.max(GAMES.length,NG_TOTAL);
  const pfTile=k=>{const list=GAMES.filter(g=>g.pfs.includes(k)).sort((a,b)=>RK(b)-RK(a));
    return `<a class="pftile pf-${k}" href="#${PLATS[k].slug}"><div><b>${PLATS[k].n}</b><br><small>${list.length} juegos · ${PLATS[k].key.toLowerCase()}</small></div><small style="color:var(--fg);font-weight:700">Ver juegos →</small>
      <div class="imgs">${list.slice(0,3).map(g=>`<img loading="lazy" src="${img(g.id,"h")}" alt="">`).join("")}</div></a>`};
  const showcase=[["psn","tarjetas"],["eshop","tarjetas"],["xbox","tarjetas"],["steam","tarjetas"],["vbucks","monedas"],["robux","monedas"],["gamepass","suscripciones"],["nso","suscripciones"],["fcpoints","monedas"],["valorant","monedas"],["psplus","suscripciones"],["battlenet","tarjetas"]].map(([b,c])=>btile(b,c)).filter(Boolean);
  app.innerHTML=`<div class="wrap">
  <div class="bento">
  <section class="hero" aria-label="Destacados">${feat.map((g,i)=>`<div class="hero-slide${i?"":" on"}" data-i="${i}">
      <img src="${img(g.id,g.hero?"hero":"s0")}" alt="" ${i?'loading="lazy"':'fetchpriority="high"'}>
      <div class="hero-copy"><span class="eyebrow">${promoTag(g)?promoTag(g):g.hot?`<span style="color:var(--gold-2)">Nueva oferta · ${leftTxt(g.nw.end).toLowerCase()}</span>`:g.soon?"Próximamente":g.relD&&(now-g.relD)/DAY<300?"Lanzamiento reciente":"Destacado"} · ${esc(g.g.slice(0,2).join(" · "))}</span>
        <h1>${esc(g.n)}</h1><p>${esc(g.sd)}</p>
        <div class="hero-price">${g.b&&!g.b.free?`<span class="big num">${eur(g.b.p)}</span>${g.b.off&&g.b.deal?`<span class="off">-${g.b.off}%</span>`:""}<span style="color:var(--muted);font-size:13px">en</span>${store(g.b.o.s,1)}`:""}</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-gold" href="#juego-${g.id}">${g.b&&g.b.count>1?`Comparar ${g.b.count} tiendas`:"Ver el juego"}</a><button class="btn btn-line" data-wish="${g.id}">${S.wish.has(g.id)?"En tu lista":"Añadir a mi lista"}</button></div></div></div>`).join("")}
    <div class="hero-dots">${feat.map((g,i)=>`<button class="${i?"":"on"}" data-dot="${i}" aria-label="${esc(g.n)}"><img src="${img(g.id,"h")}" alt=""></button>`).join("")}</div>
  </section>
  <div class="bento-side">
    <a class="promo" href="#tarjetas" style="--pg:linear-gradient(135deg,#0b3a8f 0%,#141a44 60%,#0b0d18)"><div class="promo-cards">${cardPick.map(p=>gcard(p)).join("")}</div><span class="go-arrow">${ICON.r}</span>
      <span class="eyebrow">Tarjetas regalo</span><h3>PlayStation, Xbox, eShop y Steam</h3><p>${cards.length?`Desde ${eur(minP(cards))} · válidas en España`:"Muy pronto"}</p></a>
    <a class="promo" href="#mystery" style="--pg:linear-gradient(135deg,#4a1fb0 0%,#24104f 55%,#0b0d18)"><span class="mbox" style="width:96px;height:96px">${GIFT}</span><span class="go-arrow">${ICON.r}</span>
      <span class="eyebrow">Mystery box</span><h3>Claves sorpresa de Steam</h3><p>${myst.length?`Desde ${eur(myst[0].p)} · juego aleatorio`:"Muy pronto"}</p></a>
  </div></div>

  <div class="trust">
    <div><span class="ti">${ICON.check}</span><div><b>Solo claves y códigos</b><span>Nada de cuentas compartidas</span></div></div>
    <div><span class="ti"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg></span><div><b>Válidos en España</b><span>Región revisada en cada oferta</span></div></div>
    <div><span class="ti">${ICON.clock}</span><div><b>Precios de hoy</b><span>Comprobados el ${fmtD(UPD)}</span></div></div>
    <div><span class="ti"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h6"/></svg></span><div><b class="num">${(NG+nProd).toLocaleString("es-ES")} productos</b><span>${NG.toLocaleString("es-ES")} juegos${nProd?` · ${nProd} códigos`:""}</span></div></div>
  </div>
  <div class="stores-row"><span class="eyebrow">Comparamos precios en</span>${LIVE_STORES.map(k=>store(k,1)).join("")}${soonRow()}</div>

  <section class="shelf"><div class="shelf-h"><div><h2>Elige tu plataforma</h2><p>Cada clave es para una plataforma. Te decimos siempre cuál es.</p></div></div>
    <div class="pftiles">${PF_ORDER.map(pfTile).join("")}</div></section>

  ${hotG.length?`<section class="shelf"><div class="shelf-h"><div><div class="tier"><span class="live"></span>Recién rebajados</div><h2>Nuevas ofertas en juegos populares</h2><p>Bajadas de precio que acaban de aparecer.</p></div><a class="more" href="#ofertas">Todas las ofertas →</a></div>
    <div class="hotgrid">${hotG.slice(0,6).map(g=>{const o=g.nw,off=Math.round((1-o.p/o.was)*100);return `<a class="hotc" href="#juego-${g.id}"><img loading="lazy" src="${img(g.id,"h")}" alt=""><div class="hotc-b"><span class="pill pill-hot">Nueva · -${off}%</span><b>${esc(g.n)}</b>
      <div class="hotc-p"><span class="now num">${eur(o.p)}</span><span class="was num">${eur(o.was)}</span>${store(o.s)}</div><span class="clock">${ICON.clock}${leftTxt(o.end)}</span></div></a>`}).join("")}</div></section>`:""}
  ${masJugados.length?shelf({title:"Lo más jugado ahora",sub:"Los juegos con más jugadores en Steam esta semana que puedes comprar más baratos con clave.",items:masJugados.slice(0,12),more:"#juegos",tier:3}):""}
  ${shelf({title:"Los más populares",sub:"Lo que más se juega ahora mismo, con el precio más bajo entre nuestras tiendas.",items:t3.slice(0,10),more:"#juegos",tier:3})}

  ${showcase.length?`<section class="shelf"><div class="shelf-h"><div><h2>Tarjetas, pavos y suscripciones</h2><p>Recarga tu cuenta por menos. Solo códigos que funcionan en España.</p></div><a class="more" href="#tarjetas">Ver todo →</a></div>
    <div class="brandgrid">${showcase.join("")}</div></section>`:""}

  ${deals.length?`<section class="shelf"><div class="shelf-h"><div><h2>Ofertas que terminan pronto</h2><p>Descuentos con fecha de fin. Cuando una oferta caduca, desaparece sola.</p></div><a class="more" href="#ofertas">Ver todas →</a></div>
    <div class="deals">${deals.map(({g,o,off})=>`<a class="deal" href="#juego-${g.id}"><img loading="lazy" src="${img(g.id,"h")}" alt=""><div style="min-width:0"><div class="deal-n">${esc(g.n)}</div>
      <div class="deal-m">${store(o.s)}<span>${o.rg}</span><span class="clock">${ICON.clock}${leftTxt(o.end)}</span></div></div>
      <div class="price"><span class="off">-${off}%</span><span class="now num">${eur(o.p)}</span><span class="was num">${eur(o.was)}</span></div></a>`).join("")}</div></section>`:""}
  ${shelf({title:"Rebajados en Steam",sub:"Descuentos oficiales de Steam de al menos un 20 %.",items:steamDeals.slice(0,12),more:"#ofertas",row:1})}
  ${shelf({title:"Nuevos lanzamientos",sub:"Los juegos que han salido en los últimos meses.",items:newRel.slice(0,12),more:"#novedades",row:1})}
  ${shelf({title:"Próximamente · reservas",sub:"Reserva al mejor precio antes del lanzamiento.",items:soon.slice(0,10),more:"#proximamente",row:1})}
  ${shelf({title:"PlayStation, Xbox y Switch",sub:"Códigos para consola al mejor precio.",items:consoleOnly.slice(0,12),more:"#playstation",row:1})}

  ${myst.length?`<section class="shelf"><div class="shelf-h"><div><h2>Mystery box</h2><p>Claves aleatorias de Steam. No eliges el juego: es una sorpresa.</p></div><a class="more" href="#mystery">Ver todas →</a></div>
    <div class="row">${myst.slice(0,10).map(pcard).join("")}</div></section>`:""}

  <section class="shelf"><div class="shelf-h"><div><h2>Explora por género</h2></div><a class="more" href="#juegos">Todo el catálogo →</a></div>
    <div class="genres">${GENRE_ORDER.map(gtile).join("")}</div></section>

  ${shelf({title:"Por menos de 5 €",items:under5.slice(0,12),more:"#juegos",row:1})}
  ${shelf({title:"Entre 5 y 10 €",items:under10.slice(0,12),more:"#juegos",row:1})}
  ${shelf({title:"Fútbol y deportes",items:foot.slice(0,12),more:"#juegos-futbol",row:1})}
  ${shelf({title:"Muy recomendados",sub:"Juegos con muchísimas reseñas positivas.",items:t2.slice(0,15),more:"#juegos",tier:2})}
  ${shelf({title:"Joyas por descubrir",sub:"Menos conocidos, igual de buenos.",items:t1.slice(0,10),tier:1})}
  ${shelf({title:"Gratis para jugar",items:free.slice(0,12),row:1})}

  <section class="shelf" id="como"><div class="shelf-h"><div><h2>Cómo funciona OfertaGG</h2></div></div>
    <div class="how"><div><span class="n">1</span><h3>Busca lo que quieres</h3><p>Un juego, una tarjeta regalo, pavos o una suscripción. Por nombre, plataforma o sección.</p></div>
    <div><span class="n">2</span><h3>Compara tiendas</h3><p>Precio de cada tienda separado por plataforma, edición y región, para que sepas exactamente qué compras.</p></div>
    <div><span class="n">3</span><h3>Compra en la tienda</h3><p>Eliges la oferta y te llevamos a la tienda. El pago y el código los gestiona la tienda.</p></div></div>
    <p class="disclose">OfertaGG no vende nada. Algunos enlaces son de afiliado: si compras a través de ellos, la tienda puede pagarnos una comisión sin coste extra para ti. Siempre mostramos primero la oferta más barata.</p></section>

  <section class="shelf"><div class="alerts"><div><h2>Que las ofertas te encuentren a ti</h2><p>${D.demo?"Entra con tu cuenta de Google y te avisamos":"Muy pronto podrás entrar con tu cuenta de Google y te avisaremos"} por correo con las nuevas ofertas, o cuando un juego de tu lista baje de precio.</p>
    <div style="margin-top:18px">${S.user?`<button class="btn btn-gold" data-act="account">Gestionar mis avisos</button>`:`<button class="btn btn-gold" data-act="login"><span class="g-ico">G</span>Entrar con Google</button>`}</div></div>
    <ul><li>${ICON.check}Resumen semanal de ofertas nuevas</li><li>${ICON.check}Aviso cuando un juego de tu lista baja de precio</li><li>${ICON.check}Avisos de lanzamientos y reservas</li><li>${ICON.check}Puedes darte de baja cuando quieras</li></ul></div></section>

  <section class="shelf faq"><div class="shelf-h"><h2>Preguntas frecuentes</h2></div>
    <details><summary>¿Vendéis juegos o tarjetas?</summary><p>No. Somos un comparador: buscamos el precio en varias tiendas y te enviamos a la que elijas. La compra, el pago y la entrega del código se hacen en esa tienda.</p></details>
    <details><summary>¿Qué significa Global, Europa o Resto del mundo?</summary><p>Es la región en la que se puede activar la clave. Las claves Global y Europa se activan en España. Las de "Resto del mundo" no se activan en Europa, por eso las mostramos aparte y con aviso.</p></details>
    <details><summary>¿Cada cuánto se actualizan los precios?</summary><p>Todos los días. Dos veces al día comprobamos los precios de las tiendas, añadimos ofertas y productos nuevos y quitamos los que ya no existen. Las ofertas con fecha de fin desaparecen solas en cuanto caducan.</p></details>
    <details><summary>¿Las tarjetas regalo sirven en España?</summary><p>Solo te enseñamos las que sí: tarjetas de PlayStation, Xbox y Google Play de España, y tarjetas en euros para Steam, Nintendo eShop o Battle.net. En cada tarjeta indicamos su país.</p></details>
    <details><summary>¿Qué es una mystery box?</summary><p>Una clave de Steam aleatoria muy barata. No eliges el juego y casi siempre toca uno indie o antiguo. La mostramos siempre con su aviso.</p></details>
    <details><summary>¿Por qué un juego sale sin descuento?</summary><p>Los juegos nunca se quitan de la web. Si ahora no hay ninguna oferta, ves el precio normal de cada tienda, marcado como "Precio base". Solo tachamos un precio cuando el descuento es real.</p></details>
    <details><summary>¿Qué es la edición Standard o Deluxe?</summary><p>Muchos juegos tienen varias ediciones con contenido extra. Cada edición tiene su propia lista de precios para que no compares cosas distintas.</p></details></section>
  </div>`;
  startHero(feat.length);
}

let heroT=null;
function startHero(n){
  clearInterval(heroT); let i=0;
  const go=k=>{i=(k+n)%n;document.querySelectorAll(".hero-slide").forEach(s=>s.classList.toggle("on",+s.dataset.i===i));document.querySelectorAll("[data-dot]").forEach(s=>s.classList.toggle("on",+s.dataset.dot===i))};
  app.querySelectorAll("[data-dot]").forEach(b=>b.onclick=()=>{go(+b.dataset.dot);clearInterval(heroT)});
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches) heroT=setInterval(()=>go(i+1),6500);
}

/* catalog */
const F={q:"",genres:new Set(),stores:new Set(),max:80,region:"es",deals:false,feats:new Set(),sort:"pop",mode:"all",pf:"all"};
function viewCatalog(mode,genreSlug,q,pf){
  F.mode=mode; F.genres=new Set(); F.q=q||""; F.pf=pf||"all";
  if(genreSlug&&GENRE_BY_SLUG[genreSlug]) F.genres.add(GENRE_BY_SLUG[genreSlug]);
  F.deals=mode==="ofertas"; F.sort=mode==="novedades"?"new":mode==="proximamente"?"soon":mode==="ofertas"?"off":"pop";
  const title={all:F.genres.size?[...F.genres][0]:F.pf!=="all"?`Juegos de ${PLATS[F.pf].n}`:"Todos los juegos",ofertas:"Ofertas de la semana",novedades:"Nuevos lanzamientos",proximamente:"Próximamente",gratis:"Juegos gratis",search:`Resultados para "${F.q}"`}[mode];
  const feats=["Un jugador","Multijugador en línea","Cooperativo en línea","JcJ en línea"];
  app.innerHTML=`<div class="wrap"><nav class="crumbs"><a href="#">Inicio</a><span>/</span><span>${esc(title)}</span></nav>
  <div class="cat"><aside class="filters" id="filters" aria-label="Filtros">
    <div class="fclose" style="display:none;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-family:var(--f-display);font-size:20px">Filtros</b><button class="btn btn-gold" id="fdone">Ver resultados</button></div>
    <details class="fgrp" open><summary>Plataforma</summary><div class="fopts">
      <label class="chk"><input type="radio" name="fpf" value="all" ${F.pf==="all"?"checked":""}>Todas</label>
      ${PF_ORDER.map(k=>`<label class="chk"><input type="radio" name="fpf" value="${k}" ${F.pf===k?"checked":""}>${PLATS[k].n}<small>${pfCount(k)}</small></label>`).join("")}</div></details>
    <details class="fgrp" open><summary>Género</summary><div class="fopts">${GENRE_ORDER.map(gn=>`<label class="chk"><input type="checkbox" id="fg-${slug(gn)}" data-f="genres" value="${gn}" ${F.genres.has(gn)?"checked":""}>${gn}<small>${genreCount(gn)}</small></label>`).join("")}</div></details>
    <details class="fgrp" open><summary>Precio máximo</summary><div class="fopts"><input class="range" type="range" id="fmax" min="5" max="80" step="5" value="${F.max}"><div class="lbl-row"><span>5 €</span><b class="num" id="fmaxv">${F.max>=80?"Sin límite":"Hasta "+F.max+" €"}</b></div></div></details>
    <details class="fgrp" open><summary>Tienda</summary><div class="fopts">${Object.keys(STORES).map(k=>`<label class="chk"><input type="checkbox" id="fs-${k}" data-f="stores" value="${k}">${store(k)}</label>`).join("")}</div></details>
    <details class="fgrp"><summary>Región de activación</summary><div class="fopts">
      <label class="chk"><input type="radio" name="freg" id="fr-es" value="es" checked>Se activa en España</label>
      <label class="chk"><input type="radio" name="freg" id="fr-all" value="all">Todas las regiones</label></div></details>
    <details class="fgrp"><summary>Características</summary><div class="fopts">${feats.map(f=>`<label class="chk"><input type="checkbox" id="ff-${slug(f)}" data-f="feats" value="${f}">${f}</label>`).join("")}</div></details>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="fdeals" ${F.deals?"checked":""}>Solo juegos con oferta activa</label>
  </aside>
  <div style="min-width:0"><div class="cat-head"><h1>${esc(title)}</h1><span id="ccount" class="num" style="color:var(--muted);font-size:13px"></span>
    <button class="btn btn-line fbtn" id="fopen"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filtros</button>
    <select class="sel" id="fsort" aria-label="Ordenar"><option value="pop">Más populares</option><option value="off">Mayor descuento</option><option value="asc">Precio: menor a mayor</option><option value="desc">Precio: mayor a menor</option><option value="new">Más recientes</option><option value="soon">Próximos lanzamientos</option><option value="mc">Mejor valorados</option></select></div>
    <div class="chips" id="activeChips" style="margin-bottom:14px"></div>
    <div class="grid" id="cgrid"></div><button class="btn btn-line morebtn" id="cmore" hidden>Cargar más juegos</button></div></div></div>`;
  $("#fopen").onclick=()=>$("#filters").classList.add("open");
  $("#fdone").onclick=()=>{$("#filters").classList.remove("open");window.scrollTo(0,0)};
  $("#cmore").onclick=()=>{CAT_N+=48;drawCat()};
  $("#fsort").value=F.sort;
  app.querySelectorAll("[data-f]").forEach(i=>i.onchange=()=>{F[i.dataset.f][i.checked?"add":"delete"](i.value);renderCat()});
  $("#fmax").oninput=e=>{F.max=+e.target.value;$("#fmaxv").textContent=F.max>=80?"Sin límite":"Hasta "+F.max+" €";renderCat()};
  app.querySelectorAll("[name=freg]").forEach(r=>r.onchange=()=>{F.region=r.value;renderCat()});
  app.querySelectorAll("[name=fpf]").forEach(r=>r.onchange=()=>{F.pf=r.value;renderCat()});
  $("#fdeals").onchange=e=>{F.deals=e.target.checked;renderCat()};
  $("#fsort").onchange=e=>{F.sort=e.target.value;renderCat()};
  renderCat();
}
function catPrice(g){
  if(g.free) return {p:0,off:0,deal:false};
  const pf=F.pf==="all"?"pc":F.pf;
  if(g.free&&pf!=="pc") return null;
  let c=liveOffers(g).filter(o=>(o.pf===pf||(F.pf==="all"&&g.ns))&&o.ed==="Standard"&&(F.region==="all"||REGION_OK[o.rg]));   // juegos sin Steam: en "Todas" cuenta su consola
  if(F.stores.size) c=c.filter(o=>F.stores.has(o.s));
  if(!c.length) return null;
  c.sort((a,b)=>a.p-b.p);
  return {p:c[0].p,off:Math.round((1-c[0].p/c[0].was)*100),deal:c.some(isDeal)};
}
let CAT_N=48, CAT_LIST=[];
function drawCat(){
  const list=CAT_LIST;
  $("#cgrid").innerHTML=list.length?list.slice(0,CAT_N).map(g=>cardB(g,F.pf==="all"?g.b:bestFor(g,F.pf))).join(""):`<div class="empty" style="grid-column:1/-1"><b>No hay juegos con estos filtros.</b><br>Prueba a quitar algún filtro o a subir el precio máximo.</div>`;
  const m=$("#cmore"); m.hidden=list.length<=CAT_N; m.textContent=`Cargar más juegos (${list.length-CAT_N>0?list.length-CAT_N:0} más)`;
}
function renderCat(){
  const qn=expand(norm(F.q));
  let list=GAMES.filter(g=>{
    if(F.mode==="novedades"&&(g.soon||!g.relD||(now-g.relD)/DAY>420)) return false;
    if(F.mode==="proximamente"&&!g.soon) return false;
    if(F.mode==="gratis"&&!g.free) return false;
    if(qn&&!norm(g.n+" "+g.dev.join(" ")+" "+g.pub.join(" ")+" "+g.g.join(" ")+" "+g.pfs.map(k=>PLATS[k].n).join(" ")).includes(qn)) return false;
    for(const gn of F.genres) if(!g.g.includes(gn)) return false;
    for(const f of F.feats) if(!g.feats.includes(f)) return false;
    const cp=catPrice(g); if(!cp) return false; g._cp=cp;
    if(F.max<80&&cp.p>F.max) return false;
    if(F.deals&&!cp.deal) return false;
    return true;});
  const s={pop:(a,b)=>RK(b)-RK(a),off:(a,b)=>b._cp.off-a._cp.off,asc:(a,b)=>a._cp.p-b._cp.p,desc:(a,b)=>b._cp.p-a._cp.p,new:(a,b)=>(b.relD||0)-(a.relD||0),soon:(a,b)=>(a.soon===b.soon?(a.relD-b.relD):a.soon?-1:1),mc:(a,b)=>(b.mc||0)-(a.mc||0)}[F.sort];
  list.sort(s);
  $("#ccount").textContent=list.length+" juegos";
  const chips=[...F.genres].map(gn=>`<button class="chip on" data-rm="genres|${gn}">${gn} ✕</button>`).concat([...F.stores].map(k=>`<button class="chip on" data-rm="stores|${k}">${STORES[k].n} ✕</button>`));
  $("#activeChips").innerHTML=chips.join("");
  $("#activeChips").querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{const[k,v]=b.dataset.rm.split("|");F[k].delete(v);const i=app.querySelector(`[data-f="${k}"][value="${CSS.escape(v)}"]`);if(i)i.checked=false;renderCat()});
  CAT_LIST=list; CAT_N=48; drawCat();
}

/* game page */
let G=null, sel={pf:"pc",ed:"Standard",rg:null,pick:null,shot:0};
function viewGame(id){
  const g=BYID[id]; if(!g){viewHome();return}
  G=g; sel={pf:"pc",ed:"Standard",rg:null,pick:null,shot:0};
  const shots=[...Array(g.sh).keys()];
  const sameCo=GAMES.filter(x=>x.id!==g.id&&(x.pub.some(p=>g.pub.includes(p))||x.dev.some(d=>g.dev.includes(d))));
  const similar=GAMES.filter(x=>x.id!==g.id&&!sameCo.includes(x)).map(x=>({x,s:x.g.filter(t=>g.g.includes(t)).length+RK(x)/1e7})).sort((a,b)=>b.s-a.s).slice(0,5).map(o=>o.x);
  const mcCls=g.mc>=85?"":"mid";
  app.innerHTML=`<div class="gp"><div class="gp-bg"><img src="${img(g.id,"h")}" alt=""></div><div class="wrap">
    <nav class="crumbs"><a href="#">Inicio</a><span>/</span><a href="#juegos-${slug(g.g[0]||"accion")}">${esc(g.g[0]||"Juegos")}</a><span>/</span><span>${esc(g.n)}</span></nav>
    <div class="gp-top"><div style="min-width:0">
      <div class="tier">${tierMark(tierOf(g))}${g.soon?"Próximo lanzamiento":g.st?"Claves de "+[...new Set(g.o.map(o=>STORES[o.s]?STORES[o.s].n:o.s))].join(" y "):["","Joya por descubrir","Muy recomendado","Muy popular"][tierOf(g)]}</div>
      <h1 class="gp-title">${esc(g.n)}</h1>
      <div class="gp-sub"><span>${esc(g.dev.join(", "))}</span>${g.relD?`<span>· ${g.soon?"Sale el":"Lanzado el"} <b>${fmtDL(g.relD)}</b></span>`:""}${g.mc?`<span>· <span class="score ${mcCls}">${g.mc}</span> Metacritic</span>`:""}${g.rec?`<span>· <b class="num">${g.rec.toLocaleString("es-ES")}</b> reseñas en Steam</span>`:""}</div>
      <div class="tags" style="margin:14px 0 16px">${g.g.map(t=>`<a class="tag" href="#juegos-${slug(t)}">${esc(t)}</a>`).join("")}</div>
      <div class="gal-main" id="galMain"><img id="galImg" src="${img(g.id,"s0")}" alt="Captura de ${esc(g.n)}">
        <button class="gal-nav l" data-gal="-1" aria-label="Anterior">${ICON.l}</button><button class="gal-nav r" data-gal="1" aria-label="Siguiente">${ICON.r}</button><span class="gal-count" id="galCount">1 / ${g.sh}</span></div>
      <div class="thumbs">${shots.map(i=>`<button data-shot="${i}" class="${i?"":"on"}" aria-label="Captura ${i+1}"><img loading="lazy" src="${img(g.id,"s"+i)}" alt=""></button>`).join("")}
        ${g.vid?`<a class="vid" href="${STEAM(g.id)}" target="_blank" rel="noopener">${ICON.play}<span>Ver ${g.vid} vídeo${g.vid>1?"s":""}</span></a>`:""}</div>
      <p style="color:#d6d0e2;margin:18px 0 0;max-width:70ch">${esc(g.sd)}</p>
    </div>
    <aside class="buy" id="buy" aria-label="Comparar precios"></aside></div>

    <section class="gp-sec"><div class="tabs" role="tablist">
      <button class="on" data-tab="about">Acerca del juego</button>${cmpRows(g).length>1?`<button data-tab="cmp">Comparar ediciones y plataformas</button>`:""}${g.ns?"":`<button data-tab="req">Requisitos</button><button data-tab="lang">Idiomas</button>`}</div>
      <div id="tabBody"></div></section>
    ${sameCo.length?`<section class="shelf"><div class="shelf-h"><div><h2>Más de ${esc(g.pub[0]||g.dev[0])}</h2><p>Otros juegos de la misma compañía.</p></div></div><div class="row">${sameCo.sort((a,b)=>RK(b)-RK(a)).map(card).join("")}</div></section>`:""}
    ${shelf({title:"Juegos parecidos",items:similar,row:1})}
  </div></div>
  ${g.b?`<div class="mbuy"><div><div style="font-size:11px;color:var(--dim)">${g.b.free?"Precio":"Desde"}</div><span class="now num">${g.b.free?"Gratis":eur(g.b.p)}</span></div><a class="btn btn-gold" href="#" data-goto-buy>Comparar ${g.b.count>1?g.b.count+" tiendas":"precios"}</a></div>`:""}`;
  const gb=app.querySelector("[data-goto-buy]");if(gb)gb.onclick=e=>{e.preventDefault();$("#buy").scrollIntoView({behavior:"smooth",block:"start"})};
  renderBuy(); renderTab("about");
  app.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{app.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("on",x===b));renderTab(b.dataset.tab)});
  app.querySelectorAll("[data-shot]").forEach(b=>b.onclick=()=>setShot(+b.dataset.shot));
  app.querySelectorAll("[data-gal]").forEach(b=>b.onclick=e=>{e.stopPropagation();setShot(sel.shot+ +b.dataset.gal)});
  $("#galMain").onclick=()=>openLB(sel.shot);
}
function setShot(i){const n=G.sh;sel.shot=(i+n)%n;$("#galImg").src=img(G.id,"s"+sel.shot);$("#galCount").textContent=`${sel.shot+1} / ${n}`;app.querySelectorAll("[data-shot]").forEach(b=>b.classList.toggle("on",+b.dataset.shot===sel.shot))}
function cmpRows(g){
  const rows=[];
  PF_ORDER.forEach(pf=>{const eds=[...new Set(liveOffers(g).filter(o=>o.pf===pf).map(o=>o.ed))].sort((a,b)=>a==="Standard"?-1:b==="Standard"?1:a.localeCompare(b));
    eds.forEach(ed=>{const c=liveOffers(g).filter(o=>o.pf===pf&&o.ed===ed&&REGION_OK[o.rg]).sort((a,b)=>a.p-b.p);if(c.length)rows.push({pf,ed,o:c[0],n:new Set(c.map(o=>o.s)).size})})});
  return rows;
}
function renderTab(t){
  const g=G,b=$("#tabBody");
  if(t==="cmp"){const rows=cmpRows(g);const min=Math.min(...rows.map(r=>r.o.p));
    b.innerHTML=`<p style="color:var(--muted);margin:0 0 14px">Precio más bajo de cada edición y plataforma, solo en regiones que se activan en España.</p><div style="overflow-x:auto"><table class="cmp"><thead><tr><th>Plataforma</th><th>Edición</th><th>Mejor tienda</th><th>Tiendas</th><th style="text-align:right">Precio</th></tr></thead><tbody>${rows.map(r=>`<tr><td><span class="pfb pf-${r.pf}">${PLATS[r.pf].n}</span></td><td>${esc(r.ed)}</td><td>${store(r.o.s)}</td><td class="num">${r.n}</td><td class="r${r.o.p===min?" best":""}">${eur(r.o.p)}</td></tr>`).join("")}</tbody></table></div>`;return}
  if(t==="about") b.innerHTML=`<div class="about"><div class="prose">${esc(g.ab)}</div>
    <dl class="facts"><dt>Desarrollador</dt><dd>${g.dev.map(d=>`<a href="#buscar-${encodeURIComponent(d)}">${esc(d)}</a>`).join(", ")}</dd>
    <dt>Editor</dt><dd>${g.pub.map(d=>`<a href="#buscar-${encodeURIComponent(d)}">${esc(d)}</a>`).join(", ")}</dd>
    <dt>Lanzamiento</dt><dd>${g.relD?fmtDL(g.relD):"Por anunciar"}</dd>
    <dt>Plataformas</dt><dd>${g.pfs.map(k=>PLATS[k].n).join(" · ")||"PC"}</dd>
    ${g.age?`<dt>Edad</dt><dd>+${g.age}</dd>`:""}
    ${g.mc?`<dt>Metacritic</dt><dd><span class="score ${g.mc>=85?"":"mid"}">${g.mc}</span></dd>`:""}
    ${g.rec?`<dt>Reseñas Steam</dt><dd class="num">${g.rec.toLocaleString("es-ES")}</dd>`:""}
    ${g.ach?`<dt>Logros</dt><dd class="num">${g.ach}</dd>`:""}
    ${g.dlc?`<dt>DLC y extras</dt><dd class="num">${g.dlc}</dd>`:""}
    ${g.feats.length?`<dt>Modos</dt><dd>${g.feats.slice(0,5).map(esc).join(" · ")}</dd>`:""}</dl></div>`;
  if(t==="req") b.innerHTML=`<div class="reqs"><div><span class="eyebrow">Mínimos</span><pre>${esc(g.req.replace(/^Mínimo:\s*/i,"")||"Sin datos")}</pre></div><div><span class="eyebrow">Recomendados</span><pre>${esc(g.reqr.replace(/^Recomendado:\s*/i,"")||"Sin datos")}</pre></div></div>`;
  if(t==="lang") b.innerHTML=`<div class="tags">${g.langs.map(l=>`<span class="tag" style="font-size:13.5px;padding:6px 12px">${esc(l)}</span>`).join("")}</div>`;
}
function renderBuy(){
  const g=G, el=$("#buy");
  if(g.free){el.innerHTML=`<span class="eyebrow">Precio</span><div class="buy-best"><span class="now">Gratis</span>${store("steam",1)}</div>
    <p class="buy-foot" style="margin:0">Este juego es gratuito. Se descarga directamente desde Steam.</p>
    <a class="btn btn-gold go" href="${STEAM(g.id)}" target="_blank" rel="noopener">Ir a Steam ${ICON.ext}</a>${wishBtns(g)}`;bindBuy();return}
  if(!g.pfs.includes(sel.pf)) sel.pf=g.pfs[0]||"pc";
  const live=liveOffers(g).filter(o=>o.pf===sel.pf);
  const eds=[...new Set(live.map(o=>o.ed))].sort((a,b)=>a==="Standard"?-1:b==="Standard"?1:0);
  if(!eds.includes(sel.ed)) sel.ed=eds[0]||"Standard";
  const forEd=live.filter(o=>o.ed===sel.ed);
  const regs=REGIONS.filter(r=>forEd.some(o=>o.rg===r));
  if(!regs.includes(sel.rg)){const ok=forEd.filter(o=>REGION_OK[o.rg]).sort((x,y)=>x.p-y.p);sel.rg=ok.length?ok[0].rg:regs[0]}
  const list=forEd.filter(o=>o.rg===sel.rg).sort((a,b)=>a.p-b.p);
  if(sel.pick==null&&list.length) sel.pick=g.o.indexOf(list[0]);     // la más barata ya elegida: un clic y a la tienda
  const b=g.b;
  const minOf=f=>{const c=live.filter(f).map(o=>o.p);return c.length?Math.min(...c):null};
  el.innerHTML=`${g.nw?`<div class="reg-note hotnote">${ICON.clock}<span><b>Nueva oferta</b> en ${STORES[g.nw.s].n}: ${eur(g.nw.p)} · ${leftTxt(g.nw.end).toLowerCase()}</span></div>`:""}<div><span class="eyebrow">${b&&b.deal?"Mejor oferta ahora":"Precio base · sin ofertas activas"}</span>
    <div class="buy-best" style="margin-top:6px">${b?`<span class="now num">${eur(b.p)}</span>${b.off&&b.deal?`<span class="off">-${b.off}%</span>`:""}${store(b.o.s,1)}`:"Sin precio"}</div>
    ${b?`<div style="font-size:12px;color:var(--dim);margin-top:6px">Edición Standard · ${b.o.rg} · ${b.count>1?`comparando ${b.count} tiendas`:"precio oficial"}</div>`:""}</div>
    ${g.pfs.length>1?`<div><div class="lbl-row" style="margin-bottom:6px"><span>Plataforma</span></div><div class="seg">${g.pfs.map(k=>{const c=liveOffers(g).filter(o=>o.pf===k&&REGION_OK[o.rg]).map(o=>o.p);return `<button data-pf="${k}" class="${k===sel.pf?"on":""}">${PLATS[k].n}<small>${c.length?"desde "+eur(Math.min(...c)):"otras regiones"}</small></button>`}).join("")}</div></div>`:""}
    ${eds.length>1?`<div><div class="lbl-row" style="margin-bottom:6px"><span>Edición</span></div><div class="seg">${eds.map(e=>{const m=minOf(o=>o.ed===e&&REGION_OK[o.rg]);return `<button data-ed="${e}" class="${e===sel.ed?"on":""}">${e}<small>${m!=null?"desde "+eur(m):"—"}</small></button>`}).join("")}</div></div>`:""}
    <div><div class="lbl-row" style="margin-bottom:6px"><span>Región de la clave</span></div><div class="seg">${regs.map(r=>{const m=minOf(o=>o.ed===sel.ed&&o.rg===r);return `<button data-rg="${r}" class="${r===sel.rg?"on":""}">${r==="Resto del mundo"?"Otras":r}<small>${eur(m)}</small></button>`}).join("")}</div></div>
    ${REGION_OK[sel.rg]?`<div class="reg-note ok">${ICON.check}<span>${sel.pf==="pc"?"Las claves":"Los códigos"} ${sel.rg} se activan en España${sel.pf==="pc"?"":` en tu cuenta de ${PLATS[sel.pf].n}`}.</span></div>`:`<div class="reg-note bad">${ICON.warn}<span>Las claves de "Resto del mundo" <b>no se activan en España</b> ni en Europa. Cómpralas solo si vives fuera de Europa.</span></div>`}
    <div class="offers" role="radiogroup" aria-label="Elige tienda">${list.map((o,i)=>{const k=g.o.indexOf(o);const off=Math.round((1-o.p/o.was)*100);
      return `<label class="offer${sel.pick===k?" on":""}"><input type="radio" name="pick" value="${k}" ${sel.pick===k?"checked":""}><span class="radio"></span>
      <span class="offer-m">${store(o.s)}<span class="offer-sub"><span>${o.official?"Tienda oficial":PLATS[o.pf].key} · ${o.pv!=="PC"&&o.pv!==PLATS[o.pf].n?esc(o.pv)+" · ":""}${o.rg}</span>${o.end?`<span class="clock">${ICON.clock}${leftTxt(o.end)} · ${fmtD(o.end)}</span>`:o.official&&off>0?`<span class="clock">Oferta de Steam</span>`:`<span>Precio normal</span>`}</span></span>
      <span class="price">${i===0?`<span class="best-badge">Más barato</span>`:isNew(o)?`<span class="best-badge" style="color:var(--gold)">Nueva</span>`:""}<span class="now num">${eur(o.p)}</span>${off>0?`<span class="was num">${eur(o.was)}</span>`:""}</span></label>`}).join("")||`<div class="empty">No hay ofertas para esta edición y región.</div>`}</div>
    ${SOON_STORES.length?`<div class="soon-box"><span>Muy pronto también compararemos:</span><div>${SOON_STORES.map(k=>`<span class="st-soon">${store(k)}</span>`).join("")}</div></div>`:""}
    ${(()=>{const o=sel.pick!=null?g.o[sel.pick]:null;return o?`<a class="btn btn-gold go" href="${o.url||STEAM(g.id)}" target="_blank" rel="noopener sponsored">Ir a comprar en ${STORES[o.s].n} · ${eur(o.p)} ${ICON.ext}</a>${codeBox(o.s)}`:`<button class="btn btn-gold go" disabled>Elige una tienda para continuar</button>`})()}
    <p class="buy-foot" style="margin:0">Te llevamos a la tienda que elijas; la compra se hace allí. ${D.demo?'<b style="color:var(--gold)">Demo:</b> por ahora todos los enlaces abren la página del juego en Steam.':""}</p>
    ${wishBtns(g)}`;
  bindBuy();
}
/* código de descuento propio (config/codigo.json): solo sale en su tienda y hasta su fecha */
const COD=/*CODIGO*/null;
function codeBox(s){
  if(!COD||COD.tienda!==s||new Date()>new Date(COD.hasta+"T23:59:59"))return "";
  const d=new Date(COD.hasta+"T12:00:00").toLocaleDateString("es-ES",{day:"numeric",month:"long"});
  return `<button type="button" class="codebox" data-code="${esc(COD.codigo)}"><span>Código <b>${esc(COD.codigo)}</b> · ${esc(COD.texto)} en ${STORES[s].n}<small>Pégalo antes de pagar · hasta el ${d}</small></span><i>Copiar</i></button>`}
document.addEventListener("click",e=>{const b=e.target.closest("[data-code]");if(!b)return;
  navigator.clipboard&&navigator.clipboard.writeText(b.dataset.code).then(()=>{b.querySelector("i").textContent="¡Copiado!"}).catch(()=>{})});
function wishBtns(g){const on=S.wish.has(g.id);const al=S.alerts[g.id];return `<div class="buy-actions"><button class="btn btn-line${on?" on":""}" data-wish="${g.id}">${on?ICON.heart+"En tu lista":ICON.heartO+"Lista de deseos"}</button><button class="btn btn-line${al?" on":""}" data-act="alert">${ICON.bell}${al?"Aviso: "+al+" €":"Avisar si baja"}</button></div>`}
function bindBuy(){
  const el=$("#buy");
  el.querySelectorAll("[data-pf]").forEach(b=>b.onclick=()=>{sel.pf=b.dataset.pf;sel.ed="Standard";sel.rg=null;sel.pick=null;renderBuy()});
  el.querySelectorAll("[data-ed]").forEach(b=>b.onclick=()=>{sel.ed=b.dataset.ed;sel.rg=null;sel.pick=null;renderBuy()});
  el.querySelectorAll("[data-rg]").forEach(b=>b.onclick=()=>{sel.rg=b.dataset.rg;sel.pick=null;renderBuy()});
  el.querySelectorAll("[name=pick]").forEach(r=>r.onchange=()=>{sel.pick=+r.value;renderBuy();const go=$("#buy .go");go&&go.focus({preventScroll:true})});
}

/* lightbox */
function openLB(i){
  const n=G.sh;let k=i;const lb=document.createElement("div");lb.className="lb";lb.setAttribute("role","dialog");lb.setAttribute("aria-label","Capturas");
  const draw=()=>{lb.innerHTML=`<img src="${img(G.id,"s"+k)}" alt=""><button class="icon-btn x" aria-label="Cerrar">${ICON.x}</button><button class="gal-nav l" aria-label="Anterior">${ICON.l}</button><button class="gal-nav r" aria-label="Siguiente">${ICON.r}</button><div class="lb-c">${k+1} de ${n} · ${esc(G.n)}</div>`;
    lb.querySelector(".x").onclick=close;lb.querySelector(".l").onclick=e=>{e.stopPropagation();k=(k-1+n)%n;draw()};lb.querySelector(".r").onclick=e=>{e.stopPropagation();k=(k+1)%n;draw()}};
  const key=e=>{if(e.key==="Escape")close();if(e.key==="ArrowLeft"){k=(k-1+n)%n;draw()}if(e.key==="ArrowRight"){k=(k+1)%n;draw()}};
  function close(){lb.remove();document.removeEventListener("keydown",key)}
  lb.onclick=e=>{if(e.target===lb)close()};document.addEventListener("keydown",key);draw();document.body.append(lb);
}

/* modals: login / account / alert */
function modal(html,onBind){
  const bg=document.createElement("div");bg.className="modal-bg";bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}<button class="icon-btn x" aria-label="Cerrar">${ICON.x}</button></div>`;
  const close=()=>{bg.remove();document.removeEventListener("keydown",k)};const k=e=>{if(e.key==="Escape")close()};
  bg.onclick=e=>{if(e.target===bg)close()};bg.querySelector(".x").onclick=close;document.addEventListener("keydown",k);document.body.append(bg);onBind&&onBind(bg,close);
}
/* ---------- cuenta con Google (API en /api: worker/api.js) ---------- */
const AUTH={id:null,ready:null};
const API="https://api.ofertagg.com";
async function api(path,body){
  const r=await fetch(API+path,{method:body?"POST":"GET",headers:Object.assign({"content-type":"application/json"},S.token?{authorization:"Bearer "+S.token}:{}),body:body?JSON.stringify(body):undefined});
  const d=await r.json().catch(()=>({}));
  if(r.status===401&&S.token){S.token=null;S.user=null;LS.set("token",null);LS.set("user",null);renderUser()}
  if(!r.ok) throw new Error(d.error||"Error");
  return d;
}
function applyMe(d){
  S.user=d.user;LS.set("user",S.user);
  const local=[...S.wish];
  S.wish=new Set(d.favs.map(f=>isNaN(+f.game)?f.game:+f.game));S.alerts={};
  d.favs.forEach(f=>{if(f.target)S.alerts[f.game]=f.target});
  LS.set("alerts",S.alerts);
  // lo que guardó antes de entrar también va a su cuenta
  local.filter(id=>!S.wish.has(id)).forEach(id=>{S.wish.add(id);syncFav(id,true)});
  saveWish();renderUser();
}
function favInfo(id){const g=BYID[id];return g?{name:g.n,price:g.b&&!g.b.free?g.b.p:0,soon:!!g.soon}:{}}
function syncFav(id,on,target){if(!S.token)return;api("/fav",Object.assign({game:String(id),on,target:target||S.alerts[id]||null},favInfo(id))).catch(e=>toast(e.message))}
AUTH.ready=fetch(API+"/config").then(r=>r.ok?r.json():{}).then(d=>{AUTH.id=d.google||null}).catch(()=>{});
if(S.token)api("/me").then(applyMe).catch(()=>{});
function gsi(){return new Promise((ok,ko)=>{if(window.google&&google.accounts)return ok();const sc=document.createElement("script");sc.src="https://accounts.google.com/gsi/client";sc.async=true;sc.onload=ok;sc.onerror=ko;document.head.append(sc)})}
async function login(after){
  await AUTH.ready;
  if(!AUTH.id){soonLogin();return}
  modal(`<div class="logo"><img class="logo-img" src="img/logo_dark.png" alt=""><span class="logo-word">Oferta<em>GG</em></span></div>
    <h2>Entra con tu cuenta de Google</h2><p>Guarda tus juegos con el corazón y te escribimos cuando <b>bajen de precio</b> o cuando <b>salga</b> un juego que esperas.</p>
    <div id="gBtn" style="display:flex;justify-content:center;min-height:44px;margin:14px 0"></div>
    <p style="font-size:12px;color:var(--dim)">Solo usamos tu nombre y tu correo para estos avisos. Nunca vemos tu contraseña. Puedes darte de baja o borrar tu cuenta cuando quieras. <a href="#privacidad">Privacidad</a></p>`,
  async (m,close)=>{
    try{await gsi()}catch(e){toast("No se pudo cargar Google. Revisa tu conexión.");return}
    google.accounts.id.initialize({client_id:AUTH.id,ux_mode:"popup",callback:async r=>{
      try{const d=await api("/login",{credential:r.credential});S.token=d.token;LS.set("token",d.token);applyMe(d);close();toast("¡Hola "+d.user.name+"! Ya tienes tu cuenta");after&&after();route()}
      catch(e){toast(e.message)}}});
    google.accounts.id.renderButton(m.querySelector("#gBtn"),{theme:"filled_black",size:"large",shape:"pill",text:"continue_with",locale:"es"});
  });
}
function soonLogin(){
  modal(`<div class="logo"><img class="logo-img" src="img/logo_dark.png" alt=""><span class="logo-word">Oferta<em>GG</em></span></div>
    <h2>Avisos por correo: muy pronto</h2><p>Estamos preparando el acceso con tu cuenta de Google para avisarte cuando bajen de precio los juegos de tu lista.</p>
    <p>Mientras tanto, tu lista de deseos se guarda en este navegador. Pulsa el corazón de cualquier juego para guardarlo.</p>
    <a class="btn btn-line" href="#deseos" data-close>Ver mi lista de deseos (${S.wish.size})</a>`,(m,close)=>{m.querySelector("[data-close]").onclick=close});
}
function account(){
  modal(`<div style="display:flex;gap:12px;align-items:center"><span class="avatar">${esc(S.user.name[0])}</span><div><b>${esc(S.user.name)}</b><div style="color:var(--muted);font-size:13px">${esc(S.user.email)}</div></div></div>
    <h2 style="font-size:18px">Avisos por correo</h2>
    <label class="toggle"><span>Bajadas de precio y lanzamientos<small>De los juegos de tu lista (como mucho un correo al día)</small></span><span class="sw"><input type="checkbox" id="p-alerts" ${S.user.alerts!==false?"checked":""}><i></i></span></label>
    <a class="btn btn-line" href="#deseos" data-close>Ver mi lista de deseos (${S.wish.size})</a>
    <button class="btn btn-line" id="logout">Cerrar sesión</button>
    <button class="btn btn-line" id="delacc" style="color:var(--hot)">Borrar mi cuenta y mis datos</button>`,
  (m,close)=>{const t=m.querySelector("#p-alerts");t.onchange=()=>api("/prefs",{alerts:t.checked}).then(d=>{applyMe(d);toast(t.checked?"Avisos activados":"Avisos desactivados")}).catch(e=>toast(e.message));
    m.querySelector("[data-close]").onclick=close;
    const out=()=>{S.user=null;S.token=null;LS.set("user",null);LS.set("token",null);close();renderUser()};
    m.querySelector("#logout").onclick=()=>{api("/logout",{}).catch(()=>{});out();toast("Has cerrado sesión")};
    m.querySelector("#delacc").onclick=()=>{if(confirm("¿Borrar tu cuenta? Se borran tu correo y tu lista de nuestra base de datos. No se puede deshacer."))api("/borrar",{}).then(()=>{out();toast("Cuenta borrada")}).catch(e=>toast(e.message))}});
}
function alertModal(){
  if(!S.user){login(alertModal);return}
  const g=G,cur=g.b?g.b.p:0,sug=Math.max(1,Math.floor(cur*0.8));
  modal(`<h2>Avísame si baja de precio</h2><p>${esc(g.n)} · ahora desde <b class="num">${eur(cur)}</b></p>
    <label class="field"><input id="alertP" type="number" min="1" step="0.5" value="${S.alerts[g.id]||sug}" aria-label="Precio objetivo"><span>€</span></label>
    <p style="font-size:12.5px">Te escribiremos a ${esc(S.user.email)} cuando alguna tienda lo tenga por debajo de ese precio (clave válida en España).</p>
    <div style="display:flex;gap:8px"><button class="btn btn-gold" id="alertOk" style="flex:1">Crear aviso</button>${S.alerts[g.id]?`<button class="btn btn-line" id="alertDel">Quitar aviso</button>`:""}</div>`,
  (m,close)=>{m.querySelector("#alertOk").onclick=()=>{const v=parseFloat(m.querySelector("#alertP").value);if(!(v>0)){toast("Escribe un precio válido");return}S.alerts[g.id]=v;LS.set("alerts",S.alerts);S.wish.add(g.id);saveWish();syncFav(g.id,true,v);close();renderBuy();toast("Aviso creado: te escribiremos si baja de "+eur(v))};
    const d=m.querySelector("#alertDel");if(d)d.onclick=()=>{delete S.alerts[g.id];LS.set("alerts",S.alerts);syncFav(g.id,true,null);close();renderBuy();toast("Aviso eliminado")}});
}
function renderUser(){
  $("#userSlot").innerHTML=S.user?`<button class="avatar" data-act="account" aria-label="Mi cuenta">${S.user.name[0]}</button>`:`<button class="btn btn-gold" data-act="login"><span class="g-ico">G</span><span class="hdr-login-t">Entrar</span></button>`;
}
const LEGAL={
 "aviso-afiliados":["Aviso de afiliación",`<p>OfertaGG es un comparador de precios de videojuegos. <b>No vendemos juegos</b> ni gestionamos pagos ni claves: cuando pulsas "Ir a comprar", te llevamos a la tienda que has elegido y la compra se hace allí, bajo sus condiciones.</p>
<p>Algunos de los enlaces de esta web son <b>enlaces de afiliado</b>. Si compras a través de ellos, la tienda puede pagarnos una pequeña comisión. <b>Para ti el precio es exactamente el mismo.</b> Estas comisiones nos ayudan a mantener la web gratuita.</p>
<p>Las comisiones no influyen en el orden de los precios: siempre mostramos primero la oferta más barata, sea de la tienda que sea.</p>
<p>Los precios se actualizan de forma automática todos los días y pueden cambiar en la tienda en cualquier momento. El precio válido es siempre el que aparece en la tienda al hacer la compra.</p>`],
 "como-funciona":["Cómo funciona OfertaGG",`<p>OfertaGG es un <b>comparador de precios</b> de claves de videojuegos, tarjetas regalo, monedas de juegos y suscripciones. Cada día leemos el catálogo de las tiendas con las que trabajamos y te enseñamos quién lo tiene más barato.</p>
<h2>Nuestras reglas</h2>
<p><b>1. Solo claves y códigos.</b> Nada de cuentas compartidas, "gifts" ni recargas que te pidan la contraseña.</p>
<p><b>2. Que funcione en España.</b> El precio principal es siempre el de una clave Global o Europa. Las claves de otras regiones salen aparte y con aviso. En las tarjetas regalo te decimos el país de cada una.</p>
<p><b>3. Precios honestos.</b> Solo tachamos un precio si el descuento es real (oferta oficial de Steam u oferta de la tienda con fecha de fin). Nunca inventamos un "antes".</p>
<p><b>4. La más barata primero.</b> Ganemos o no comisión, el orden es siempre de más barata a más cara.</p>
<p><b>5. Mystery box con aviso.</b> Son claves aleatorias y lo decimos claro: no eliges el juego.</p>
<h2>¿Cómo ganamos dinero?</h2>
<p>Algunas tiendas nos pagan una pequeña comisión cuando compras desde nuestros enlaces. Para ti el precio es el mismo.</p>`],
 "privacidad":["Política de privacidad",`<p><b>Responsable:</b> OfertaGG. Contacto: <span class="sel">${CONTACT_EMAIL}</span>.</p>
<p><b>Si no entras con Google:</b> no recogemos tu nombre ni tu correo. Tu lista de deseos se guarda solo en tu navegador (almacenamiento local) y no nos llega.</p>
<p><b>Si entras con Google:</b> Google nos da tu <b>nombre, tu correo y un identificador de tu cuenta</b>. Nunca vemos tu contraseña. Guardamos esos datos junto con los juegos de tu lista y los precios de aviso que elijas, en una base de datos de Cloudflare (dentro de la UE/EE. UU. según su red), para <b>avisarte por correo</b> cuando un juego de tu lista baje de precio o salga a la venta. La base legal es tu consentimiento al entrar. Los correos se envían con Resend (proveedor de envío de correo), que solo recibe tu dirección y el contenido del aviso. No vendemos ni cedemos tus datos a nadie más ni los usamos para publicidad.</p>
<p><b>Cuánto tiempo.</b> Mientras tengas la cuenta. Puedes dejar de recibir correos con el enlace de cada correo o en "Mi cuenta", y <b>borrar tu cuenta y todos tus datos</b> al instante desde "Mi cuenta".</p>
<p><b>Datos técnicos.</b> Nuestro proveedor de alojamiento, Cloudflare, registra de forma automática datos técnicos de las visitas (como la dirección IP y el navegador) para servir la web y protegerla. Usamos Cloudflare Web Analytics para contar visitas de forma anónima, sin cookies. Las fuentes tipográficas se cargan desde Google Fonts, que también recibe la dirección IP de quien visita la web.</p>
<p><b>Enlaces a tiendas.</b> Cuando pulsas un enlace a una tienda, sales de OfertaGG. A partir de ahí se aplica la política de privacidad de esa tienda.</p>
<p><b>Tus derechos.</b> Puedes pedirnos acceso, rectificación o supresión de tus datos escribiendo a <span class="sel">${CONTACT_EMAIL}</span>. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>
`],
 "cookies":["Política de cookies",`<p>OfertaGG <b>no usa cookies de publicidad ni de seguimiento</b>.</p>
<p>Solo usamos el almacenamiento local de tu navegador para recordar tu lista de deseos, tus preferencias y, si entras con Google, tu sesión. Al pulsar "Entrar con Google" se carga el botón de Google, que puede usar sus propias cookies para el inicio de sesión. Es información que se queda en tu dispositivo y puedes borrarla cuando quieras desde los ajustes de tu navegador.</p>
<p>Las tiendas a las que enlazamos pueden usar sus propias cookies cuando entras en su web, incluidas las que identifican que llegas desde un enlace de afiliado. Consulta la política de cookies de cada tienda.</p>`],
 "contacto":["Contacto",`<p>¿Has visto un precio mal, quieres proponer un juego o eres una tienda y quieres colaborar con nosotros?</p>
<p>Escríbenos a: <span class="sel big">${CONTACT_EMAIL}</span></p>
<p>Respondemos normalmente en uno o dos días.</p>`]
};
function viewLegal(k){
  const [t,body]=LEGAL[k];
  app.innerHTML=`<div class="wrap"><nav class="crumbs"><a href="#">Inicio</a><span>/</span><span>${t}</span></nav>
    <article class="legal-page"><h1>${t}</h1>${body}<p class="legal-upd">Última actualización: ${fmtDL(today)}</p></article></div>`;
}
function viewWish(){
  const list=[...S.wish].map(id=>BYID[id]).filter(Boolean);
  app.innerHTML=`<div class="wrap"><nav class="crumbs"><a href="#">Inicio</a><span>/</span><span>Lista de deseos</span></nav>
    <div class="cat-head" style="margin-top:16px"><h1>Mi lista de deseos</h1>${!S.user?`<button class="btn btn-line" data-act="login">${ICON.bell}Entrar para recibir avisos</button>`:""}</div>
    ${list.length?`<div class="grid">${list.map(card).join("")}</div>`:`<div class="empty"><b>Tu lista está vacía.</b><br>Pulsa el corazón de cualquier juego para guardarlo y te avisaremos cuando baje de precio.</div>`}</div>`;
}

/* ---------- search with suggestions ---------- */
const sIn=$("#q"), sBox=$("#sugg"); let sIdx=-1, sItems=[];
function hl(name,q){if(!q)return esc(name);const n=norm(name);const i=n.indexOf(q);if(i<0)return esc(name);return esc(name.slice(0,i))+"<mark>"+esc(name.slice(i,i+q.length))+"</mark>"+esc(name.slice(i+q.length))}
function score(g,q){const n=norm(g.n);if(n.startsWith(q))return 3;if(n.split(" ").some(w=>w.startsWith(q)))return 2;if(n.includes(q))return 1;if(norm(g.dev.concat(g.pub).join(" ")).includes(q))return .5;return 0}
const ABBR={gta:"grand theft auto",rdr:"red dead redemption",cod:"call of duty",re:"resident evil",ff:"final fantasy",cs:"counter strike",mk:"mortal kombat",ac:"assassin s creed",fh:"forza horizon",tlou:"the last of us",botw:"zelda",gow:"god of war",pes:"efootball",fifa:"ea sports fc"};
const expand=q=>q.split(" ").map(w=>ABBR[w]||w).join(" ");
function suggest(){
  const raw=sIn.value.trim(), q=expand(norm(raw));
  if(!q){
    const trend=[...GAMES].filter(g=>!g.soon).sort((a,b)=>RK(b)-RK(a)).slice(0,5);
    sItems=trend;
    sBox.innerHTML=`<div class="sugg-h"><span class="eyebrow">Tendencias</span></div>${trend.map((g,i)=>sRow(g,"",i)).join("")}
      <div class="sugg-h"><span class="eyebrow">Secciones</span></div><div class="sugg-chips">${PCATS.map(([k,t])=>`<a class="chip" href="#${k}">${t}</a>`).join("")}</div>
      <div class="sugg-h"><span class="eyebrow">Géneros</span></div><div class="sugg-chips">${GENRE_ORDER.slice(0,9).map(gn=>`<a class="chip" href="#juegos-${slug(gn)}">${gn}</a>`).join("")}</div>`;
  } else {
    const gens=GENRE_ORDER.filter(gn=>norm(gn).startsWith(q));
    const pq=q.replace(/\bpavos?\b/,"v bucks").replace(/\bpsn\b/,"playstation").replace(/\bplay\b/,"playstation");
    const wantMy=/myst|sorpresa|aleator|random|box/.test(q);
    const pr=PRODS.filter(p=>p.cat!=="mystery"||wantMy).map(p=>{const t=norm(p.n+" "+BR(p.brand).n+" "+(PD.cats[p.cat]||""));return {p,s:pq.split(" ").every(w=>t.includes(w))?(t.startsWith(pq)?2:1):0}}).filter(x=>x.s).sort((a,b)=>b.s-a.s||a.p.p-b.p.p).slice(0,4).map(x=>x.p);
    const cats=PCATS.filter(([k,t])=>norm(t).includes(q)||(k==="monedas"&&/pavo|bucks|robux|points|moneda/.test(q))||(k==="tarjetas"&&/tarjeta|gift|saldo|psn|eshop/.test(q))||(k==="suscripciones"&&/pass|plus|online|suscrip/.test(q))||(k==="mystery"&&/myst|sorpresa|aleator/.test(q)));
    sItems=GAMES.map(g=>({g,s:score(g,q)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||RK(b.g)-RK(a.g)).slice(0,6).map(x=>x.g);
    sBox.innerHTML=(gens.length||cats.length?`<div class="sugg-chips" style="padding-top:12px">${cats.map(([k,t])=>`<a class="chip" href="#${k}">${t}</a>`).join("")}${gens.map(gn=>`<a class="chip" href="#juegos-${slug(gn)}">Género: ${gn}</a>`).join("")}</div>`:"")+
      (sItems.length?`<div class="sugg-h"><span class="eyebrow">Juegos</span><span class="eyebrow">Mejor precio</span></div>${sItems.map((g,i)=>sRow(g,q,i)).join("")}`:pr.length?"":`<div class="sugg-empty">No encontramos "${esc(raw)}". Revisa cómo está escrito o prueba con otra palabra.</div>`)+
      (pr.length?`<div class="sugg-h"><span class="eyebrow">Tarjetas y códigos</span><span class="eyebrow">Mejor precio</span></div>${pr.map(p=>`<div class="sugg-item" role="option" data-sp="${p.id}"><div class="mini-card" style="background:none">${gcard(p)}</div><div style="min-width:0"><div class="sugg-name">${esc(p.n)}</div><div class="sugg-meta">${esc(PD.cats[p.cat]||"")}</div></div><div class="sugg-price num">${eur(p.p)}<div>${store(p.o[0].s)}</div></div></div>`).join("")}`:"")+
      `<button class="sugg-all" data-all>Ver todos los resultados de "${esc(raw)}" →</button>`;
  }
  sIdx=-1; sBox.hidden=false;
  sBox.querySelectorAll("[data-sg]").forEach(r=>r.onmousedown=e=>{e.preventDefault();go("#juego-"+r.dataset.sg)});
  sBox.querySelectorAll("[data-sp]").forEach(r=>r.onmousedown=e=>{e.preventDefault();go("#producto-"+r.dataset.sp)});
  sBox.querySelectorAll("a.chip").forEach(a=>a.onmousedown=e=>{e.preventDefault();go(a.getAttribute("href"))});
  const all=sBox.querySelector("[data-all]");if(all)all.onmousedown=e=>{e.preventDefault();go("#buscar-"+encodeURIComponent(raw))};
}
function sRow(g,q,i){const b=g.b;return `<div class="sugg-item" role="option" data-sg="${g.id}" data-i="${i}"><img src="${img(g.id,"h")}" alt=""><div style="min-width:0"><div class="sugg-name">${hl(g.n,q)}</div><div class="sugg-meta">${g.soon?"Reserva · ":""}${esc(g.g.slice(0,3).join(" · "))}</div></div>
  <div class="sugg-price num">${b?b.free?"Gratis":eur(b.p):""}${b&&!b.free?`<div>${store(b.o.s)}</div>`:""}</div></div>`}
function go(h){sBox.hidden=true;sIn.blur();if(location.hash===h)route();else location.hash=h}
sIn.addEventListener("focus",suggest);sIn.addEventListener("input",suggest);
sIn.addEventListener("blur",()=>setTimeout(()=>sBox.hidden=true,120));
sIn.addEventListener("keydown",e=>{
  const rows=[...sBox.querySelectorAll(".sugg-item")];
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();sIdx=(sIdx+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length;rows.forEach((r,i)=>r.classList.toggle("on",i===sIdx));rows[sIdx]&&rows[sIdx].scrollIntoView({block:"nearest"})}
  if(e.key==="Enter"){e.preventDefault();if(sIdx>=0&&rows[sIdx])go(rows[sIdx].dataset.sp?"#producto-"+rows[sIdx].dataset.sp:"#juego-"+rows[sIdx].dataset.sg);else if(sIn.value.trim())go("#buscar-"+encodeURIComponent(sIn.value.trim()))}
  if(e.key==="Escape"){sBox.hidden=true;sIn.blur()}});
document.addEventListener("keydown",e=>{if(e.key==="/"&&!/input|textarea|select/i.test(document.activeElement.tagName)){e.preventDefault();sIn.focus()}});

/* mega menu */
const mega=$("#mega");
$("#megaBtn").onclick=e=>{e.stopPropagation();mega.hidden=!mega.hidden;$("#megaBtn").setAttribute("aria-expanded",!mega.hidden)};
$("#megaGrid").innerHTML=GENRE_ORDER.map(gtile).join("");
document.addEventListener("click",e=>{if(!mega.hidden&&!mega.contains(e.target))mega.hidden=true});

/* global delegation */
document.addEventListener("click",e=>{
  const w=e.target.closest("[data-wish]");
  if(w){e.preventDefault();e.stopPropagation();const id=isNaN(+w.dataset.wish)?w.dataset.wish:+w.dataset.wish;
    if(S.wish.has(id)){S.wish.delete(id);toast("Quitado de tu lista");syncFav(id,false)}else{S.wish.add(id);syncFav(id,true);toast(S.user?"Añadido · te avisaremos si baja o sale":"Añadido a tu lista · entra con Google para recibir avisos")}
    saveWish();
    document.querySelectorAll(`.heart[data-wish="${id}"]`).forEach(h=>{const on=S.wish.has(id);h.classList.toggle("on",on);h.innerHTML=on?ICON.heart:ICON.heartO});
    if(G&&G.id===id&&$("#buy"))renderBuy();
    if(w.classList.contains("btn")&&!w.closest("#buy"))w.textContent=S.wish.has(id)?"En tu lista":"Añadir a mi lista";
    if(location.hash==="#deseos")viewWish();
    return}
  const a=e.target.closest("[data-act]");
  if(a){const k=a.dataset.act;if(k==="login")login();if(k==="account")account();if(k==="alert")alertModal()}
});

/* ---------- router ---------- */
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  clearInterval(heroT); mega.hidden=true;
  document.querySelectorAll(".nav [data-nav]").forEach(a=>a.classList.toggle("on",h.startsWith(a.dataset.nav)&&a.dataset.nav!==""||(!h&&a.dataset.nav==="")));
  document.querySelectorAll(".tabbar [data-tab-nav]").forEach(a=>{const k=a.dataset.tabNav;a.classList.toggle("on",k?(h===k||(k==="juegos"&&(h.startsWith("juego")||PF_BY_SLUG[h]))||(k==="tarjetas"&&/^(tarjetas|monedas|suscripciones|mystery|marca-|producto-)/.test(h))):!h)});
  if(h.startsWith("producto-")) viewProduct(h.slice(9));
  else if(h.startsWith("marca-")) {const b=h.slice(6);const p=PRODS.find(x=>x.brand===b);viewProducts(p?p.cat:"tarjetas",b)}
  else if(["tarjetas","monedas","suscripciones","mystery"].includes(h)) viewProducts(h);
  else if(h.startsWith("juego-")) viewGame(+h.slice(6));
  else if(h.startsWith("juegos-")) viewCatalog("all",h.slice(7));
  else if(h==="juegos") viewCatalog("all");
  else if(h==="ofertas"||h==="novedades"||h==="proximamente"||h==="gratis") viewCatalog(h);
  else if(PF_BY_SLUG[h]) viewCatalog("all",null,null,PF_BY_SLUG[h]);
  else if(h.startsWith("buscar-")) {sIn.value=h.slice(7);viewCatalog("search",null,h.slice(7))}
  else if(h==="deseos") viewWish();
  else if(LEGAL[h]) viewLegal(h);
  else viewHome();
  window.scrollTo(0,0);
  const mb=document.querySelector(".mbuy");document.body.classList.toggle("has-mbuy",!!mb);
}
window.addEventListener("hashchange",route);

if(!D.demo)$("#demoBar").hidden=true;
renderUser(); updWish(); route();
/* resto del catálogo de Kinguin y Loaded (site/tienda2.json): se carga cuando la web ya se ve */
setTimeout(()=>getJ("tienda2.json").then(T=>{
  T.games.forEach(g=>{CV[g.id]=g.cv;g.o.forEach(o=>{o.was=o.p;o.exp=null;o.since=null});const x=Object.assign({ab:g.sd||"",feats:[],langs:[],req:"",reqr:"",vid:0,hero:false,mc:null,ach:0,dlc:0,base:0,g:[],sd:"",dev:[],pub:[],ns:true,sh:1,rec:0,free:false,soon:false,rel:null,age:0},g);x.o.forEach(o=>{o.pf=o.pf||"pc";o.pv=o.pv||"PC";o.end=null;o.sinceD=null});x.relD=null;x.b=best(x);x.pfs=PF_ORDER.filter(k=>liveOffers(x).some(o=>o.pf===k));x.nw=null;x.hot=false;x.af=true;GAMES.push(x);BYID[x.id]=x});
  const h=location.hash;if(/^#(buscar-|pc|playstation|xbox|switch|juegos|ofertas)/.test(h)||/^#juego-/.test(h)&&!G)route();
}).catch(()=>{}),1500);
})();
