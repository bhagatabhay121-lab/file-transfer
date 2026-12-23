"use strict";
!function() {
    const t = "pa_resume_v1"
      , e = document.getElementById("cwRow")
      , n = document.getElementById("cwTrack");
    if (!e || !n)
        return;
    function a(t) {
        return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    }
    const r = t => String(t).padStart(2, "0");
    function s() {
        const t = e.querySelector("[data-cw-prev]")
          , a = e.querySelector("[data-cw-next]")
          , r = n.scrollWidth - n.clientWidth - 2;
        t && (t.hidden = n.scrollLeft <= 2),
        a && (a.hidden = n.scrollLeft >= r)
    }
    function i() {
        const i = function() {
            const e = []
              , n = new Set;
            return function() {
                try {
                    const e = JSON.parse(localStorage.getItem(t) || "null");
                    return (Array.isArray(e) ? e : e && Array.isArray(e.items) ? e.items : []).filter(t => t && "string" == typeof t.k)
                } catch (t) {
                    return []
                }
            }().sort( (t, e) => (e.at || 0) - (t.at || 0)).forEach(t => {
                if (e.length >= 10 || n.has(t.k) || !t.c || "object" != typeof t.c)
                    return;
                const a = t.c
                  , r = Number(t.t) || 0
                  , s = Number(t.d) || 0;
                let i;
                if (t.k.startsWith("s:"))
                    if (r > 0)
                        i = {
                            type: "series",
                            title: a.t,
                            img: a.i,
                            url: a.u,
                            s: t.s,
                            e: t.e,
                            ep_title: a.et,
                            t: r,
                            d: s,
                            next: !1
                        };
                    else {
                        if (!a.n || !a.n.u)
                            return;
                        i = {
                            type: "series",
                            title: a.t,
                            img: a.n.i || a.i,
                            url: a.n.u,
                            s: a.n.s,
                            e: a.n.e,
                            ep_title: a.n.et,
                            t: 0,
                            d: 0,
                            next: !0
                        }
                    }
                else {
                    if (!(r > 0))
                        return;
                    i = {
                        type: "movie",
                        title: a.t,
                        img: a.i,
                        url: a.u,
                        t: r,
                        d: s,
                        next: !1
                    }
                }
                i.title && "string" == typeof i.url && /^\/(watch|series)\//.test(i.url) && (n.add(t.k),
                i.k = t.k,
                e.push(i))
            }
            ),
            e
        }();
        n.innerHTML = i.map( (t, e) => function(t, e) {
            const n = !t.next && t.d > 0 ? Math.min(100, Math.max(2, t.t / t.d * 100)) : 0
              , s = /^https:\/\//i.test(t.img || "") ? `<img src="${a(t.img)}" alt="" width="780" height="439" loading="${e < 4 ? "eager" : "lazy"}" decoding="async">` : `<span class="cw-fallback">${a(String(t.title || "?").slice(0, 1))}</span>`
              , i = t.next ? "Next episode" : function(t, e) {
                const n = Math.max(0, Math.round(e - t));
                if (!(e > 0) || n <= 0)
                    return "";
                const a = Math.floor(n / 3600)
                  , r = Math.max(1, Math.round(n % 3600 / 60));
                return a ? `${a}h ${r}m left` : `${r}m left`
            }(t.t, t.d)
              , c = "series" === t.type ? `<b>S${r(t.s)}E${r(t.e)}</b>` : ""
              , l = c || i ? `<span class="cw-ep">${c}${c && i ? " · " : ""}${a(i)}</span>` : ""
              , o = [t.title, "series" === t.type && t.ep_title ? t.ep_title : ""].filter(Boolean).join(" — ");
            return `<article class="cw-card" style="--i:${e}">\n      <a class="cw-link" href="${a(t.url)}" title="${a(o)}" aria-label="${a(t.title)}${"series" === t.type ? ` S${r(t.s)}E${r(t.e)}` : ""}">\n        <span class="cw-thumb">${s}\n          <span class="cw-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>\n          ${t.next ? '<span class="cw-badge">Next</span>' : ""}\n          <span class="cw-bar" aria-hidden="true"><i style="width:${n.toFixed(1)}%"></i></span>\n        </span>\n        <span class="cw-meta">\n          <span class="cw-title">${a(t.title)}</span>\n          ${l}\n        </span>\n      </a>\n      <button type="button" class="cw-remove" data-cw-remove="${a(t.k)}" data-tip="Remove from row" aria-label="Remove ${a(t.title)} from Continue watching">\n        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>\n      </button>\n    </article>`
        }(t, e)).join(""),
        e.hidden = 0 === i.length,
        s()
    }
    n.addEventListener("click", a => {
        const r = a.target.closest("[data-cw-remove]");
        if (!r)
            return;
        a.preventDefault(),
        function(e) {
            try {
                const n = JSON.parse(localStorage.getItem(t) || "null")
                  , a = (Array.isArray(n) ? n : n && n.items || []).filter(t => t && t.k !== e);
                localStorage.setItem(t, JSON.stringify({
                    v: 1,
                    items: a
                }))
            } catch (t) {}
        }(r.dataset.cwRemove || "");
        const i = r.closest(".cw-card");
        i && i.remove(),
        n.querySelector(".cw-card") || (e.hidden = !0),
        s()
    }
    );
    const c = e.querySelector("[data-cw-clear]")
      , l = e.querySelector("[data-cw-confirm-box]");
    c && l && (c.addEventListener("click", () => {
        c.hidden = !0,
        l.hidden = !1
    }
    ),
    l.addEventListener("click", a => {
        const r = a.target.closest("[data-cw-confirm]");
        if (r) {
            if ("yes" === r.dataset.cwConfirm) {
                try {
                    const e = JSON.parse(localStorage.getItem(t) || "null")
                      , n = (Array.isArray(e) ? e : e && e.items || []).filter(t => t && "string" == typeof t.k && t.k.startsWith("c:"));
                    localStorage.setItem(t, JSON.stringify({
                        v: 1,
                        items: n
                    }))
                } catch (t) {}
                n.innerHTML = "",
                e.hidden = !0
            }
            l.hidden = !0,
            c.hidden = !1
        }
    }
    )),
    e.addEventListener("click", t => {
        const e = t.target.closest("[data-cw-prev],[data-cw-next]");
        if (!e)
            return;
        const a = e.hasAttribute("data-cw-next") ? 1 : -1;
        n.scrollBy({
            left: a * Math.max(240, .85 * n.clientWidth),
            behavior: "smooth"
        })
    }
    ),
    n.addEventListener("scroll", s, {
        passive: !0
    }),
    window.addEventListener("resize", s),
    window.addEventListener("pageshow", t => {
        t.persisted && i()
    }
    ),
    i()
}();
