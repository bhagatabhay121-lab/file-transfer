/* Shared video player for the Prime Video and MX Player pages. */
(function () {
  "use strict";
  var P = {
    play: "M8 5v14l11-7z", pause: "M6 5h4v14H6zM14 5h4v14h-4z",
    back: "M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z", fwd: "M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z",
    vol: "M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z", mute: "M3 9v6h4l5 5V4L7 9zm12 0 6 6-1.4 1.4-6-6zm4.6 0L21 10.400l-6 6-1.400-1.400z",
    cc: "M3 5h18v14H3zm4 9h4v-2H9v1H8v-2h1v1h2v-2H7zm6 0h4v-2h-2v1h-1v-2h1v1h2v-2h-4z",
    audio: "M12 3a9 9 0 0 0-9 9v7a2 2 0 0 0 2 2h3v-8H5v-1a7 7 0 0 1 14 0v1h-3v8h3a2 2 0 0 0 2-2v-7a9 9 0 0 0-9-9z",
    hd: "M4 6h16v2H4zm0 5h10v2H4zm0 5h7v2H4z", fit: "M3 5h18v14H3zm2 2v10h14V7zm2 5 3-3v6zm10 0-3 3V9z",
    speed: "M12 4a10 10 0 0 0-8.700 15h17.400A10 10 0 0 0 12 4zm-1 11 6-7-4 9a1.500 1.500 0 0 1-2-2z",
    pip: "M3 5h18v14H3zm2 2v10h14V7zm7 5h6v4h-6z", full: "M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z",
    lock: "M7 10V8a5 5 0 0 1 10 0v2h2v11H5V10zm2 0h6V8a3 3 0 0 0-6 0z", next: "M5 5l10 7-10 7zm11 0h3v14h-3z"
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + P[n] + '"/></svg>'; }
  function btn(act, ic, label) { return '<button type="button" data-a="' + act + '" title="' + label + '" aria-label="' + label + '">' + icon(ic) + "</button>"; }
  function el(tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; }
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, c = s % 60; return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (c < 10 ? "0" : "") + c; }
  function get(k, d) { try { var v = localStorage.getItem("md_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem("md_" + k, JSON.stringify(v)); } catch (e) {} }
  function parseCues(text) {
    var out = [];
    text.replace(/\r/g, "").split(/\n\n+/).forEach(function (block) {
      var lines = block.split("\n"), i = lines.findIndex(function (l) { return l.indexOf("-->") >= 0; });
      if (i < 0) return;
      var t = lines[i].split("-->").map(function (x) {
        return x.trim().split(/\s+/)[0].replace(",", ".").split(":").reduce(function (a, b) { return a * 60 + parseFloat(b); }, 0);
      });
      out.push({ s: t[0], e: t[1], text: lines.slice(i + 1).join("\n").replace(/<[^>]+>|\{\\[^}]*\}/g, "") });
    });
    return out;
  }

  // Home page row. app is "pv" or "mx".
  function continueRow(host, app) {
    var list = get("cw", []).filter(function (x) { return x.app === app; });
    if (!list.length) return;
    var row = el("section", "mdp-cw", "<h2>Continue watching</h2><div></div>");
    list.forEach(function (x) {
      var card = el("div", "mdp-card", '<a><span><img alt=""><em><u></u></em></span><b></b><small></small></a><button type="button" aria-label="Remove">×</button>');
      card.querySelector("a").href = x.href;
      card.querySelector("img").src = x.image || "";
      card.querySelector("u").style.width = x.pos / x.dur * 100 + "%";
      card.querySelector("b").textContent = x.title;
      card.querySelector("small").textContent = Math.ceil((x.dur - x.pos) / 60) + " min left";
      card.querySelector("button").onclick = function () {
        set("cw", get("cw", []).filter(function (y) { return y.group !== x.group; }));
        set("pos_" + x.key, 0); card.remove();
        if (!row.lastChild.children.length) row.remove();
      };
      row.lastChild.appendChild(card);
    });
    host.prepend(row);
  }

  var sleepAt = 0; // outlives one player, so the timer carries over to the next episode

  // My List + history page. mine = saved entries, clearMine empties them.
  function library(host, app, mine, clearMine) {
    host.innerHTML = "";
    function section(name, list, empty, clear) {
      var s = el("section", "mdp-cw mdp-lib", "<h2></h2><div></div>");
      s.firstChild.textContent = name;
      list.forEach(function (x) {
        var c = el("div", "mdp-card", "<a><span><img alt=''></span><b></b></a>");
        c.querySelector("a").href = x.href; c.querySelector("img").src = x.image || ""; c.querySelector("b").textContent = x.title;
        s.lastChild.appendChild(c);
      });
      if (!list.length) s.appendChild(el("p", "", empty));
      else {
        var b = el("button", "mdp-clear", "Clear " + name.toLowerCase()), armed = false; b.type = "button";
        b.onclick = function () {
          if (!armed) { armed = true; b.textContent = "Tap again to clear"; return; }
          clear(); library(host, app, name === "My List" ? [] : mine, clearMine);
        };
        s.appendChild(b);
      }
      host.appendChild(s);
    }
    section("My List", mine, "Nothing saved yet. Add titles from their page.", clearMine);
    section("Watch history", get("hist", []).filter(function (x) { return x.app === app; }), "Videos you play show up here.", function () {
      set("hist", get("hist", []).filter(function (x) { return x.app !== app; }));
    });
  }

  window.MDPlayer = function (o) {
    var box = o.box, video = o.video, hls = null, dead = false, src = o.index, cues = [], subSel = "off", subReq = 0, hideT, saveT = 0, menuName = "", langDone = false;
    var FITS = [["contain", "Fit screen"], ["cover", "Zoom to fill"], ["fill", "Stretch"]];
    video.controls = false;
    box.classList.add("mdp");
    box.tabIndex = 0;
    var subs = el("div", "mdp-subs"), spin = el("div", "mdp-spin"), flash = el("div", "mdp-flash"), menu = el("div", "mdp-menu");
    var ui = el("div", "mdp-ui",
      '<div class="mdp-mid">' + btn("back", "back", "Back 10 seconds") + btn("play", "play", "Play or pause") + btn("fwd", "fwd", "Forward 10 seconds") + "</div>" +
      '<div class="mdp-bar"><input class="mdp-seek" type="range" min="0" max="1000" value="0" aria-label="Seek">' +
      '<div class="mdp-row">' + btn("play", "play", "Play or pause") + (o.onNext ? btn("next", "next", "Next episode") : "") + btn("mute", "vol", "Mute") +
      '<input class="mdp-vol" type="range" min="0" max="1" step="0.05" aria-label="Volume"><span class="mdp-time">0:00</span><i></i>' +
      btn("quality", "hd", "Quality") + btn("audio", "audio", "Audio language") + btn("cc", "cc", "Captions") + btn("speed", "speed", "Playback speed") +
      btn("fit", "fit", "Screen fit") + btn("pip", "pip", "Picture in picture") + btn("lock", "lock", "Lock controls") + btn("full", "full", "Full screen") + "</div></div>");
    var unlock = el("button", "mdp-unlock", icon("lock") + "Unlock"); unlock.type = "button";
    menu.hidden = true;
    [subs, spin, flash, ui, menu, unlock].forEach(function (n) { box.appendChild(n); });
    var seek = ui.querySelector(".mdp-seek"), time = ui.querySelector(".mdp-time"), vol = ui.querySelector(".mdp-vol");
    if (!document.pictureInPictureEnabled) ui.querySelector('[data-a="pip"]').hidden = true;

    function note(t) { flash.textContent = t; flash.classList.add("on"); clearTimeout(note.t); note.t = setTimeout(function () { flash.classList.remove("on"); }, 900); }
    function show() {
      box.classList.remove("idle"); clearTimeout(hideT);
      hideT = setTimeout(function () { if (!video.paused && menu.hidden) box.classList.add("idle"); }, 3000);
    }
    function toggle() { if (video.paused) video.play().catch(function () {}); else video.pause(); }
    function skip(d) { video.currentTime = Math.max(0, Math.min((video.duration || 1e9) - 0.5, video.currentTime + d)); note((d > 0 ? "+" : "") + d + "s"); }

    // ----- loading -----
    function load(i, at) {
      src = i; say("");
      if (hls) { hls.destroy(); hls = null; }
      var url = o.proxy(o.sources[i].url);
      function start() { if (at) video.currentTime = at; video.playbackRate = get("speed", 1); video.play().catch(show); }
      if (o.direct) {
        video.addEventListener("loadedmetadata", start, { once: true });
        video.src = url;
      } else if (window.Hls && Hls.isSupported()) {
        hls = new Hls({ maxBufferLength: 40 });
        hls.loadSource(url); hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, start);
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, preferLang);
        hls.on(Hls.Events.ERROR, function (e, d) {
          if (!d.fatal) return;
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR) return hls.recoverMediaError();
          if (i > 0) return load(i - 1, video.currentTime || at);
          say("Couldn't play this stream (" + (d.details || d.type) + "). Reload to try again.");
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url; video.addEventListener("loadedmetadata", function () { start(); preferLang(); }, { once: true });
      } else say("This browser can't play HLS video.");
    }
    function say(t) { o.msg.hidden = !t; o.msg.textContent = t || ""; }

    // ----- audio tracks -----
    function audios() {
      if (hls) return hls.audioTracks.map(function (t, i) { return { label: t.name || t.lang || "Track " + (i + 1), lang: t.lang || "", on: hls.audioTrack === i, pick: function () { hls.audioTrack = i; } }; });
      return Array.from(video.audioTracks || []).map(function (t, i) { return { label: t.label || t.language || "Track " + (i + 1), lang: t.language, on: t.enabled, pick: function () { Array.from(video.audioTracks).forEach(function (x) { x.enabled = x === t; }); } }; });
    }
    function preferLang() {
      var want = [get("audio", ""), o.lang, o.langName].filter(Boolean).map(function (x) { return String(x).toLowerCase(); });
      if (langDone && !get("audio", "")) return;
      var list = audios();
      for (var w = 0; w < want.length; w++) {
        var hit = list.find(function (t) { return t.lang.toLowerCase() === want[w] || t.label.toLowerCase() === want[w]; });
        if (hit) { if (!hit.on) hit.pick(); break; }
      }
      langDone = list.length > 0;
    }

    // ----- captions: files from the API plus any inside the stream -----
    function captions() {
      var list = [{ id: "off", label: "Off" }];
      o.subtitles.forEach(function (t, i) { list.push({ id: "x" + i, label: t.label }); });
      if (hls) hls.subtitleTracks.forEach(function (t, i) { list.push({ id: "h" + i, label: (t.name || t.lang || "Track " + (i + 1)) + " (stream)" }); });
      return list;
    }
    function setCaption(id) {
      var req = ++subReq; subSel = id; cues = []; delay = 0; subs.textContent = "";
      if (hls) { hls.subtitleDisplay = id[0] === "h"; hls.subtitleTrack = id[0] === "h" ? +id.slice(1) : -1; }
      if (id[0] !== "x") return;
      fetch(o.proxy(o.subtitles[+id.slice(1)].url))
        .then(function (r) { if (!r.ok) throw new Error(); return r.text(); })
        .then(function (t) { if (req === subReq) { cues = parseCues(t); note(cues.length ? "Captions on" : "Caption file is empty"); } })
        .catch(function () { if (req === subReq) note("Couldn't load captions"); });
    }

    var delay = 0; // seconds; positive shows captions later
    function drawCue() {
      var t = video.currentTime - delay;
      var c = cues.filter(function (q) { return t >= q.s && t <= q.e; }).map(function (q) { return q.text; }).join("\n");
      if (subs.dataset.text === c) return;
      subs.dataset.text = c; subs.textContent = "";
      if (c) subs.appendChild(el("span", "")).textContent = c;
    }
    function style() { box.dataset.cc = get("color", "white"); box.dataset.ccbg = get("bg", "none"); }
    function shift(d) { delay = d ? delay + d : 0; drawCue(); note("Caption delay " + (delay > 0 ? "+" : "") + delay + "s"); }

    // ----- menus -----
    function openMenu(name) {
      if (menuName === name && !menu.hidden) { menu.hidden = true; return; }
      var title, items = [], empty = "";
      if (name === "quality") {
        title = "Quality";
        o.sources.forEach(function (s, i) { items.push([s.label, i === src && (!hls || hls.autoLevelEnabled), function () { load(i, video.currentTime); }]); });
        if (hls && hls.levels.length > 1) hls.levels.forEach(function (l, i) {
          items.push([l.height ? l.height + "p" : Math.round(l.bitrate / 1000) + " kbps", !hls.autoLevelEnabled && hls.currentLevel === i, function () { hls.currentLevel = i; }]);
        });
      } else if (name === "audio") {
        title = "Audio language";
        items = audios().map(function (t) { return [t.label, t.on, function () { t.pick(); set("audio", t.lang || t.label); }]; });
        if (items.length < 2) empty = "This stream has only one audio track.";
      } else if (name === "cc") {
        title = "Captions";
        items = captions().map(function (c) { return [c.label, subSel === c.id, function () { setCaption(c.id); }]; });
        if (items.length === 1) empty = "No captions came with this stream.";
        else [["Small text", 0.8], ["Medium text", 1], ["Large text", 1.4]].forEach(function (z) {
          items.push([z[0], get("size", 1) === z[1], function () { set("size", z[1]); box.style.setProperty("--sub", z[1]); }]);
        });
        if (items.length > 1 && !empty) {
          [["White text", "white"], ["Yellow text", "yellow"], ["Cyan text", "cyan"]].forEach(function (c) {
            items.push([c[0], get("color", "white") === c[1], function () { set("color", c[1]); style(); }]);
          });
          [["No background", "none"], ["Dim background", "dim"], ["Black background", "solid"]].forEach(function (c) {
            items.push([c[0], get("bg", "none") === c[1], function () { set("bg", c[1]); style(); }]);
          });
          if (subSel[0] === "x") items.push(["Show 0.5s earlier", false, function () { shift(-0.5); }, true],
            ["Show 0.5s later", false, function () { shift(0.5); }, true], ["Reset delay (" + delay + "s)", false, function () { shift(0); }, true]);
        }
      } else if (name === "speed") {
        title = "Speed and sleep timer";
        items = [0.5, 0.75, 1, 1.25, 1.5, 2].map(function (r) { return [r + "x", video.playbackRate === r, function () { video.playbackRate = r; set("speed", r); }]; });
        var mins = sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) : 0;
        [15, 30, 60].forEach(function (m) { items.push(["Sleep in " + m + " min", false, function () { sleepAt = Date.now() + m * 60000; sleepEnd = false; note("Pausing in " + m + " min"); }]); });
        items.push(["Sleep at end of video", sleepEnd, function () { sleepEnd = true; sleepAt = 0; stopCount(); note("Will stop at the end"); }]);
        if (mins || sleepEnd) items.push([mins ? "Turn off timer (" + mins + " min left)" : "Turn off timer", false, function () { sleepAt = 0; sleepEnd = false; note("Sleep timer off"); }]);
        if (introKey) {
          items.push(["Set intro end here", false, function () { set(introKey, Math.floor(video.currentTime)); note("Intro end saved for this show"); }]);
          if (get(introKey, 0)) items.push(["Clear intro", false, function () { set(introKey, 0); skipBtn.hidden = true; }]);
        }
      } else {
        title = "Screen fit";
        items = FITS.map(function (f) { return [f[1], (video.style.objectFit || "contain") === f[0], function () { video.style.objectFit = f[0]; set("fit", f[0]); }]; });
      }
      menuName = name; menu.innerHTML = "<h4>" + title + "</h4>";
      items.forEach(function (it) {
        var b = el("button", it[1] ? "on" : ""); b.type = "button"; b.textContent = it[0];
        b.onclick = function (ev) {
          ev.stopPropagation(); it[2](); menu.hidden = true;
          if (it[3]) { var y = menu.scrollTop; openMenu(name); menu.scrollTop = y; } else show();
        };
        menu.appendChild(b);
      });
      if (empty) menu.appendChild(el("p", "", empty));
      menu.hidden = false; show();
    }

    // ----- full screen (with a fallback for iPhone) -----
    function full() {
      if (document.fullscreenElement) return document.exitFullscreen();
      if (box.requestFullscreen) box.requestFullscreen().then(function () { if (screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(function () {}); }).catch(function () {});
      else box.classList.toggle("mdp-full");
    }
    var acts = {
      play: toggle, back: function () { skip(-10); }, fwd: function () { skip(10); }, next: o.onNext, full: full,
      mute: function () { video.muted = !video.muted; },
      pip: function () { (document.pictureInPictureElement ? document.exitPictureInPicture() : video.requestPictureInPicture()).catch(function () { note("Picture in picture unavailable"); }); },
      lock: function () { menu.hidden = true; box.classList.add("locked"); }
    };
    ["quality", "audio", "cc", "speed", "fit"].forEach(function (n) { acts[n] = function () { openMenu(n); }; });
    ui.addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (b) { acts[b.dataset.a](); show(); } });
    unlock.onclick = function () { box.classList.remove("locked"); show(); };

    var lastTap = 0;
    // ----- gestures: hold for 2x; in full screen, swipe right side = volume, left side = brightness -----
    var g = null, gestured = false, holdT, rate = 0, bright = 1;
    function isFull() { return document.fullscreenElement === box || box.classList.contains("mdp-full"); }
    function release() { clearTimeout(holdT); if (rate) { video.playbackRate = rate; rate = 0; } g = null; }
    ui.addEventListener("pointerdown", function (e) {
      release(); gestured = false;
      if (e.target !== ui || e.pointerType === "mouse") return;
      var r = box.getBoundingClientRect();
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, h: r.height, right: e.clientX - r.left > r.width / 2, start: null };
      holdT = setTimeout(function () {
        if (video.paused) return;
        gestured = true; rate = video.playbackRate; video.playbackRate = 2; note("2x speed");
      }, 500);
    });
    ui.addEventListener("pointermove", function (e) {
      if (!g || e.pointerId !== g.id || rate) return;
      var dx = e.clientX - g.x, dy = g.y - e.clientY;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) clearTimeout(holdT);
      if (!isFull()) return;
      if (g.start === null) {
        if (Math.abs(dy) < 15 || Math.abs(dy) < Math.abs(dx)) return;
        gestured = true; g.start = g.right ? (video.muted ? 0 : video.volume) : bright;
      }
      var v = Math.max(g.right ? 0 : 0.2, Math.min(1, g.start + dy / g.h));
      if (g.right) { video.muted = false; video.volume = v; } else { bright = v; video.style.filter = "brightness(" + v + ")"; }
      note((g.right ? "Volume " : "Brightness ") + Math.round(v * 100) + "%");
    });
    ui.addEventListener("pointerup", release);
    ui.addEventListener("pointercancel", release);
    box.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    ui.addEventListener("pointerup", function (e) {
      if (e.target !== ui || gestured) return;
      if (!menu.hidden) { menu.hidden = true; return; }
      var now = Date.now(), r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (now - lastTap < 300) { if (x < 0.35) skip(-10); else if (x > 0.65) skip(10); else full(); lastTap = 0; return; }
      lastTap = now;
      if (e.pointerType === "mouse") toggle(); else if (!box.classList.contains("idle") && !video.paused) return box.classList.add("idle");
      show();
    });
    box.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") show(); });
    box.addEventListener("keydown", function (e) {
      if (box.classList.contains("locked") || e.target.tagName === "INPUT") return;
      var k = e.key.toLowerCase(), map = { " ": "play", k: "play", arrowleft: "back", arrowright: "fwd", m: "mute", f: "full", c: "cc" };
      if (map[k]) { e.preventDefault(); acts[map[k]](); show(); }
    });
    seek.oninput = function () { if (video.duration) video.currentTime = seek.value / 1000 * video.duration; show(); };
    vol.oninput = function () { video.volume = +vol.value; video.muted = false; };

    function icons() {
      ui.querySelectorAll('[data-a="play"]').forEach(function (b) { b.innerHTML = icon(video.paused ? "play" : "pause"); });
      ui.querySelector('[data-a="mute"]').innerHTML = icon(video.muted || !video.volume ? "mute" : "vol");
      vol.value = video.muted ? 0 : video.volume;
    }
    video.addEventListener("play", function () { icons(); show(); });
    video.addEventListener("pause", function () { icons(); show(); });
    video.addEventListener("volumechange", icons);
    video.addEventListener("waiting", function () { box.classList.add("busy"); });
    ["playing", "canplay", "pause"].forEach(function (n) { video.addEventListener(n, function () { box.classList.remove("busy"); }); });
    video.addEventListener("ended", function () { set("pos_" + o.key, 0); if (sleepEnd) { sleepEnd = false; note("Sleep timer: stopped"); } else if (o.onNext) countdown(); });
    var sleepEnd = false;
    var sleepT = setInterval(function () {
      if (!sleepAt || Date.now() < sleepAt) return;
      sleepAt = 0; stopCount(); video.pause(); note("Sleep timer: paused"); show();
    }, 1000);
    // ----- next episode countdown -----
    var upNext = el("div", "mdp-next", '<p></p><button type="button">Play now</button><button type="button">Cancel</button>'), count = 0;
    function stopCount() { clearInterval(count); upNext.hidden = true; }
    function countdown() {
      var left = 10, p = upNext.firstChild;
      stopCount(); upNext.hidden = false; p.textContent = "Next episode in " + left + "s";
      count = setInterval(function () { if (--left <= 0) { stopCount(); o.onNext(); } else p.textContent = "Next episode in " + left + "s"; }, 1000);
    }
    upNext.children[1].onclick = function () { stopCount(); o.onNext(); };
    upNext.children[2].onclick = stopCount;
    upNext.hidden = true; box.appendChild(upNext);
    video.addEventListener("play", stopCount);
    video.addEventListener("seeking", stopCount);

    // ----- skip intro: you mark where it ends, once per show -----
    var introKey = o.onNext && o.info ? "intro_" + o.info.group : "";
    var skipBtn = el("button", "mdp-skip", "Skip intro"); skipBtn.type = "button"; skipBtn.hidden = true; box.appendChild(skipBtn);
    skipBtn.onclick = function () { video.currentTime = get(introKey, 0); };
    video.addEventListener("timeupdate", function () {
      var end = introKey ? get(introKey, 0) : 0, t = video.currentTime;
      skipBtn.hidden = !(end && t < end - 1 && t > end - 90);
    });
    video.addEventListener("timeupdate", function () {
      var d = video.duration || 0, t = video.currentTime, p = d ? t / d * 100 : 0;
      var b = video.buffered.length ? video.buffered.end(video.buffered.length - 1) / (d || 1) * 100 : 0;
      seek.value = p * 10;
      seek.style.background = "linear-gradient(90deg,var(--acc) " + p + "%,#ffffff80 " + p + "%,#ffffff80 " + b + "%,#ffffff30 " + b + "%)";
      time.textContent = fmt(t) + " / " + fmt(d);
      drawCue();
      if (d > 60 && Math.abs(t - saveT) > 5) { saveT = t; set("pos_" + o.key, t < d * 0.95 ? Math.floor(t) : 0); remember(t, d); }
    });

    // one entry per movie or show, newest first; finished videos drop off
    function remember(t, d) {
      if (!o.info) return;
      var list = get("cw", []).filter(function (x) { return x.group !== o.info.group; });
      if (t < d * 0.95) list.unshift({ group: o.info.group, key: o.key, app: o.key.split("_")[0], href: o.info.href, title: o.info.title, image: o.info.image, pos: t, dur: d });
      set("cw", list.slice(0, 30));
      var h = get("hist", []).filter(function (x) { return x.group !== o.info.group; });
      h.unshift({ group: o.info.group, app: o.key.split("_")[0], href: o.info.href, title: o.info.title, image: o.info.image });
      set("hist", h.slice(0, 100));
    }

    video.style.objectFit = get("fit", "contain");
    box.style.setProperty("--sub", get("size", 1));
    style();
    icons(); show();
    load(src, get("pos_" + o.key, 0));
    return { caption: function (i) { setCaption("x" + i); }, destroy: function () { if (dead) return; dead = true; clearInterval(sleepT); release(); video.style.filter = ""; clearTimeout(hideT); stopCount(); if (document.fullscreenElement === box) document.exitFullscreen(); video.pause(); if (hls) hls.destroy(); hls = null; } };
  };
  window.MDPlayer.continueRow = continueRow;
  window.MDPlayer.library = library;
  window.MDPlayer.store = { get: get, set: set };
})();
