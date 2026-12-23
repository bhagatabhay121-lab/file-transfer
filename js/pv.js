/* Prime Video page: banner slider, category rows, search, title page with player,
   seasons / episodes, next episode, Watch Later (kept in localStorage). */
(function () {
  "use strict";
  var app = document.getElementById("app");
  var searchForm = document.getElementById("pvSearch");
  var searchInput = document.getElementById("pvQ");
  var toastEl = document.getElementById("pvToast");
  var player = null;        // active hls.js instance
  var token = 0;         // bumps on every route change so late responses are ignored
  var slideTimer = null; // banner slider interval

  // ---------- helpers ----------
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function api(name, params) {
    var qs = new URLSearchParams(params || {}).toString();
    return fetch("/api/pv/" + name + (qs ? "?" + qs : "")).then(function (r) {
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
  function proxied(u) { return "/_p/?k=pv&u=" + encodeURIComponent(u); }
  function cleanup() {
    token++;
    if (player) { player.destroy(); player = null; }
    if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
  }
  function state(msg, err) { app.innerHTML = '<div class="pv-state' + (err ? " err" : "") + '">' + esc(msg) + "</div>"; }

  // ---------- Watch Later (localStorage; mirrors the app's WatchLaterService) ----------
  var WL_KEY = "pv_watch_later";
  function wlAll() { try { return JSON.parse(localStorage.getItem(WL_KEY) || "[]"); } catch (e) { return []; } }
  function wlHas(id) { return wlAll().some(function (x) { return x.id === id; }); }
  function wlToggle(d) {
    var list = wlAll(), i = list.findIndex(function (x) { return x.id === d.id; });
    if (i >= 0) { list.splice(i, 1); localStorage.setItem(WL_KEY, JSON.stringify(list)); return false; }
    list.unshift({ id: d.id, title: d.title, year: d.year, isSeries: d.isSeries, addedAt: Date.now() });
    localStorage.setItem(WL_KEY, JSON.stringify(list));
    return true;
  }

  // ---------- card / row rendering (catalog ids only; each card fetches its own title) ----------
  function cardShell(id) {
    return '<a class="pv-card" href="#/title/' + encodeURIComponent(id) + '" data-id="' + esc(id) + '">' +
      '<div class="pic"><img loading="lazy" alt=""></div><div class="nm">…</div><div class="sub"></div></a>';
  }
  function fillCard(el, id) {
    var img = el.querySelector("img"), nm = el.querySelector(".nm"), sub = el.querySelector(".sub");
    img.src = PV.posterUrl ? PV.posterUrl(id) : "";
    img.onerror = function () { img.style.display = "none"; };
  }
  function row(name, ids) {
    return '<section class="pv-row"><h2>' + esc(name) + '</h2><div class="pv-track">' +
      ids.map(cardShell).join("") + "</div></section>";
  }

  // ---------- home ----------
  function viewHome() {
    var my = token;
    state("Loading…");
    api("home").then(function (j) {
      if (my !== token) return;
      var slider = j.slider || [], rows = j.rows || [];
      app.innerHTML =
        (slider.length ? '<div class="pv-slider" id="slider">' + slider.map(function (sl, i) {
          return '<div class="pv-slide' + (i === 0 ? " on" : "") + '" data-i="' + i + '">' +
            (sl.img ? '<img src="' + esc(sl.img) + '" alt="">' : "") +
            '<div class="cap"><h2>' + esc(sl.title) + "</h2>" + (sl.desc ? "<p>" + esc(sl.desc) + "</p>" : "") + "</div></div>";
        }).join("") + "</div>" : "") +
        (rows.length ? rows.map(function (r) { return row(r.name, r.ids); }).join("") : '<div class="pv-state">Nothing to show right now.</div>');
      app.querySelectorAll(".pv-card").forEach(function (el) { fillCard(el, el.dataset.id); });
      MDPlayer.continueRow(app, "pv");
      if (slider.length > 1) {
        var i = 0, slides = app.querySelectorAll(".pv-slide");
        slideTimer = setInterval(function () {
          slides[i].classList.remove("on"); i = (i + 1) % slides.length; slides[i].classList.add("on");
        }, 5500);
      }
    }).catch(function (e) { if (my === token) state("Could not load Prime Video: " + e.message, true); });
  }

  // ---------- search ----------
  function viewSearch(q) {
    var my = token;
    searchInput.value = q;
    state("Searching…");
    api("search", { q: q }).then(function (list) {
      if (my !== token) return;
      if (!list.length) return state('No results for "' + q + '".');
      app.innerHTML = '<section class="pv-row"><h2>Results for "' + esc(q) + '"</h2><div class="pv-track">' +
        list.map(function (h) { return cardShell(h.id); }).join("") + "</div></section>";
      app.querySelectorAll(".pv-card").forEach(function (el) { fillCard(el, el.dataset.id); });
    }).catch(function (e) { if (my === token) state("Search failed: " + e.message, true); });
  }

  // ---------- title page ----------
  function dur(sec) {
    sec = Number(sec) || 0; if (!sec) return "";
    var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
    return h ? h + "h " + (m ? m + "m" : "") : m + "m";
  }
  var CUR = { d: null, lang: null, seasonId: null, seasonToken: 0 };

  function viewTitle(id) {
    var my = token;
    state("Loading…");
    api("title", { id: id }).then(function (d) {
      if (my !== token) return;
      document.title = d.title + " — Prime Video";
      CUR.d = d;
      CUR.lang = d.langs.some(function (l) { return l.code === d.defaultLang; }) ? d.defaultLang : (d.langs[0] && d.langs[0].code) || null;
      CUR.seasonId = d.nextPageSeason || (d.seasons.length ? d.seasons[d.seasons.length - 1].id : null);
      render(d);
      if (d.isSeries && d.hasMorePages && CUR.seasonId) loadEpisodePages(CUR.seasonId, d.nextPage, ++CUR.seasonToken, false);
    }).catch(function (e) { if (my === token) state("Could not open this title: " + e.message, true); });
  }

  function render(d) {
    var chips = [d.year, d.ua, d.rating, d.quality, d.runtime].filter(Boolean)
      .map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("");
    var langs = d.langs.length ? '<div class="pv-langs">' + d.langs.map(function (l) {
      return '<button class="pv-chip' + (l.code === CUR.lang ? " on" : "") + '" data-lang="' + esc(l.code) + '">' + esc(l.name) + "</button>";
    }).join("") + "</div>" : "";
    var ep0 = d.episodes[0];
    var playBtn = !d.isSeries
      ? '<button class="pv-btn pri" id="playBtn">▶ Play</button>'
      : (ep0 ? '<button class="pv-btn pri" id="playBtn" data-ep="' + esc(ep0.id) + '">▶ Play ' + esc(ep0.season) + esc(ep0.episode) + "</button>" : "");
    app.innerHTML =
      '<div class="pv-detail">' +
      '<img class="poster" src="' + esc(d.poster) + '" alt="" onerror="this.style.visibility=\'hidden\'">' +
      '<div class="pv-info"><h1>' + esc(d.title) + "</h1>" +
      '<div class="pv-chips">' + chips + "</div>" + langs +
      '<div class="pv-ctl">' + playBtn +
      '<button class="pv-btn" id="wlBtn">' + (wlHas(d.id) ? "✓ In My List" : "+ My List") + "</button></div>" +
      (d.desc ? "<p>" + esc(d.desc) + "</p>" : "") +
      (d.genre ? "<p><b>Genre:</b> " + esc(d.genre) + "</p>" : "") +
      (d.cast ? "<p><b>Cast:</b> " + esc(d.cast) + "</p>" : "") +
      (d.director ? "<p><b>Director:</b> " + esc(d.director) + "</p>" : "") +
      (d.studio ? "<p><b>Studio:</b> " + esc(d.studio) + "</p>" : "") +
      ([d.maturity, d.maturityReason].filter(Boolean).join(" — ") ? "<p><b>Rated:</b> " + esc([d.maturity, d.maturityReason].filter(Boolean).join(" — ")) + "</p>" : "") +
      "</div></div>" +
      (d.isSeries && d.seasons.length ? '<div class="pv-seasons" id="seasons">' + d.seasons.map(function (s) {
        return '<button class="pv-chip' + (s.id === CUR.seasonId ? " on" : "") + '" data-season="' + esc(s.id) + '">Season ' + esc(s.number) + "</button>";
      }).join("") + "</div><div id='epList'></div>" : "") +
      (d.suggest.length ? '<h2 style="margin:26px 0 10px">More like this</h2><div class="pv-track pv-suggest">' + d.suggest.map(cardShell).join("") + "</div>" : "");

    app.querySelectorAll(".pv-suggest .pv-card").forEach(function (el) { fillCard(el, el.dataset.id); });

    var playBtnEl = document.getElementById("playBtn");
    if (playBtnEl) playBtnEl.addEventListener("click", function () {
      var epId = playBtnEl.dataset.ep;
      if (epId) {
        var e = d.episodes[0];
        openPlayer(epId, d.title + " " + e.season + e.episode, e.season + " " + e.episode + " – " + e.title, d.isSeries);
      } else openPlayer(d.id, d.title, "", false);
    });
    var wlBtn = document.getElementById("wlBtn");
    wlBtn.addEventListener("click", function () {
      var added = wlToggle(d);
      wlBtn.textContent = added ? "✓ In My List" : "+ My List";
      toast(added ? "Added to My List" : "Removed from My List");
    });
    app.querySelectorAll(".pv-langs .pv-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        CUR.lang = b.dataset.lang;
        try { localStorage.removeItem("md_audio"); } catch (e) {}
        app.querySelectorAll(".pv-langs .pv-chip").forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    });
    if (d.isSeries && d.seasons.length) {
      renderEpisodes(d.episodes);
      app.querySelectorAll("#seasons .pv-chip").forEach(function (b) {
        b.addEventListener("click", function () { pickSeason(b.dataset.season); });
      });
    }
  }

  function renderEpisodes(list) {
    var box = document.getElementById("epList");
    if (!box) return;
    box.innerHTML = list.map(function (e) {
      return '<div class="pv-ep" data-id="' + esc(e.id) + '" data-season="' + esc(e.season) + '" data-episode="' + esc(e.episode) + '" data-title="' + esc(e.title) + '">' +
        '<img loading="lazy" alt="">' +
        "<div><b>" + esc(e.season) + esc(e.episode) + " – " + esc(e.title) + "</b>" +
        (e.desc ? "<small>" + esc(e.desc) + "</small>" : "") +
        (e.time ? "<small>" + esc(e.time) + "</small>" : "") + "</div></div>";
    }).join("");
    box.querySelectorAll(".pv-ep").forEach(function (el) {
      var img = el.querySelector("img");
      img.src = PV.episodeImageUrl(el.dataset.id);
      img.onerror = function () { img.src = PV.posterUrl(el.dataset.id); img.onerror = function () { img.style.visibility = "hidden"; }; };
      el.addEventListener("click", function () {
        openPlayer(el.dataset.id, CUR.d.title + " " + el.dataset.season + el.dataset.episode,
          el.dataset.season + " " + el.dataset.episode + " – " + el.dataset.title, true);
      });
    });
  }

  function pickSeason(seasonId) {
    var myToken = ++CUR.seasonToken;
    CUR.seasonId = seasonId;
    document.querySelectorAll("#seasons .pv-chip").forEach(function (b) { b.classList.toggle("on", b.dataset.season === seasonId); });
    var box = document.getElementById("epList");
    if (box) box.innerHTML = '<div class="pv-state">Loading…</div>';
    loadEpisodePages(seasonId, 1, myToken, true);
  }

  function loadEpisodePages(seasonId, page, myToken, replace) {
    var seriesId = CUR.d.id, have = replace ? [] : CUR.d.episodes;
    (function next(p, acc) {
      if (myToken !== CUR.seasonToken) return;
      api("episodes", { season: seasonId, series: seriesId, page: p }).then(function (r) {
        if (myToken !== CUR.seasonToken) return;
        var merged = acc.concat(r.episodes || []);
        if (replace || seasonId !== CUR.seasonId) { CUR.d.episodes = merged; }
        renderEpisodes(merged);
        if (r.hasMore && r.episodes && r.episodes.length) next(r.nextPage > p ? r.nextPage : p + 1, merged);
      }).catch(function (e) {
        var box = document.getElementById("epList");
        if (box && myToken === CUR.seasonToken) box.insertAdjacentHTML("beforeend", '<div class="pv-state err">' + esc(e.message) + "</div>");
      });
    })(page, have);
  }

  // ---------- player ----------
  function openPlayer(id, title, subtitleLine, isSeries) {
    location.hash = "#/watch/" + encodeURIComponent(id) + "/" + encodeURIComponent(title) + (subtitleLine ? "/" + encodeURIComponent(subtitleLine) : "");
  }

  // ---------- series context, so "next episode" also works after a resume or reload ----------
  function allEpisodes(series, season) {
    return (function page(p, acc) {
      return api("episodes", { season: season, series: series, page: p }).then(function (r) {
        var list = acc.concat(r.episodes || []);
        return r.hasMore && r.episodes.length ? page(r.nextPage > p ? r.nextPage : p + 1, list) : list;
      });
    })(1, []);
  }
  function seriesInfo(id) { try { return JSON.parse(localStorage.getItem("md_ep_" + id)); } catch (e) { return null; } }
  function ensureSeries(id) {
    var saved = seriesInfo(id);
    if (CUR.d && CUR.d.episodes.some(function (e) { return e.id === id; })) {
      try { localStorage.setItem("md_ep_" + id, JSON.stringify({ series: CUR.d.id, season: CUR.seasonId })); } catch (e) {}
      return Promise.resolve();
    }
    CUR.d = null;
    if (!saved) return Promise.resolve();
    return api("title", { id: saved.series }).then(function (d) {
      return allEpisodes(d.id, saved.season).then(function (list) {
        d.episodes = list; CUR.d = d; CUR.seasonId = saved.season; CUR.lang = d.defaultLang;
      });
    }).catch(function () {});
  }
  // next in this season, else the first episode of the following season
  function nextEpisode(id) {
    var d = CUR.d, i = d.episodes.findIndex(function (e) { return e.id === id; });
    if (i >= 0 && i + 1 < d.episodes.length) return Promise.resolve(d.episodes[i + 1]);
    var cur = d.seasons.find(function (s) { return s.id === CUR.seasonId; });
    var after = cur && d.seasons.find(function (s) { return +s.number === +cur.number + 1; });
    if (i < 0 || !after) return Promise.resolve(null);
    return allEpisodes(d.id, after.id).then(function (list) { d.episodes = list; CUR.seasonId = after.id; return list[0] || null; });
  }

  function viewWatch(id, title, subtitleLine) {
    var my = token;
    state("Loading…");
    ensureSeries(id).then(function () { if (my === token) showWatch(id, title, subtitleLine); });
  }

  function showWatch(id, title, subtitleLine) {
    var my = token;
    document.title = title + " — Prime Video";
    app.innerHTML =
      '<div class="pv-watch"><div>' +
      '<div class="pv-player"><video id="vid" playsinline></video><div class="pv-msg" id="msg" hidden></div></div>' +
      '<div class="pv-info"><h1>' + esc(title) + "</h1>" +
      (subtitleLine ? '<p style="color:var(--mut)">' + esc(subtitleLine) + "</p>" : "") +
      '<div class="pv-ctl">' +
      (CUR.d && CUR.d.isSeries ? '<button class="pv-btn pri" id="nextBtn">Next episode ▸</button>' : "") +
      "</div></div></div><aside></aside></div>";
    api("stream", { id: id, title: title }).then(function (v) {
      if (my !== token) return;
      setupPlayer(v, id, my);
    }).catch(function (e) { if (my === token) { var m = document.getElementById("msg"); if (m) { m.hidden = false; m.textContent = "Could not load this stream: " + e.message; } } });
  }

  function setupPlayer(v, id, my) {
    var video = document.getElementById("vid"), msg = document.getElementById("msg");
    if (!v.sources || !v.sources.length) { msg.hidden = false; msg.textContent = "No stream is available for this title."; return; }
    var def = v.sources.findIndex(function (s) { return s.isDefault; });
    var code = CUR.lang, l = CUR.d && CUR.d.langs.find(function (x) { return x.code === code; });
    var next = CUR.d && CUR.d.isSeries ? function () { var b = document.getElementById("nextBtn"); if (b) b.click(); } : null;
    player = MDPlayer({ box: video.parentNode, video: video, msg: msg, sources: v.sources, index: def >= 0 ? def : v.sources.length - 1,
      subtitles: v.subtitles || [], proxy: proxied, lang: code, langName: l && l.name, key: "pv_" + id, onNext: next,
      info: { group: "pv_" + (CUR.d && CUR.d.isSeries && CUR.d.episodes.some(function (e) { return e.id === id; }) ? CUR.d.id : id),
        href: location.hash, image: PV.posterUrl(id), title: document.title.replace(" — Prime Video", "") } });
    var nb = document.getElementById("nextBtn");
    if (nb) nb.addEventListener("click", function () {
      nb.disabled = true;
      nextEpisode(id).then(function (e) {
        if (my !== token) return;
        if (!e) { toast("That was the last episode."); nb.disabled = false; return; }
        location.hash = "#/watch/" + encodeURIComponent(e.id) + "/" + encodeURIComponent(CUR.d.title + " " + e.season + e.episode) + "/" + encodeURIComponent(e.season + " " + e.episode + " – " + e.title);
      }).catch(function (err) { toast(err.message); nb.disabled = false; });
    });
  }

  // ---------- router ----------
  function route() {
    cleanup();
    document.title = "Prime Video";
    var h = decodeURIComponent((location.hash || "").replace(/^#\/?/, ""));
    var parts = h.split("/");
    if (parts[0] === "library") return MDPlayer.library(app, "pv",
      wlAll().map(function (x) { return { href: "#/title/" + encodeURIComponent(x.id), title: x.title, image: PV.posterUrl(x.id) }; }),
      function () { localStorage.removeItem(WL_KEY); });
    if (parts[0] === "watch" && parts[1]) return viewWatch(parts[1], parts[2] || "", parts[3] || "");
    if (parts[0] === "title" && parts[1]) return viewTitle(parts[1]);
    if (parts[0] === "search" && parts.slice(1).join("/")) return viewSearch(decodeURIComponent(parts.slice(1).join("/")));
    searchInput.value = "";
    viewHome();
  }
  searchForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = searchInput.value.trim();
    if (q) location.hash = "#/search/" + encodeURIComponent(q);
  });
  window.addEventListener("hashchange", route);

  // Poster/episode-image URL builders (kept in sync with pv-server.js's templates).
  var PV = {
    posterUrl: function (id) { return "https://imgcdn.kim/pv/341/" + encodeURIComponent(id) + ".jpg"; },
    episodeImageUrl: function (id) { return "https://imgcdn.kim/pvepimg/341/" + encodeURIComponent(id) + ".jpg"; },
  };

  route();
})();
