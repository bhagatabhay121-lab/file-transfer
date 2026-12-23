/* MX Player page: home rows, search, title page with player, seasons / episodes, next episode. */
(function () {
  "use strict";
  var app = document.getElementById("app");
  var searchForm = document.getElementById("mxSearch");
  var searchInput = document.getElementById("mxQ");
  var toastEl = document.getElementById("mxToast");
  var player = null;          // active hls.js instance
  var token = 0;           // bumps on every route change so late responses are ignored
  var observer = null;     // infinite scroll observer

  // ---------- helpers ----------
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function api(name, params) {
    var qs = new URLSearchParams(params || {}).toString();
    return fetch("/api/mx/" + name + (qs ? "?" + qs : "")).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || (j && j.error)) throw new Error((j && j.error) || "Request failed (" + r.status + ")");
        return j;
      });
    });
  }
  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.hidden = true; }, 3200);
  }
  function dur(sec) {
    sec = Number(sec) || 0; if (!sec) return "";
    var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
    return h ? h + "h " + (m ? m + "m" : "") : m + "m";
  }
  function proxied(u) { return "/_p/?k=mx&u=" + encodeURIComponent(u); }
  function cleanup() {
    token++;
    if (player) { player.destroy(); player = null; }
    if (observer) { observer.disconnect(); observer = null; }
  }
  function state(msg, err) { app.innerHTML = '<div class="mx-state' + (err ? " err" : "") + '">' + esc(msg) + "</div>"; }

  // where a card leads
  function target(it) {
    if (it.isSeries || it.type === "tvshow") return "#/show/" + encodeURIComponent(it.id);
    if (it.type === "episode") return "#/watch/episode/" + encodeURIComponent(it.id);
    return "#/watch/movie/" + encodeURIComponent(it.id);
  }
  function card(it, wide) {
    var img = wide ? (it.landscape || it.portrait) : (it.portrait || it.landscape);
    var sub = [it.year, dur(it.duration), it.languages && it.languages[0]].filter(Boolean).join(" · ");
    return '<a class="mx-card' + (wide ? " wide" : "") + '" href="' + target(it) + '" title="' + esc(it.title) + '">' +
      '<div class="pic">' + (img ? '<img loading="lazy" src="' + esc(img) + '" alt="' + esc(it.title) + '" onerror="this.style.display=\'none\'">' : "") +
      (it.isSeries ? '<span class="badge">SERIES</span>' : "") + "</div>" +
      '<div class="nm">' + esc(it.title) + '</div><div class="sub">' + esc(sub) + "</div></a>";
  }
  function row(name, list, wide, extra) {
    return '<section class="mx-row"><h2>' + esc(name) + '</h2><div class="mx-track">' + list.map(function (i) { return card(i, wide); }).join("") + "</div>" + (extra || "") + "</section>";
  }

  // ---------- home ----------
  function viewHome() {
    var my = token, next = "", busy = false, done = false, pages = 0;
    app.innerHTML = '<div id="rows"></div><div id="sentinel" class="mx-state">Loading…</div>';
    var rows = document.getElementById("rows"), sentinel = document.getElementById("sentinel");
    MDPlayer.continueRow(app, "mx");
    function load() {
      if (busy || done) return; busy = true;
      api("home", next ? { next: next } : {}).then(function (j) {
        if (my !== token) return;
        rows.insertAdjacentHTML("beforeend", (j.rows || []).map(function (r) { return row(r.name, r.items, r.wide); }).join(""));
        next = j.next || ""; pages++;
        if (!next || pages >= 12) { done = true; sentinel.textContent = ""; }
        busy = false;
        if (!done && sentinel.getBoundingClientRect().top < innerHeight + 300) load();
      }).catch(function (e) {
        if (my !== token) return;
        busy = false; done = true;
        sentinel.className = "mx-state err"; sentinel.textContent = "Could not load MX Player: " + e.message;
      });
    }
    observer = new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: "400px" });
    observer.observe(sentinel);
    load();
  }

  // ---------- search ----------
  function viewSearch(q) {
    var my = token;
    searchInput.value = q;
    state("Searching…");
    api("search", { q: q }).then(function (j) {
      if (my !== token) return;
      var secs = j.sections || [];
      if (!secs.length) return state('No results for "' + q + '".');
      app.innerHTML = secs.map(function (s, i) {
        return row(s.name, s.items, false, s.next ? '<button class="mx-more" data-i="' + i + '">Show more</button>' : "");
      }).join("");
      app.querySelectorAll(".mx-more").forEach(function (btn) {
        var s = secs[+btn.dataset.i], track = btn.parentNode.querySelector(".mx-track");
        btn.addEventListener("click", function () {
          btn.disabled = true;
          api("searchNext", { next: s.next }).then(function (r) {
            if (my !== token) return;
            var sec = r.section;
            if (sec && sec.items.length) track.insertAdjacentHTML("beforeend", sec.items.map(function (i) { return card(i, false); }).join(""));
            s.next = sec && sec.next; btn.disabled = false;
            if (!s.next) btn.remove();
          }).catch(function (e) { btn.disabled = false; toast(e.message); });
        });
      });
    }).catch(function (e) { if (my === token) state("Search failed: " + e.message, true); });
  }

  // ---------- show -> first episode ----------
  function viewShow(id) {
    var my = token;
    state("Opening…");
    api("firstEpisode", { show: id }).then(function (j) {
      if (my !== token) return;
      if (j.id) location.replace("#/watch/episode/" + encodeURIComponent(j.id));
      else state("No episodes found for this show.", true);
    }).catch(function (e) { if (my === token) state(e.message, true); });
  }

  // ---------- title page ----------
  function viewWatch(type, id) {
    var my = token;
    state("Loading…");
    api("video", { type: type, id: id }).then(function (v) {
      if (my !== token) return;
      document.title = v.title + " — MX Player";
      var chips = [v.year, dur(v.duration), v.rating ? v.rating + "+" : "", (v.languages || []).join(", "), (v.genres || []).join(", "), v.publisher]
        .filter(Boolean).map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("");
      var head = v.isEpisode && v.showTitle ? '<div class="sub" style="color:var(--mut);margin-top:14px">' + esc(v.showTitle) + (v.seasonTitle ? " · " + esc(v.seasonTitle) : "") + (v.sequence ? " · Episode " + v.sequence : "") + "</div>" : "";
      app.innerHTML =
        '<div class="mx-watch"><div>' +
        '<div class="mx-player"><video id="vid" playsinline poster="' + esc(v.landscape) + '"></video><div class="mx-msg" id="msg" hidden></div></div>' +
        '<div class="mx-info">' + head + "<h1>" + esc(v.title) + "</h1>" +
        '<div class="mx-chips">' + chips + "</div>" +
        '<div class="mx-ctl">' +
        (v.isEpisode ? '<button class="mx-btn pri" id="nextBtn">Next episode ▸</button>' : "") + '<button class="mx-btn" id="listBtn"></button></div>' +
        (v.description ? "<p>" + esc(v.description) + "</p>" : "") +
        (v.cast.length ? "<p><b>Cast:</b> " + esc(v.cast.slice(0, 12).join(", ")) + "</p>" : "") +
        (v.directors.length ? "<p><b>Director:</b> " + esc(v.directors.join(", ")) + "</p>" : "") +
        "</div></div>" + (v.isEpisode ? '<aside class="mx-eps" id="eps"></aside>' : "<aside></aside>") + "</div>";
      setupList(v);
      setupPlayer(v, my);
      if (v.isEpisode) setupEpisodes(v, my);
    }).catch(function (e) { if (my === token) state("Could not open this title: " + e.message, true); });
  }

  function setupList(v) {
    var s = MDPlayer.store, b = document.getElementById("listBtn"), group = "mx_" + (v.showId || v.id);
    function has() { return s.get("list", []).some(function (x) { return x.group === group; }); }
    function label() { b.textContent = has() ? "✓ In My List" : "+ My List"; }
    b.onclick = function () {
      var list = s.get("list", []).filter(function (x) { return x.group !== group; });
      if (!has()) list.unshift({ group: group, href: v.showId ? "#/show/" + encodeURIComponent(v.showId) : location.hash, title: v.showTitle || v.title, image: v.landscape });
      s.set("list", list); label();
    };
    label();
  }

  function setupPlayer(v, my) {
    var video = document.getElementById("vid"), msg = document.getElementById("msg");
    function say(t) { msg.hidden = false; msg.textContent = t; }
    if (v.drm) return say("This title is DRM-protected, so it can't be played here.");
    if (!v.streams.length) return say("No stream is available for this title.");
    var next = v.isEpisode ? function () { var b = document.getElementById("nextBtn"); if (b) b.click(); } : null;
    player = MDPlayer({ box: video.parentNode, video: video, msg: msg, sources: v.streams, index: v.streams.length - 1,
      subtitles: [], proxy: proxied, key: "mx_" + v.id, onNext: next,
      info: { group: "mx_" + (v.showId || v.id), href: location.hash, image: v.landscape, title: v.isEpisode && v.showTitle ? v.showTitle + " · " + v.title : v.title } });
    var nb = document.getElementById("nextBtn");
    if (nb) nb.addEventListener("click", function () {
      nb.disabled = true;
      api("next", { id: v.id }).then(function (nx) {
        if (nx && nx.id) location.hash = "#/watch/episode/" + encodeURIComponent(nx.id);
        else { toast("That was the last episode."); nb.disabled = false; }
      }).catch(function (e) { toast(e.message); nb.disabled = false; });
    });
  }

  function setupEpisodes(v, my) {
    var box = document.getElementById("eps");
    if (!box) return;
    var curSeason = v.seasonId, seasons = [];
    box.innerHTML = "<h3>Episodes</h3><div id='epList' class='mx-state'>Loading…</div>";
    function renderList(list, next) {
      var el = document.getElementById("epList");
      if (!el) return;
      el.className = "";
      el.innerHTML = list.map(function (e) {
        return '<a class="mx-ep' + (e.id === v.id ? " on" : "") + '" href="#/watch/episode/' + encodeURIComponent(e.id) + '">' +
          (e.landscape ? '<img loading="lazy" src="' + esc(e.landscape) + '" alt="">' : "") +
          "<div><b>" + (e.sequence ? e.sequence + ". " : "") + esc(e.title) + "</b><small>" + esc(dur(e.duration)) + "</small></div></a>";
      }).join("") + (next ? '<button class="mx-more" id="epMore">More episodes</button>' : "");
      var more = document.getElementById("epMore");
      if (more) more.addEventListener("click", function () {
        more.disabled = true;
        load(curSeason, next, list);
      });
      var on = el.querySelector(".mx-ep.on"); if (on) on.scrollIntoView({ block: "nearest" });
    }
    function load(seasonId, nextTok, have) {
      var params = { season: seasonId };
      if (seasonId === v.seasonId && !nextTok && !have) params.episode = v.id;
      if (nextTok) { params.next = nextTok; if (seasonId === v.seasonId) params.episode = v.id; }
      api("episodes", params).then(function (r) {
        if (my !== token) return;
        var list = (have || []).concat(r.items || []);
        renderList(list, r.next);
      }).catch(function (e) { var el = document.getElementById("epList"); if (el) { el.className = "mx-state err"; el.textContent = e.message; } });
    }
    load(curSeason);
    if (v.showId) api("seasons", { show: v.showId }).then(function (list) {
      if (my !== token || !list.length || list.length < 2) return;
      seasons = list;
      var h = box.querySelector("h3");
      h.insertAdjacentHTML("beforeend", '<select id="seasonSel">' + list.map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === curSeason ? " selected" : "") + ">" + esc(s.title) + "</option>"; }).join("") + "</select>");
      document.getElementById("seasonSel").addEventListener("change", function (ev) {
        curSeason = ev.target.value;
        document.getElementById("epList").className = "mx-state"; document.getElementById("epList").textContent = "Loading…";
        load(curSeason);
      });
    }).catch(function () {});
  }

  // ---------- router ----------
  function route() {
    cleanup();
    document.title = "MX Player";
    var h = decodeURIComponent((location.hash || "").replace(/^#\/?/, ""));
    var parts = h.split("/");
    if (parts[0] === "library") return MDPlayer.library(app, "mx", MDPlayer.store.get("list", []), function () { MDPlayer.store.set("list", []); });
    if (parts[0] === "watch" && parts[2]) return viewWatch(parts[1] === "movie" ? "movie" : "episode", parts[2]);
    if (parts[0] === "show" && parts[1]) return viewShow(parts[1]);
    if (parts[0] === "search" && parts.slice(1).join("/")) return viewSearch(parts.slice(1).join("/"));
    searchInput.value = "";
    viewHome();
  }
  searchForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = searchInput.value.trim();
    if (q) location.hash = "#/search/" + encodeURIComponent(q);
  });
  window.addEventListener("hashchange", route);
  route();
})();
