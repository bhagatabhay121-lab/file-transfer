"use strict";
!function() {
    const t = "p4u_watchlist";
    function e() {
        try {
            const e = JSON.parse(localStorage.getItem(t) || "[]");
            return Array.isArray(e) ? e.filter(t => t && "string" == typeof t.k && t.k && "string" == typeof t.u && "/" === t.u.charAt(0)) : []
        } catch (t) {
            return []
        }
    }
    function n(e) {
        try {
            return localStorage.setItem(t, JSON.stringify(e.slice(0, 30))),
            !0
        } catch (t) {
            return !1
        }
    }
    function a(t) {
        return e().some(e => e.k === t)
    }
    function s(t) {
        const a = e().filter(e => e.k !== t.k);
        a.unshift({
            k: String(t.k),
            type: "series" === t.type ? "series" : "movie",
            t: String(t.t || "Untitled").slice(0, 200),
            p: String(t.p || ""),
            y: String(t.y || ""),
            u: String(t.u || "/"),
            a: Date.now()
        });
        const s = a.length > 30 ? a[a.length - 1] : null
          , r = n(a);
        return {
            ok: r,
            dropped: r ? s : null
        }
    }
    function r(t) {
        return n(e().filter(e => e.k !== t))
    }
    function o() {
        try {
            return localStorage.removeItem(t),
            !0
        } catch (t) {
            return !1
        }
    }
    window.P4UWatchlist = {
        list: e,
        has: a,
        add: s,
        remove: r,
        clear: o,
        MAX: 30
    };
    let l = null
      , i = 0;
    function c(t) {
        l || (l = document.createElement("div"),
        l.className = "wl-toast",
        l.setAttribute("role", "status"),
        l.setAttribute("aria-live", "polite"),
        document.body.appendChild(l)),
        l.textContent = t,
        l.classList.add("is-on"),
        clearTimeout(i),
        i = setTimeout( () => l.classList.remove("is-on"), 2200)
    }
    function d() {
        document.querySelectorAll("[data-wl]").forEach(t => {
            const e = a(t.dataset.wlKey || "");
            t.classList.toggle("is-saved", e),
            t.setAttribute("aria-pressed", e ? "true" : "false");
            const n = e ? "Remove from watchlist" : "Save to watchlist";
            t.removeAttribute("title"),
            t.setAttribute("data-tip", n),
            t.setAttribute("aria-label", n)
        }
        )
    }
    function u(t) {
        return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    }
    function p() {
        const t = document.getElementById("wlTrack");
        if (!t)
            return;
        const n = e()
          , a = document.getElementById("wlCount")
          , s = document.getElementById("wlEmpty")
          , r = document.getElementById("wlClear");
        a && (a.textContent = n.length ? `${n.length} of 30` : ""),
        s && (s.hidden = n.length > 0),
        r && (r.hidden = 0 === n.length),
        t.hidden = 0 === n.length;
        const o = t.closest(".row");
        o && o.classList.remove("is-dimmed"),
        t.innerHTML = n.map( (t, e) => {
            const n = (a = t.p,
            /^https:\/\//i.test(a || "") && a ? `<img src="${u(t.p)}" alt="${u(t.t)}" width="342" height="513" loading="${e < 6 ? "eager" : "lazy"}" decoding="async">` : `<span class="poster-fallback">${u(String(t.t || "?").slice(0, 1))}</span>`);
            var a;
            const s = "series" === t.type ? "Series" : "Movie"
              , r = [t.y, s].filter(Boolean).join(" · ");
            return `<article class="poster-card wl-card" style="--i:${e}" data-k="${u(t.k)}">\n          <a class="poster-link" href="${u(t.u)}" aria-label="${u(t.t)}">\n            <span class="poster">${n}<span class="poster-badges"><span class="badge-chip ${"series" === t.type ? "badge-season" : "badge-lang"}">${s}</span></span></span>\n            <span class="poster-meta"><span class="poster-name">${u(t.t)}</span><span class="poster-sub">${u(r)}</span></span>\n          </a>\n          <button type="button" class="wl-remove" data-wl-remove="${u(t.k)}" title="Remove from watchlist" aria-label="Remove ${u(t.t)} from watchlist">\n            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>\n          </button>\n        </article>`
        }
        ).join("")
    }
    function m() {
        (function() {
            const t = document.querySelectorAll("[data-wl]");
            t.length && (function() {
                try {
                    return window.self !== window.top
                } catch (t) {
                    return !0
                }
            }() ? t.forEach(t => t.remove()) : (t.forEach(t => {
                t.hidden = !1,
                t.addEventListener("click", e => {
                    e.preventDefault(),
                    e.stopPropagation();
                    const n = t.dataset.wlKey || "";
                    if (n) {
                        if (a(n))
                            r(n),
                            c("Removed from watchlist");
                        else {
                            const e = s({
                                k: n,
                                type: t.dataset.wlType,
                                t: t.dataset.wlTitle,
                                p: t.dataset.wlPoster,
                                y: t.dataset.wlYear,
                                u: t.dataset.wlUrl || location.pathname
                            });
                            e.ok ? e.dropped ? c(`Saved · removed oldest: ${e.dropped.t} (max 30)`) : c("Saved to watchlist") : c("Couldn't save — browser storage is blocked")
                        }
                        d()
                    }
                }
                )
            }
            ),
            d()))
        }
        )(),
        function() {
            const t = document.getElementById("wlTrack");
            if (!t)
                return;
            t.addEventListener("click", t => {
                const e = t.target.closest("[data-wl-remove]");
                e && (t.preventDefault(),
                r(e.dataset.wlRemove || ""),
                p(),
                c("Removed from watchlist"))
            }
            );
            const e = document.getElementById("wlClear")
              , n = document.getElementById("wlConfirm");
            e && n && (e.addEventListener("click", () => {
                n.hidden = !1,
                e.hidden = !0
            }
            ),
            n.addEventListener("click", t => {
                const e = t.target.closest("[data-wl-confirm]");
                e && ("yes" === e.dataset.wlConfirm && (o(),
                c("Watchlist cleared")),
                n.hidden = !0,
                p())
            }
            )),
            p()
        }()
    }
    window.addEventListener("storage", e => {
        e.key !== t && null !== e.key || (d(),
        p())
    }
    ),
    window.addEventListener("pageshow", t => {
        t.persisted && (d(),
        p())
    }
    ),
    "loading" === document.readyState ? document.addEventListener("DOMContentLoaded", m) : m()
}();
