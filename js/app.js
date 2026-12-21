"use strict";
/* Les données sont dans data/voeux.json (chargées en fetch : servir le dossier via un serveur HTTP, voir README). */
fetch("data/voeux.json")
  .then(function(r){ if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
  .then(main)
  .catch(function(e){
    document.getElementById("list").textContent = "Impossible de charger data/voeux.json (" + e.message + "). Servez le dossier avec un serveur HTTP : voir le README.";
  });

function main(D){
var BY = {}; D.forEach(function(d){ BY[d.id] = d; });

function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function norm(s){ return String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase(); }
function fmtN(n){ return n.toLocaleString("fr-FR"); }
function linkify(s){
  return esc(s).replace(/((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:)\]"'])/g, function(u){
    var href = u.indexOf("http") === 0 ? u : "https://" + u;
    return '<a href="' + href + '" target="_blank" rel="noopener">' + u + '</a>';
  });
}

var TS_SHORT = {
  "Reconnaissance académique - semestre":"Semestre d'échange",
  "Reconnaissance académique - 3ème année complète":"3e année complète",
  "Unité d'expertise en contrat de professionnalisation":"Unité d'expertise · contrat pro"
};
var AFF_LABEL = {"1A":"Vœux 1A 2025-26","2A":"Vœux 2A 2025-26","2B":"Vœux 2B 2025-26","2C":"2C 2026-27"};
function yearLabel(y){ return y ? "20" + y.slice(0,2) + "-" + y.slice(2) : ""; }

D.forEach(function(d){
  var parts = [d.full, d.p, d.v, d.e, d.ts, d.tp, d.th.join(" "), d.lg.join(" ")];
  for (var k in d.f) parts.push(d.f[k]);
  d.hay = norm(parts.join(" \n "));
  d.isDD = /double/i.test(d.ts);
  d.t = d.t.replace(/\s*_\s*/g, " · ").replace(/\s{2,}/g, " ").trim();
});

var FACETS = [
  {k:"aff", label:"Affectation", get:function(d){return d.aff;}, fmt:function(v){return AFF_LABEL[v]||v;}, order:["1A","2A","2B","2C"]},
  {k:"p", label:"Pays", get:function(d){return [d.p];}, show:8},
  {k:"ts", label:"Type de parcours suivi", get:function(d){return [d.ts];}},
  {k:"th", label:"Thème", get:function(d){return d.th;}, show:8},
  {k:"lg", label:"Langue d'enseignement", get:function(d){return d.lg;}},
  {k:"s", label:"Nombre de semestres", get:function(d){return d.s ? [String(d.s)] : [];}, fmt:function(v){return v + " semestre" + (v > 1 ? "s" : "");}, order:["1","2","3","4"]},
  {k:"tp", label:"Type de parcours", get:function(d){return [d.tp];}},
  {k:"y", label:"Année de départ", get:function(d){return [d.y];}, fmt:yearLabel, order:["2627","2728"]}
];

var FAV_KEY = "amway-voeux-selection-v1";
function loadFav(){ try { var a = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); return new Set(Array.isArray(a) ? a : []); } catch(e){ return new Set(); } }
function saveFav(){ try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(fav))); } catch(e){} }
var fav = loadFav();

var state = {q:"", dest:"all", onlyFav:false, sort:"pays", cur:null, sel:{}, expanded:{}};
FACETS.forEach(function(f){ state.sel[f.k] = new Set(); });
var current = [];

function matches(d, except){
  if (state.onlyFav && !fav.has(d.id)) return false;
  if (state.dest === "fr" && d.p !== "France") return false;
  if (state.dest === "ext" && d.p === "France") return false;
  if (state.q){
    var toks = norm(state.q).split(/\s+/).filter(Boolean);
    for (var i = 0; i < toks.length; i++) if (d.hay.indexOf(toks[i]) < 0) return false;
  }
  for (var j = 0; j < FACETS.length; j++){
    var f = FACETS[j]; if (f.k === except) continue;
    var s = state.sel[f.k]; if (!s.size) continue;
    var vals = f.get(d), ok = false;
    for (var m = 0; m < vals.length; m++) if (s.has(vals[m])) { ok = true; break; }
    if (!ok) return false;
  }
  return true;
}

var ALLVALS = {};
FACETS.forEach(function(f){
  var c = {}; D.forEach(function(d){ f.get(d).forEach(function(v){ c[v] = (c[v]||0) + 1; }); });
  var keys = Object.keys(c);
  if (f.order) keys.sort(function(a,b){ return f.order.indexOf(a) - f.order.indexOf(b); });
  else keys.sort(function(a,b){ return c[b] - c[a] || a.localeCompare(b, "fr"); });
  ALLVALS[f.k] = keys;
});

function renderFacets(){
  var h = "";
  FACETS.forEach(function(f){
    var pool = D.filter(function(d){ return matches(d, f.k); });
    var cnt = {}; pool.forEach(function(d){ f.get(d).forEach(function(v){ cnt[v] = (cnt[v]||0) + 1; }); });
    var keys = ALLVALS[f.k];
    var lim = f.show && !state.expanded[f.k] ? f.show : keys.length;
    var shown = keys.filter(function(v, i){ return i < lim || state.sel[f.k].has(v); });
    h += '<div class="facet"><h3>' + esc(f.label) + '</h3>';
    if (f.k === "p"){
      h += '<div class="seg" role="group" aria-label="Destination">' +
        [["all","Toutes"],["fr","France"],["ext","Étranger"]].map(function(o){
          return '<button type="button" data-dest="' + o[0] + '" aria-pressed="' + (state.dest === o[0]) + '">' + o[1] + '</button>';
        }).join("") + '</div>';
    }
    shown.forEach(function(v){
      var n = cnt[v] || 0, on = state.sel[f.k].has(v), id = "f-" + f.k + "-" + keys.indexOf(v);
      h += '<label class="opt' + (n ? "" : " zero") + '" for="' + id + '"><input type="checkbox" id="' + id + '" data-f="' + f.k + '" data-v="' + esc(v) + '"' + (on ? " checked" : "") + '>' +
           '<span class="lab">' + esc(f.fmt ? f.fmt(v) : v) + '</span><span class="cnt">' + n + '</span></label>';
    });
    if (f.show && keys.length > f.show){
      h += '<button type="button" class="linkbtn more" data-more="' + f.k + '">' + (state.expanded[f.k] ? "Afficher moins" : "Afficher les " + keys.length) + '</button>';
    }
    h += '</div>';
  });
  document.getElementById("facets").innerHTML = h;
}

function activeChips(){
  var c = [];
  if (state.q) c.push({t:"« " + state.q + " »", act:"q"});
  if (state.onlyFav) c.push({t:"Ma sélection", act:"fav"});
  if (state.dest !== "all") c.push({t:state.dest === "fr" ? "France" : "Étranger", act:"dest"});
  FACETS.forEach(function(f){ state.sel[f.k].forEach(function(v){ c.push({t:(f.fmt ? f.fmt(v) : v), act:"f", f:f.k, v:v}); }); });
  return c;
}

function sortList(a){
  var s = state.sort;
  a.sort(function(x, y){
    if (s === "pays") return x.p.localeCompare(y.p, "fr") || x.t.localeCompare(y.t, "fr");
    if (s === "places") return (y.pl||0) - (x.pl||0) || x.t.localeCompare(y.t, "fr");
    if (s === "nom") return x.t.localeCompare(y.t, "fr");
    return x.id - y.id;
  });
  return a;
}

var STAR = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

function itemHTML(d){
  var meta = '<span class="tag' + (d.isDD ? " dd" : "") + '">' + esc(TS_SHORT[d.ts] || d.ts) + '</span>';
  if (d.s) meta += '<span>' + d.s + ' sem.</span>';
  if (d.pl != null) meta += '<span class="num">' + d.pl + ' place' + (d.pl > 1 ? "s" : "") + '</span>';
  if (d.lg.length) meta += '<span>' + esc(d.lg.join(" / ")) + '</span>';
  d.aff.forEach(function(a){ meta += '<span class="aff" title="' + esc(AFF_LABEL[a]||a) + '">' + esc(a) + '</span>'; });
  var on = fav.has(d.id);
  return '<li class="item' + (state.cur === d.id ? " cur" : "") + '" data-li="' + d.id + '">' +
    '<button type="button" class="row" data-id="' + d.id + '">' +
      '<span class="r-title">' + esc(d.t) + '</span>' +
      '<span class="r-sub">' + esc([d.e, d.v + (state.sort === "pays" ? "" : ", " + d.p)].filter(Boolean).join(" · ")) + '</span>' +
      '<span class="r-meta">' + meta + '</span>' +
    '</button>' +
    '<button type="button" class="star" data-star="' + d.id + '" aria-pressed="' + on + '" aria-label="' + (on ? "Retirer de ma sélection" : "Ajouter à ma sélection") + '" title="' + (on ? "Retirer de ma sélection" : "Ajouter à ma sélection") + '">' + STAR + '</button></li>';
}

function renderList(){
  current = sortList(D.filter(function(d){ return matches(d); }));
  var places = 0, pays = new Set();
  current.forEach(function(d){ places += d.pl || 0; pays.add(d.p); });
  document.getElementById("stats").innerHTML =
    '<span><b>' + current.length + '</b>vœu' + (current.length > 1 ? "x" : "") + '</span>' +
    '<span><b>' + fmtN(places) + '</b>places</span>' +
    '<span><b>' + pays.size + '</b>pays</span>';
  var ch = activeChips();
  document.getElementById("chips").innerHTML = ch.map(function(c, i){
    return '<button type="button" class="chip" data-chip="' + i + '" aria-label="Retirer le filtre ' + esc(c.t) + '">' + esc(c.t) +
      '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2"/></svg></button>';
  }).join("");
  document.getElementById("chips").hidden = !ch.length;
  var nA = ch.length;
  document.getElementById("nActive").textContent = nA ? "(" + nA + ")" : "";
  document.getElementById("reset").disabled = !nA;

  var h = "";
  if (!current.length){
    h = '<div class="empty"><p>Aucun vœu ne correspond à ces critères.</p><button class="btn" type="button" data-reset>Effacer les filtres</button></div>';
  } else if (state.sort === "pays"){
    var g = null, buf = [];
    var flush = function(){ if (g !== null){ h += '<div class="group"><span>' + esc(g) + '</span><span>' + buf.length + '</span></div><ul class="items">' + buf.map(itemHTML).join("") + '</ul>'; } };
    current.forEach(function(d){ if (d.p !== g){ flush(); g = d.p; buf = []; } buf.push(d); });
    flush();
  } else {
    h = '<ul class="items" style="padding-top:8px">' + current.map(itemHTML).join("") + '</ul>';
  }
  document.getElementById("list").innerHTML = h;
  document.getElementById("favCount").textContent = fav.size;
  var fb = document.getElementById("favFilter");
  fb.setAttribute("aria-pressed", state.onlyFav); fb.classList.toggle("on", state.onlyFav);
  document.getElementById("copyFav").hidden = !fav.size;
}

function render(){ renderFacets(); renderList(); }

/* Fiche détaillée */
var LONG = ["Description Parcours/Description Programme","Procédure de sélection","Particularités","Diplôme(s) obtenu(s)","Tests de langue nécessaire","Frais de scolarité chez partenaire","Autres possibilités de financement"];
var SEC_TITLE = {
  "Description Parcours/Description Programme":"Description du programme",
  "Procédure de sélection":"Procédure de sélection",
  "Particularités":"Particularités",
  "Diplôme(s) obtenu(s)":"Diplôme(s) obtenu(s)",
  "Tests de langue nécessaire":"Tests de langue",
  "Frais de scolarité chez partenaire":"Frais de scolarité chez le partenaire",
  "Autres possibilités de financement":"Autres possibilités de financement"
};
var LINKS = [["Site web établissement partenaire","Site de l'établissement partenaire"],["Site web du parcours","Site du parcours"],["Lien présentations","Présentations Arts et Métiers"]];
var USED = ["Parcours","Campus 2A","Début du séjour d'études","Responsable parcours","Responsable(s) Admin"].concat(LONG, LINKS.map(function(l){return l[0];}));

function fmtDate(s){
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)){ var p = s.split("-"); return new Date(+p[0], +p[1]-1, +p[2]).toLocaleDateString("fr-FR", {day:"numeric", month:"long", year:"numeric"}); }
  return s;
}
function people(s){
  var out = [], re = /([^\/,;()\n]+?)\s*\(([^()\s]+@[^()\s]+)\)/g, m;
  while ((m = re.exec(s))) out.push({n:m[1].trim(), e:m[2]});
  return out.length ? out : null;
}

function renderDetail(){
  var el = document.getElementById("detail");
  var d = BY[state.cur];
  if (!d){
    el.innerHTML = '<div class="d-inner"><p class="hint">Choisissez un vœu dans la liste pour afficher sa fiche complète.</p></div>';
    return;
  }
  var f = d.f, idx = current.indexOf(d), on = fav.has(d.id);
  var h = '<div class="d-inner">';
  h += '<div class="d-bar">' +
       '<button class="btn close-detail" type="button" data-close>← Liste</button>' +
       '<button class="btn' + (on ? " on" : "") + '" type="button" data-star="' + d.id + '" aria-pressed="' + on + '">' + STAR + (on ? "Dans ma sélection" : "Ajouter à ma sélection") + '</button>' +
       '<button class="btn" type="button" data-copy="' + d.id + '">Copier la fiche</button>' +
       '<span class="sp"></span>' +
       '<button class="btn" type="button" data-step="-1"' + (idx > 0 ? "" : " disabled") + ' aria-label="Vœu précédent">←</button>' +
       '<span class="hint num">' + (idx >= 0 ? (idx + 1) + " / " + current.length : "hors filtre") + '</span>' +
       '<button class="btn" type="button" data-step="1"' + (idx >= 0 && idx < current.length - 1 ? "" : " disabled") + ' aria-label="Vœu suivant">→</button>' +
       '</div>';
  h += '<p class="eyebrow">Vœu n° ' + d.id + ' sur le site · départ ' + esc(yearLabel(d.y)) + '</p>';
  h += '<h2 class="d-title">' + esc(d.t) + '</h2>';
  h += '<p class="d-where"><b>' + esc(d.e) + '</b>' + (d.v ? " · " + esc(d.v) : "") + " · " + esc(d.p) + '</p>';

  var facts = [];
  facts.push(["Places", d.pl != null ? String(d.pl) : "—", true]);
  facts.push(["Semestres", d.s ? String(d.s) : "—", true]);
  if (d.cl) facts.push(["Classement à dépasser", d.cl, true]);
  facts.push(["Type de parcours suivi", d.ts]);
  facts.push(["Type de parcours", d.tp]);
  facts.push(["Affectation", d.aff.map(function(a){ return AFF_LABEL[a]||a; }).join(", ")]);
  facts.push(["Langue d'enseignement", d.lg.join(" / ") || "—"]);
  if (f["Début du séjour d'études"]) facts.push(["Début du séjour", fmtDate(f["Début du séjour d'études"])]);
  if (f["Campus 2A"]) facts.push(["Campus 2A", f["Campus 2A"]]);
  if (f["Frais de scolarité chez partenaire"] && f["Frais de scolarité chez partenaire"].length <= 60) facts.push(["Frais chez le partenaire", f["Frais de scolarité chez partenaire"]]);
  h += '<dl class="facts">' + facts.map(function(x){ return '<div class="fact"><dt>' + esc(x[0]) + '</dt><dd' + (x[2] ? ' class="big"' : '') + '>' + esc(x[1]) + '</dd></div>'; }).join("") + '</dl>';
  if (d.th.length) h += '<div class="themes">' + d.th.map(function(t){ return '<span class="tag">' + esc(t) + '</span>'; }).join("") + '</div>';

  if (f["Parcours"]){
    h += '<h3 class="sec" style="border:0;padding:0;margin:0 0 8px;font:600 15px/1.2 var(--f-display)">Déroulé du parcours</h3><ol class="steps">' +
      f["Parcours"].split("=>").map(function(s){ s = s.trim(); var ext = !/Arts et Métiers|ENSAM/i.test(s); return '<li' + (ext ? ' class="ext"' : '') + '><span>' + esc(s) + '</span></li>'; }).join("") + '</ol>';
  }

  LONG.forEach(function(k){
    var v = f[k]; if (!v) return;
    if (k === "Frais de scolarité chez partenaire" && v.length <= 60) return;
    h += '<section class="sec"><h3>' + esc(SEC_TITLE[k]) + '</h3><p>' + linkify(v) + '</p></section>';
  });

  var ppl = [["Responsable parcours","Responsable du parcours"],["Responsable(s) Admin","Responsable(s) administratif(s)"]];
  var ch = "";
  ppl.forEach(function(p){
    var v = f[p[0]]; if (!v) return;
    var list = people(v);
    if (list) list.forEach(function(x){ ch += '<div class="contact"><small>' + esc(p[1]) + '</small><span>' + esc(x.n) + ' · <a href="mailto:' + esc(x.e) + '">' + esc(x.e) + '</a></span></div>'; });
    else ch += '<div class="contact"><small>' + esc(p[1]) + '</small><span>' + linkify(v) + '</span></div>';
  });
  if (ch) h += '<section class="sec"><h3>Contacts</h3><div class="contacts">' + ch + '</div></section>';

  var lk = "";
  LINKS.forEach(function(l){ var v = f[l[0]]; if (v) lk += '<div><small>' + esc(l[1]) + '</small>' + linkify(v) + '</div>'; });
  if (lk) h += '<section class="sec"><h3>Liens</h3><div class="links">' + lk + '</div></section>';

  Object.keys(f).forEach(function(k){
    if (USED.indexOf(k) >= 0) return;
    h += '<section class="sec"><h3>' + esc(k) + '</h3><p>' + linkify(f[k]) + '</p></section>';
  });
  h += '<p class="hint" style="margin-top:18px">Intitulé exact sur le site : ' + esc(d.full) + '</p>';
  h += '</div>';
  el.innerHTML = h;
  el.scrollTop = 0;
}

/* Texte copiable */
function ficheText(d){
  var L = [d.full, d.e + (d.v ? " · " + d.v : "") + " · " + d.p, ""];
  L.push("Places : " + (d.pl != null ? d.pl : "—") + " | Semestres : " + (d.s || "—") + (d.cl ? " | Classement à dépasser : " + d.cl : ""));
  L.push("Type de parcours suivi : " + d.ts);
  L.push("Type de parcours : " + d.tp);
  L.push("Affectation : " + d.aff.map(function(a){ return AFF_LABEL[a]||a; }).join(", "));
  L.push("Langue(s) : " + d.lg.join(" / "));
  L.push("Thèmes : " + d.th.join(", "));
  for (var k in d.f){ L.push(""); L.push(k + " :"); L.push(d.f[k]); }
  return L.join("\n");
}
function favText(){
  var a = D.filter(function(d){ return fav.has(d.id); });
  return "Ma sélection AMWay (" + a.length + " vœux)\n\n" + a.map(function(d, i){
    return (i + 1) + ". " + d.full + "\n   " + d.e + " · " + d.p + " · " + d.ts + " · " + (d.s || "?") + " sem. · " + (d.pl != null ? d.pl : "?") + " places";
  }).join("\n");
}
var toastT;
function toast(msg){ var t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function(){ t.classList.remove("show"); }, 1800); }
function copy(text, ok){
  var fallback = function(){ var b = document.getElementById("copybox"); document.getElementById("copyText").value = text; b.classList.add("show"); var ta = document.getElementById("copyText"); ta.focus(); ta.select(); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(ok); }, fallback);
    else fallback();
  } catch(e){ fallback(); }
}

/* Navigation */
var wide = window.matchMedia("(min-width: 1101px)");
function openSheet(on){
  document.getElementById("detail").classList.toggle("open", on);
  document.getElementById("scrim").classList.toggle("on", on && !wide.matches);
}
function select(id, fromHash){
  if (!BY[id]) return;
  state.cur = id;
  if (!fromHash && location.hash !== "#v-" + id) location.hash = "v-" + id;
  document.querySelectorAll(".item.cur").forEach(function(e){ e.classList.remove("cur"); });
  var li = document.querySelector('[data-li="' + id + '"]');
  if (li){ li.classList.add("cur"); li.scrollIntoView({block:"nearest"}); }
  renderDetail();
  if (!wide.matches) openSheet(true);
}
function step(n){
  var i = current.indexOf(BY[state.cur]);
  var j = i < 0 ? 0 : i + n;
  if (current[j]) select(current[j].id);
}
function fromHash(){
  var m = /^#v-(\d+)$/.exec(location.hash);
  if (m && BY[+m[1]]) select(+m[1], true);
  else if (!wide.matches) openSheet(false);
}
function toggleFav(id){
  if (fav.has(id)) fav.delete(id); else fav.add(id);
  saveFav();
  render();
  if (state.cur === id) renderDetail();
}

/* Événements */
var qT;
document.getElementById("q").addEventListener("input", function(e){
  clearTimeout(qT); var v = e.target.value;
  qT = setTimeout(function(){ state.q = v.trim(); render(); }, 120);
});
document.getElementById("sort").addEventListener("change", function(e){ state.sort = e.target.value; renderList(); });
document.getElementById("facets").addEventListener("change", function(e){
  var t = e.target; if (!t.dataset.f) return;
  var s = state.sel[t.dataset.f]; if (t.checked) s.add(t.dataset.v); else s.delete(t.dataset.v);
  render();
});
document.getElementById("facets").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.more){ state.expanded[b.dataset.more] = !state.expanded[b.dataset.more]; renderFacets(); }
  if (b.dataset.dest){ state.dest = b.dataset.dest; render(); }
});
function resetAll(){
  state.q = ""; document.getElementById("q").value = ""; state.dest = "all"; state.onlyFav = false;
  FACETS.forEach(function(f){ state.sel[f.k].clear(); });
  render();
}
document.getElementById("reset").addEventListener("click", resetAll);
document.getElementById("favFilter").addEventListener("click", function(){ state.onlyFav = !state.onlyFav; render(); });
document.getElementById("copyFav").addEventListener("click", function(){ copy(favText(), "Sélection copiée"); });
document.getElementById("copyClose").addEventListener("click", function(){ document.getElementById("copybox").classList.remove("show"); });
document.getElementById("chips").addEventListener("click", function(e){
  var b = e.target.closest("[data-chip]"); if (!b) return;
  var c = activeChips()[+b.dataset.chip]; if (!c) return;
  if (c.act === "q"){ state.q = ""; document.getElementById("q").value = ""; }
  else if (c.act === "fav") state.onlyFav = false;
  else if (c.act === "dest") state.dest = "all";
  else state.sel[c.f].delete(c.v);
  render();
});
document.getElementById("list").addEventListener("click", function(e){
  var s = e.target.closest("[data-star]"); if (s){ toggleFav(+s.dataset.star); return; }
  var r = e.target.closest("[data-id]"); if (r){ select(+r.dataset.id); return; }
  if (e.target.closest("[data-reset]")) resetAll();
});
document.getElementById("detail").addEventListener("click", function(e){
  var b = e.target.closest("button"); if (!b) return;
  if (b.dataset.star){ toggleFav(+b.dataset.star); }
  else if (b.dataset.copy){ copy(ficheText(BY[+b.dataset.copy]), "Fiche copiée"); }
  else if (b.dataset.step){ step(+b.dataset.step); }
  else if (b.hasAttribute("data-close")){ openSheet(false); }
});
document.getElementById("scrim").addEventListener("click", function(){ openSheet(false); document.getElementById("filters").classList.remove("open"); this.classList.remove("on"); });
document.getElementById("openFilters").addEventListener("click", function(){
  document.getElementById("filters").classList.add("open");
  document.getElementById("scrim").classList.add("on");
});
document.addEventListener("keydown", function(e){
  var tag = (e.target.tagName || "").toLowerCase();
  if (e.key === "Escape"){
    document.getElementById("copybox").classList.remove("show");
    document.getElementById("filters").classList.remove("open");
    if (!wide.matches) openSheet(false);
    document.getElementById("scrim").classList.remove("on");
    return;
  }
  if (tag === "input" || tag === "textarea" || tag === "select" || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "/"){ e.preventDefault(); document.getElementById("q").focus(); }
  else if (e.key === "j"){ step(1); }
  else if (e.key === "k"){ step(-1); }
});
window.addEventListener("hashchange", fromHash);
wide.addEventListener && wide.addEventListener("change", function(){ document.getElementById("scrim").classList.remove("on"); });

render();
if (/^#v-\d+$/.test(location.hash)) fromHash();
else if (current.length){ state.cur = current[0].id; renderDetail(); var li = document.querySelector('[data-li="' + state.cur + '"]'); if (li) li.classList.add("cur"); }
else renderDetail();
}
