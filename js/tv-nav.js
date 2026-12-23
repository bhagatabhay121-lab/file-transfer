!function() {
    "use strict";
    var e = document
      , t = e.documentElement
      , r = navigator.userAgent || ""
      , n = {
        10009: 1,
        461: 1,
        23: 1,
        415: 1,
        19: 1,
        412: 1,
        417: 1,
        413: 1,
        10252: 1
    }
      , i = t.classList.contains("is-tv") || /Smart[- ]?TV|SMART-TV|HbbTV|NetCast|Web[0O]S|webOS|Tizen|Viera|BRAVIA|VIDAA|Hisense|AFT[A-Za-z0-9]|Fire ?TV|AmazonWebAppPlatform|Apple ?TV|tvOS|Android.?TV|Google.?TV|CrKey|Roku|PlayStation|Xbox|Vewd|Opera TV|MIBOX|MiBOX|MiTV|SHIELD|Chromecast/i.test(r) && !/iPhone|iPad|iPod/i.test(r);
    try {
        var o = new URLSearchParams(location.search).get("tv");
        "1" === o ? localStorage.setItem("pa_tv", "1") : "0" === o && localStorage.removeItem("pa_tv"),
        "1" === localStorage.getItem("pa_tv") && (i = !0)
    } catch (e) {}
    function l() {
        window.__PA_TVNAV__ || (window.__PA_TVNAV__ = !0,
        t.classList.add("tv-nav"))
    }
    function a(t) {
        if (t.disabled || t.hidden || t.tabIndex < 0)
            return !1;
        if (t.closest("[hidden], [inert], .skip-link, .ps-sheet:not(.open)"))
            return !1;
        var r = t.getBoundingClientRect();
        if (r.width < 2 || r.height < 2)
            return !1;
        if (r.right < 0 && 0 === window.scrollX)
            return !1;
        var n = getComputedStyle(t);
        if ("hidden" === n.visibility || "none" === n.display)
            return !1;
        for (var i = t.parentElement; i && i !== e.body; i = i.parentElement) {
            var o = getComputedStyle(i);
            if ("none" === o.display || "hidden" === o.visibility)
                return !1;
            if ("0" === o.opacity && !i.classList.contains("controls") && !i.closest(".player"))
                return !1;
            var l = o.overflowX + " " + o.overflowY;
            if (/hidden|clip/.test(l) && !/auto|scroll/.test(l)) {
                var a = i.getBoundingClientRect();
                if (r.bottom <= a.top + 1 || r.top >= a.bottom - 1 || r.right <= a.left + 1 || r.left >= a.right - 1)
                    return !1
            }
        }
        return !0
    }
    function c(e, t) {
        for (var r = e.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'), n = [], i = 0; i < r.length; i++)
            r[i] !== t && a(r[i]) && n.push(r[i]);
        return n
    }
    function u(e, t, r) {
        for (var n = (e.left + e.right) / 2, i = (e.top + e.bottom) / 2, o = null, l = 1 / 0, a = 0; a < r.length; a++) {
            var c, u, s, f = r[a].getBoundingClientRect(), d = (f.left + f.right) / 2, p = (f.top + f.bottom) / 2;
            if ("down" === t || "up" === t) {
                if (c = "down" === t ? f.top - e.bottom : e.top - f.bottom,
                ("down" === t ? p <= i + 1 : p >= i - 1) || c < -e.height / 2)
                    continue;
                u = Math.max(0, f.left - e.right, e.left - f.right),
                s = Math.abs(d - n)
            } else {
                if (c = "right" === t ? f.left - e.right : e.left - f.right,
                ("right" === t ? d <= n + 1 : d >= n - 1) || c < -e.width / 2)
                    continue;
                u = Math.max(0, f.top - e.bottom, e.top - f.bottom),
                s = Math.abs(p - i)
            }
            var v = Math.max(0, c) + 3 * u + .15 * s;
            v < l && (l = v,
            o = r[a])
        }
        return o
    }
    function s(t, r) {
        if (!t)
            return !1;
        try {
            t.focus({
                preventScroll: !0
            })
        } catch (e) {
            t.focus()
        }
        if (!1 !== r)
            try {
                t.scrollIntoView({
                    block: "nearest",
                    inline: "nearest"
                });
                var n = t.getBoundingClientRect();
                n.top < 72 ? window.scrollBy(0, n.top - 72 - 12) : n.bottom > window.innerHeight - 12 && window.scrollBy(0, n.bottom - window.innerHeight + 24)
            } catch (e) {}
        return e.activeElement === t
    }
    function f(e) {
        return e && e.closest ? e.closest(".player") : null
    }
    function d(e) {
        var t = e.querySelector("#btnPlay");
        return t && a(t) ? t : c(e.querySelector(".controls") || e, null)[0] || null
    }
    function p(e) {
        try {
            e.dispatchEvent(new MouseEvent("mousemove",{
                bubbles: !0
            }))
        } catch (e) {}
    }
    i && l();
    var v = !1;
    window.addEventListener("keydown", function(r) {
        if (!window.__PA_TVNAV__) {
            if (!n[r.keyCode])
                return;
            l()
        }
        if (!(v || r.defaultPrevented || r.ctrlKey || r.metaKey || r.altKey)) {
            var i = function(e) {
                var t = e.key
                  , r = e.keyCode || e.which || 0;
                return "Up" === t || 38 === r ? "up" : "Down" === t || 40 === r ? "down" : "Left" === t || 37 === r ? "left" : "Right" === t || 39 === r ? "right" : "ArrowUp" === t ? "up" : "ArrowDown" === t ? "down" : "ArrowLeft" === t ? "left" : "ArrowRight" === t ? "right" : "GoBack" === t || "BrowserBack" === t || 10009 === r || 461 === r ? "back" : "Escape" === t || "Esc" === t ? "esc" : "Backspace" === t ? "backspace" : "MediaTrackNext" === t || 176 === r ? "nextTrack" : "MediaTrackPrevious" === t || 177 === r ? "prevTrack" : 23 === r ? "ok" : ""
            }(r);
            if (i) {
                var o = e.activeElement
                  , h = function(e) {
                    if (!e)
                        return !1;
                    var t = (e.tagName || "").toLowerCase();
                    if ("textarea" === t || "select" === t || e.isContentEditable)
                        return !0;
                    if ("input" !== t)
                        return !1;
                    var r = (e.type || "text").toLowerCase();
                    return !/^(button|submit|reset|checkbox|radio|range|color|file|image)$/.test(r)
                }(o);
                if ("ok" !== i)
                    if ("nextTrack" !== i && "prevTrack" !== i) {
                        if ("back" === i || "esc" === i || "backspace" === i)
                            return h && "back" !== i ? void ("esc" === i && o.blur()) : void (function() {
                                var t = e.querySelector(".ps-sheet.open");
                                if (t) {
                                    var r = t.querySelector(".ps-close");
                                    r && r.click();
                                    var n = e.getElementById("player");
                                    return n && s(n, !1),
                                    !0
                                }
                                var i = e.querySelector('[aria-modal="true"]:not([hidden])');
                                if (i && i.getBoundingClientRect().width > 0) {
                                    v = !0;
                                    try {
                                        e.dispatchEvent(new KeyboardEvent("keydown",{
                                            key: "Escape",
                                            bubbles: !0
                                        }))
                                    } finally {
                                        v = !1
                                    }
                                    return !0
                                }
                                var o = e.querySelector(".rail-open")
                                  , l = e.querySelector(".rail-close");
                                if (o && l && a(l))
                                    return l.click(),
                                    !0;
                                if (e.fullscreenElement || e.webkitFullscreenElement) {
                                    try {
                                        (e.exitFullscreen || e.webkitExitFullscreen).call(e)
                                    } catch (e) {}
                                    return !0
                                }
                                var c = e.activeElement
                                  , u = f(c);
                                return !(!u || c === u) && s(u, !1)
                            }() && r.preventDefault());
                        (!h || "left" !== i && "right" !== i) && void 0 !== function(r) {
                            var n = e.activeElement;
                            if (!n || n === e.body || n === t)
                                return function() {
                                    var t = e.getElementById("player");
                                    if (t && a(t))
                                        return s(t, !1);
                                    var r = e.querySelector(".pa-autonext:not([hidden]) button") || e.querySelector("main .poster-link, .poster-link, #epList .ep.is-on, main a[href]");
                                    return r && a(r) ? s(r) : s(c(e, null)[0] || null)
                                }();
                            var i = function() {
                                var t = e.fullscreenElement || e.webkitFullscreenElement
                                  , r = e.querySelector(".ps-sheet.open");
                                if (r && (!t || t.contains(r)))
                                    return r;
                                for (var n = e.querySelectorAll('[aria-modal="true"]'), i = 0; i < n.length; i++)
                                    if (!n[i].hidden && n[i].getBoundingClientRect().width > 0)
                                        return n[i];
                                return t || e
                            }();
                            if (i !== e && !i.contains(n))
                                return s(c(i, null)[0] || null, !1);
                            var o = f(n)
                              , l = n.getBoundingClientRect();
                            if (o && i === e.fullscreenElement && n === o)
                                return "down" === r ? (p(o),
                                s(d(o), !1)) : s(u(l, r, c(o, o)), !1);
                            if (o && n === o) {
                                if ("down" === r && (p(o),
                                s(d(o), !1)))
                                    return !0;
                                if ("up" === r) {
                                    var v = u(l, "up", c(o, o).filter(function(e) {
                                        return !e.closest(".controls")
                                    }));
                                    if (v)
                                        return p(o),
                                        s(v, !1)
                                }
                                return s(u(l, r, c(i, null).filter(function(e) {
                                    return !o.contains(e)
                                })))
                            }
                            if (o && i !== e.querySelector(".ps-sheet.open")) {
                                p(o);
                                var h = c(o, n);
                                if ("left" === r || "right" === r)
                                    return s(u(l, r, h), !1);
                                if ("up" === r) {
                                    var w = u(l, "up", h);
                                    if (n.closest(".controls"))
                                        return w && w.closest(".controls") ? s(w, !1) : s(o, !1);
                                    if (w)
                                        return s(w, !1);
                                    var g = c(i, null).filter(function(e) {
                                        return !o.contains(e)
                                    });
                                    return s(u(o.getBoundingClientRect(), "up", g))
                                }
                                var y = u(l, "down", h);
                                return y ? s(y, !1) : s(u(o.getBoundingClientRect(), "down", c(i, null).filter(function(e) {
                                    return !o.contains(e)
                                })))
                            }
                            var b = u(l, r, c(i, n));
                            if (!b && i === e && ("up" === r || "down" === r)) {
                                try {
                                    "up" === r ? window.scrollTo(0, 0) : window.scrollBy(0, Math.round(.4 * window.innerHeight))
                                } catch (e) {}
                                return !1
                            }
                            return s(b, i === e)
                        }(i) && r.preventDefault()
                    } else {
                        var w = e.querySelector("nextTrack" === i ? "#seriesEpNav a.ep-nav-next" : "#seriesEpNav a.ep-nav-btn:not(.ep-nav-next)");
                        w && (r.preventDefault(),
                        w.click())
                    }
                else
                    o && o !== e.body && !h && "function" == typeof o.click && (r.preventDefault(),
                    o.click())
            }
        }
    }, !1)
}();
