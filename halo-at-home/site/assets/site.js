/* Halo At Home library: search, filters, surprise me and my pack. No outside code and no tracking. */
(function () {
  "use strict";
  var H = window.HALO, S = H.sheets, by = {}, STEP = 30, shown = STEP, list = [];
  var $ = function (id) { return document.getElementById(id); };
  var KEYS = ["q", "sport", "band", "minutes", "space", "gear", "people"];
  S.forEach(function (s) { by[s.c] = s; s.x = plain([s.t, s.i, s.s, H.bands[s.b], s.k, s.c].join(" ")); });
  function plain(t) { return t.toLowerCase().replace(/[\u2018\u2019']/g, "").replace(/[^a-z0-9]+/g, " "); }
  function load(st, k) { try { return JSON.parse(st().getItem(k)); } catch (e) { return null; } }
  function save(st, k, v) { try { st().setItem(k, JSON.stringify(v)); } catch (e) { /* private window: keep going without it */ } }
  var loc = function () { return localStorage; }, ses = function () { return sessionStorage; };

  /* A mixed order for browsing: one from each topic in turn, so the first page is not all one sport. */
  var mixed = (function () {
    var g = {}, out = [], left = true, i, ages = Object.keys(H.bands).sort();
    S.forEach(function (s) { (g[s.s] = g[s.s] || []).push(s); });
    /* inside each topic, take turns between the ages, starting at a different age for each topic */
    Object.keys(g).forEach(function (k, j) {
      var seen = {}; g[k].forEach(function (s) { seen[s.b] = (seen[s.b] || 0) + 1; s.r = seen[s.b] * 10 + (ages.indexOf(s.b) + j) % ages.length; });
      g[k] = g[k].slice().sort(function (a, b) { return a.r - b.r; });
    });
    for (i = 0; left; i++) { left = false; Object.keys(g).forEach(function (k) { if (g[k][i]) { out.push(g[k][i]); left = true; } }); }
    return out;
  })();
  function filters() { var f = {}; KEYS.forEach(function (k) { f[k] = $("f-" + k).value; }); return f; }
  function match(s, f, words) {
    if (f.sport ? s.s !== f.sport : s.s === "Pack pages" && !words.length) return false;
    if (f.band && s.b !== f.band && s.b !== "ALL") return false;
    if (f.minutes && (f.minutes === "long" ? s.m <= 15 : s.m > +f.minutes)) return false;
    if (f.space && s.p.indexOf(f.space) < 0 && !(f.space === "room" && s.p.indexOf("tiny_room") >= 0)) return false;
    if (f.gear && s.g !== f.gear) return false;
    if (f.people) { var n = +f.people; if (n === 0 ? s.n[1] !== 0 : n === 3 ? s.n[1] < 3 : !(s.n[0] <= n && s.n[1] >= n)) return false; }
    return words.every(function (w) { return (" " + s.x).indexOf(" " + w) >= 0; });
  }
  function find() {
    var f = filters(), w = plain(f.q).split(" ").filter(Boolean);
    list = (f.sport ? S : mixed).filter(function (s) { return match(s, f, w); });
    /* the exact age first, then sheets for all ages */
    if (f.band && f.band !== "ALL") list = list.filter(function (s) { return s.b === f.band; }).concat(list.filter(function (s) { return s.b !== f.band; }));
    return f;
  }
  function meta(s) { return H.bands[s.b] + ", " + s.m + " minutes, " + s.p.map(function (p) { return H.spaces[p].toLowerCase(); }).join(" or "); }
  function el(tag, props, kids) { var e = document.createElement(tag); Object.keys(props || {}).forEach(function (k) { if (k in e && k !== "list") e[k] = props[k]; else e.setAttribute(k, props[k]); }); (kids || []).forEach(function (k) { e.append(k); }); return e; }
  function pic(s) { return el("img", { src: "thumbs/" + s.c + ".webp", width: s.l ? 422 : 326, height: s.l ? 326 : 422, alt: "", loading: "lazy", decoding: "async" }); }
  function vh(t) { return el("span", { className: "vh", textContent: " " + t }); }
  function card(s) {
    var add = el("button", { type: "button", onclick: function () { toggle(s.c); } }); add.dataset.add = s.c; label(add, s);
    return el("li", {}, [
      el("a", { className: "pic", href: "sheets/" + s.c + ".html", tabIndex: -1, "aria-hidden": "true" }, [pic(s)]),
      el("h3", {}, [el("a", { href: "sheets/" + s.c + ".html", textContent: s.t })]), el("p", { textContent: meta(s) }),
      el("p", { className: "acts" }, [el("a", { className: "open", href: "sheets/" + s.c + ".html" }, ["Open", vh(s.t)]), el("a", { href: "sheets/" + s.c + ".html#print" }, ["Print", vh(s.t)]), add])]);
  }
  function label(b, s) { var on = mine.indexOf(s.c) >= 0; b.setAttribute("aria-pressed", on); b.replaceChildren(on ? "Added" : "Add", vh(s.t + " to my pack")); }
  function draw(from) {
    var g = $("grid"), bits = document.createDocumentFragment();
    if (!from) g.replaceChildren();
    list.slice(from || 0, shown).forEach(function (s) { bits.append(card(s)); }); g.append(bits);
    $("more").hidden = shown >= list.length;
  }
  function run(keep) {
    var f = find(); if (!keep) shown = STEP; draw();
    var any = KEYS.some(function (k) { return f[k].trim(); });
    $("clear").hidden = !any; $("surprise").disabled = !list.length;
    $("count").textContent = list.length ? list.length + (list.length === 1 ? " sheet" : " sheets") + (any ? (list.length === 1 ? " fits" : " fit") : " to choose from") : "No sheets fit all of that. Try clearing one filter.";
    save(ses, "halo-find", { f: f, n: shown });
  }

  /* my pack */
  var mine = (load(loc, "halo-my-pack") || []); mine = Array.isArray(mine) ? mine.filter(function (c) { return by[c]; }) : [];
  function toggle(c) { var i = mine.indexOf(c); if (i < 0) mine.push(c); else mine.splice(i, 1); changed(); }
  function changed() {
    save(loc, "halo-my-pack", mine);
    var n = mine.length, href = "packs/my-pack.html#" + mine.join(",");
    $("mine").hidden = !n; $("mine-n").textContent = "My pack: " + n; $("mine-print").href = $("mine-print2").href = href; $("mine-print2").hidden = $("mine-clear").hidden = !n;
    document.querySelectorAll("[data-add]").forEach(function (b) { label(b, by[b.dataset.add]); });
    $("mine-list").replaceChildren.apply($("mine-list"), n ? mine.map(function (c) {
      return el("li", {}, [pic(by[c]), el("span", { textContent: by[c].t }), el("button", { type: "button", onclick: function () { toggle(c); $("mine-h").focus(); } }, ["Remove", vh(by[c].t)])]);
    }) : [el("li", { textContent: "Your pack is empty. Press Add on any sheet." })]);
  }
  $("mine-h").tabIndex = -1;
  $("mine-open").onclick = function () { $("mine-box").showModal(); };
  $("mine-clear").onclick = function () { mine = []; changed(); $("mine-h").focus(); };

  /* surprise me: picks from the sheets that fit the filters */
  var last = null;
  function pick() {
    var L = list.length > 1 ? list.filter(function (s) { return s !== last; }) : list, s = L[Math.floor(Math.random() * L.length)]; if (!s) return; last = s;
    var im = $("pick-img"); im.src = "thumbs/" + s.c + ".webp"; im.width = s.l ? 422 : 326; im.height = s.l ? 326 : 422;
    $("pick-h").textContent = s.t; $("pick-idea").textContent = s.i; $("pick-meta").textContent = meta(s); $("pick-open").href = "sheets/" + s.c + ".html"; $("pick-add").dataset.add = s.c; label($("pick-add"), s);
    if (!$("pick").open) $("pick").showModal();
  }
  $("surprise").onclick = pick; $("pick-again").onclick = pick; $("pick-add").onclick = function () { toggle(last.c); };
  document.querySelectorAll("dialog").forEach(function (d) { d.addEventListener("click", function (e) { if (e.target === d || e.target.hasAttribute("data-close")) d.close(); }); });

  /* start */
  var was = load(ses, "halo-find");
  if (was && was.f) { KEYS.forEach(function (k) { $("f-" + k).value = was.f[k] || ""; if ($("f-" + k).selectedIndex === -1) $("f-" + k).value = ""; }); shown = Math.max(STEP, was.n || 0); }
  var t; $("f-q").addEventListener("input", function () { clearTimeout(t); t = setTimeout(run, 120); });
  $("filters").addEventListener("change", function (e) { if (e.target.id !== "f-q") run(); });
  $("clear").onclick = function () { KEYS.forEach(function (k) { $("f-" + k).value = ""; }); run(); $("f-q").focus(); };
  $("more").onclick = function () { var n = shown; shown += STEP; draw(n); save(ses, "halo-find", { f: filters(), n: shown }); var a = $("grid").children[n]; if (a) a.querySelector("h3 a").focus({ preventScroll: true }); };
  $("sample").addEventListener("submit", function (e) { e.preventDefault(); $("sent").textContent = "Thanks for trying it. This is a sample, so nothing was sent or saved."; });
  changed(); run(true);
})();
