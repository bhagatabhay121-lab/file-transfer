/* Homepage search also fetches matches from Prime Video (/api/pv/search) and
   MX Player (/api/mx/search) and renders them as extra rows next to the site's
   own "Search results" row, reusing the same .poster-card markup/CSS. */
(function () {
  "use strict";
  var input = document.getElementById("searchInput");
  var pvSection = document.getElementById("searchHitsPv");
  var pvTrack = document.getElementById("searchHitsPvTrack");
  var pvCount = document.getElementById("searchHitsPvCount");
  var mxSection = document.getElementById("searchHitsMx");
  var mxTrack = document.getElementById("searchHitsMxTrack");
  var mxCount = document.getElementById("searchHitsMxCount");
  if (!input || !pvSection || !mxSection) return;

  var gen = 0, timer = null;

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function posterCard(href, img, title, sub) {
    return '<article class="poster-card">' +
      '<a class="poster-link" href="' + esc(href) + '" aria-label="' + esc(title) + '">' +
      '<span class="poster">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(title) + '" width="342" height="513" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">' : "") + "</span>" +
      '<span class="poster-meta"><span class="poster-name">' + esc(title) + '</span><span class="poster-sub">' + esc(sub) + "</span></span>" +
      "</a></article>";
  }

  function render(section, track, countEl, html, count) {
    if (!count) { section.hidden = true; track.innerHTML = ""; if (countEl) countEl.textContent = ""; return; }
    track.innerHTML = html;
    if (countEl) countEl.textContent = count === 1 ? "1 title" : count + " titles";
    section.hidden = false;
  }

  function searchPrimeVideo(q, my) {
    fetch("/api/pv/search?q=" + encodeURIComponent(q), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (list) {
        if (my !== gen) return;
        list = Array.isArray(list) ? list.slice(0, 12) : [];
        render(pvSection, pvTrack, pvCount, list.map(function (it) {
          return posterCard("/pv#/title/" + encodeURIComponent(it.id), it.poster,
            it.title, [it.year, it.isSeries ? "Series" : "Movie"].filter(Boolean).join(" · "));
        }).join(""), list.length);
      })
      .catch(function () { if (my === gen) render(pvSection, pvTrack, pvCount, "", 0); });
  }

  function mxTarget(it) {
    if (it.isSeries || it.type === "tvshow") return "/mx#/show/" + encodeURIComponent(it.id);
    if (it.type === "episode") return "/mx#/watch/episode/" + encodeURIComponent(it.id);
    return "/mx#/watch/movie/" + encodeURIComponent(it.id);
  }

  function searchMxPlayer(q, my) {
    fetch("/api/mx/search?q=" + encodeURIComponent(q), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (my !== gen) return;
        var items = [];
        (j && Array.isArray(j.sections) ? j.sections : []).forEach(function (sec) {
          (sec.items || []).forEach(function (it) { items.push(it); });
        });
        items = items.slice(0, 12);
        render(mxSection, mxTrack, mxCount, items.map(function (it) {
          return posterCard(mxTarget(it), it.portrait || it.landscape, it.title,
            [it.year, it.isSeries ? "Series" : "Movie"].filter(Boolean).join(" · "));
        }).join(""), items.length);
      })
      .catch(function () { if (my === gen) render(mxSection, mxTrack, mxCount, "", 0); });
  }

  function run(q) {
    var my = ++gen;
    q = (q || "").trim();
    if (!q) { render(pvSection, pvTrack, pvCount, "", 0); render(mxSection, mxTrack, mxCount, "", 0); return; }
    searchPrimeVideo(q, my);
    searchMxPlayer(q, my);
  }

  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { run(input.value); }, 320);
  });

  try {
    var q0 = new URL(window.location.href).searchParams.get("q") || "";
    if (q0) run(q0);
  } catch (e) {}
})();
