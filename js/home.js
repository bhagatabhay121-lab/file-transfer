!function() {
    "use strict";
    const e = (e, t=document) => t.querySelector(e)
      , t = (e, t=document) => Array.from(t.querySelectorAll(e))
      , a = e("#sidebar")
      , n = e("#sidebarBackdrop")
      , s = e("#menuBtn")
      , i = e("#sideExpand")
      , r = "pa.sidebar.expanded";
    function o(e) {
        document.body.classList.toggle("sidebar-open", e),
        s && s.setAttribute("aria-expanded", e ? "true" : "false"),
        n && (n.hidden = !e)
    }
    function c(t, a) {
        const n = e(".side-fold", t)
          , s = e(".side-list", t);
        t.classList.toggle("is-collapsed", !a),
        n && n.setAttribute("aria-expanded", a ? "true" : "false"),
        s && (s.hidden = !a)
    }
    function d(n) {
        if (document.body.classList.toggle("sidebar-expanded", n),
        i) {
            i.setAttribute("aria-expanded", n ? "true" : "false"),
            i.title = n ? "Collapse menu" : "Expand menu";
            const t = e(".side-expand-label", i);
            t && (t.textContent = n ? "Collapse" : "Expand")
        }
        n || t("[data-side-fold]", a).forEach(e => c(e, !1));
        try {
            localStorage.setItem(r, n ? "1" : "0")
        } catch (e) {}
    }
    s?.addEventListener("click", () => {
        o(!document.body.classList.contains("sidebar-open"))
    }
    ),
    n?.addEventListener("click", () => o(!1)),
    i?.addEventListener("click", () => {
        if (window.matchMedia("(max-width: 960px)").matches)
            return o(!1);
        d(!document.body.classList.contains("sidebar-expanded"))
    }
    ),
    t(".side-link, .side-item", a).forEach(e => {
        e.addEventListener("click", () => {
            window.matchMedia("(max-width: 960px)").matches && o(!1)
        }
        )
    }
    ),
    window.matchMedia("(max-width: 960px)").addEventListener("change", e => {
        e.matches || o(!1)
    }
    );
    try {
        "1" === localStorage.getItem(r) && d(!0)
    } catch (e) {}
    t("[data-side-fold]", a).forEach(t => {
        const a = e(".side-fold", t)
          , n = e(".side-list", t);
        a && n && a.addEventListener("click", () => {
            const e = t.classList.contains("is-collapsed");
            c(t, e)
        }
        )
    }
    );
    const l = t(".hero-slide")
      , g = t(".hero-dot");
    let p = Math.max(0, l.findIndex(e => e.classList.contains("is-active")))
      , h = 0;
    function u(e) {
        if (!l.length)
            return;
        const t = (e % l.length + l.length) % l.length;
        t === p && l[t]?.classList.contains("is-active") || (p = t,
        l.forEach( (e, t) => {
            const a = t === p;
            e.classList.toggle("is-active", a),
            e.removeAttribute("hidden"),
            e.setAttribute("aria-hidden", a ? "false" : "true")
        }
        ),
        g.forEach( (e, t) => e.classList.toggle("is-active", t === p)))
    }
    function m(e) {
        u(p + e),
        f()
    }
    function f() {
        clearInterval(h),
        l.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches || (h = window.setInterval( () => u(p + 1), 8e3))
    }
    e("#heroPrev")?.addEventListener("click", () => m(-1)),
    e("#heroNext")?.addEventListener("click", () => m(1)),
    g.forEach(e => e.addEventListener("click", () => {
        u(+e.dataset.heroTo || 0),
        f()
    }
    )),
    l.forEach( (e, t) => {
        e.removeAttribute("hidden"),
        e.classList.toggle("is-active", t === p),
        e.setAttribute("aria-hidden", t === p ? "false" : "true")
    }
    ),
    f();
    const b = e("#hero");
    b && l.length > 1 && "IntersectionObserver" in window && (new IntersectionObserver( ([e]) => {
        e && (e.isIntersecting && !document.hidden ? f() : clearInterval(h))
    }
    ,{
        threshold: .15
    }).observe(b),
    document.addEventListener("visibilitychange", () => {
        document.hidden ? clearInterval(h) : b.getBoundingClientRect().bottom > 0 && f()
    }
    ));
    const w = e("#searchInput")
      , v = e("#searchClear")
      , L = e("#emptyFilter")
      , $ = e("#catalogBrowse")
      , y = e("#catalogNote")
      , x = e("#searchHits")
      , E = e("#searchHitsTrack")
      , A = e("#searchHitsCount")
      , T = e("#searchHitsEmpty")
      , k = t(".poster-card")
      , C = t(".row", $ || document);
    let S = null
      , I = 0
      , M = "";
    const _ = {}
      , P = {};
    function N(e) {
        return String(e ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    }
    function U() {
        if (!v || !w)
            return;
        const e = (w.value || "").length > 0;
        v.hidden = !e,
        v.classList.toggle("is-visible", e)
    }
    function H(e) {
        x && (x.hidden = !e),
        $ && ($.hidden = !!e),
        y && (y.hidden = !!e),
        !e && L && (L.hidden = !0)
    }
    function j() {
        let e = 0;
        ($ ? t(".poster-card", $) : k).forEach(t => {
            t.classList.remove("is-hidden"),
            e += 1
        }
        ),
        C.forEach(e => {
            if ("searchHits" === e.id)
                return;
            const a = t(".poster-card:not(.is-hidden)", e).length > 0;
            e.classList.toggle("is-dimmed", !a),
            e.hidden = !1
        }
        ),
        L && (L.hidden = e > 0 || !!M)
    }
    t(".lang-link[data-filter-lang]").forEach(e => {
        const t = (e.dataset.filterLang || "").toLowerCase()
          , a = (e.querySelector("span")?.textContent || t).trim();
        t && (_[t] = a)
    }
    ),
    t(".filter-pill[data-filter-lang]").forEach(e => {
        const t = (e.dataset.filterLang || "").toLowerCase();
        t && !_[t] && (_[t] = (e.textContent || t).trim())
    }
    ),
    t(".industry-link[data-filter-industry]").forEach(e => {
        const t = (e.dataset.filterIndustry || "").toLowerCase()
          , a = (e.querySelector("span")?.textContent || t).trim();
        t && (P[t] = a)
    }
    ),
    t(".filter-pill[data-filter-industry]").forEach(e => {
        const t = (e.dataset.filterIndustry || "").toLowerCase();
        t && !P[t] && (P[t] = (e.textContent || t).trim())
    }
    );
    const q = e("#searchPager");
    function R(e, t) {
        if (!q)
            return;
        if (!(t > 1))
            return q.hidden = !0,
            void (q.innerHTML = "");
        const a = (e, t, a, n) => t ? `<button type="button" class="${a}" data-search-page="${t}"${n ? ` aria-label="${n} page"` : ""}>${e}</button>` : `<span class="${a} is-disabled" aria-disabled="true">${e}</span>`
          , n = []
          , s = Math.max(1, e - 2)
          , i = Math.min(t, e + 2);
        s > 1 && (n.push(a("1", 1, "pager-num")),
        s > 2 && n.push('<span class="pager-gap" aria-hidden="true">…</span>'));
        for (let t = s; t <= i; t++)
            n.push(t === e ? `<span class="pager-num is-current" aria-current="page">${t}</span>` : a(String(t), t, "pager-num"));
        i < t && (i < t - 1 && n.push('<span class="pager-gap" aria-hidden="true">…</span>'),
        n.push(a(String(t), t, "pager-num"))),
        q.innerHTML = a("Previous", e > 1 ? e - 1 : 0, "pager-btn", "Previous") + `<ol class="pager-pages">${n.map(e => `<li>${e}</li>`).join("")}</ol>` + a("Next", e < t ? e + 1 : 0, "pager-btn", "Next"),
        q.hidden = !1
    }
    async function B(t, a=1) {
        const n = ++I;
        if (M = t,
        U(),
        function(t) {
            const a = e("#hero");
            a && (a.classList.toggle("is-search-hidden", t),
            a.setAttribute("aria-hidden", t ? "true" : "false"),
            t ? clearInterval(h) : l.length > 1 && !document.hidden && f())
        }("" !== t),
        function(e, t=1) {
            try {
                const a = new URL(window.location.href)
                  , n = a.searchParams.has("q");
                e ? a.searchParams.set("q", e) : a.searchParams.delete("q"),
                e && t > 1 ? a.searchParams.set("page", String(t)) : (e || n) && a.searchParams.delete("page");
                const s = a.pathname + a.search + a.hash;
                s !== window.location.pathname + window.location.search + window.location.hash && history.replaceState(null, "", s)
            } catch (e) {}
        }(t, a),
        !t)
            return S && (S.abort(),
            S = null),
            H(!1),
            R(1, 0),
            E && (E.innerHTML = ""),
            T && (T.hidden = !0),
            void j();
        H(!0),
        A && (A.textContent = "Searching…"),
        T && (T.hidden = !0),
        L && (L.hidden = !0),
        S && S.abort(),
        S = new AbortController;
        try {
            const e = new URLSearchParams;
            e.set("q", t),
            e.set("per_page", "30"),
            e.set("page", String(a));
            try {
                const t = new URL(window.location.href).searchParams
                  , a = (t.get("lang") || t.get("language") || "").trim()
                  , n = (t.get("genre") || "").trim()
                  , s = (t.get("industry") || "").trim()
                  , i = (t.get("tag") || "").trim()
                  , r = (t.get("type") || "").trim();
                a && e.set("lang", a),
                n && e.set("genre", n),
                s && e.set("industry", s),
                i && e.set("tag", i),
                r && e.set("type", r)
            } catch (e) {}
            const s = await fetch(`/api/search.php?${e.toString()}`, {
                signal: S.signal,
                headers: {
                    Accept: "application/json"
                },
                credentials: "same-origin",
                cache: "no-store"
            })
              , i = await s.json().catch( () => { throw new Error("Search API returned HTML, not JSON. Start the site with: node server.js") } );
            if (n !== I)
                return;
            if (!s.ok || !i.ok)
                throw new Error(i.error || "Search failed");
            const r = Array.isArray(i.items) ? i.items : [];
            if (!r.length && a > 1 && Number(i.pages) >= 1 && a > Number(i.pages))
                return B(t, Number(i.pages));
            if (A) {
                const e = i.found ?? r.length;
                A.textContent = 1 === e ? "1 title" : `${e} title${1 === e ? "" : "s"}`
            }
            E && (E.innerHTML = r.map( (e, t) => function(e, t) {
                const a = Array.isArray(e.langs) ? e.langs : []
                  , n = a.join(" · ")
                  , s = Array.isArray(e.genre_slugs) ? e.genre_slugs : []
                  , i = e.poster_sm || e.poster || e.poster_url || ""
                  , r = e.poster || i
                  , o = e.year || ""
                  , c = e.runtime || ""
                  , d = e.watch || (e.imdb || e.imdb_id ? `/watch/${e.imdb || e.imdb_id}` : "#")
                  , l = e.title || "Untitled"
                  , g = [l, ...e.genre_names || [], ...a, o].join(" ").toLowerCase();
                let p = `<span class="poster-fallback">${N(l.slice(0, 1))}</span>`;
                if (i) {
                    const e = r && r !== i ? ` srcset="${N(i)} 342w, ${N(r)} 500w" sizes="(max-width: 380px) 46vw, (max-width: 640px) 31vw, (max-width: 960px) 23vw, calc((100vw - 140px) / 6)"` : "";
                    p = `<img src="${N(i)}"${e} alt="${N(l)}" width="342" height="513" loading="${t < 6 ? "eager" : "lazy"}" decoding="async">`
                }
                let h = "";
                e.has_imax && (h = '<span class="badge-imax" title="IMAX" aria-label="IMAX"><svg viewBox="0 0 980 190" aria-hidden="true" focusable="false"><polygon points="0 189.44 59.759 189.44 59.759 0.573 0 0.573"/><polygon points="277.01 189.29 343.84 52.836 354.71 52.836 354.7 189.45 408.06 189.45 408.06 0.573 311.94 0.573 254.98 113.51 197.48 0.723 101.79 1.021 101.65 189.45 154.9 189.45 154.97 52.836 165.65 52.836 232.45 189.29"/><path d="m514.56 0.573-95.994 188.88h63.844l16.703-32.123h119.29l16.273 32.123h63.998l-96.046-188.88h-88.069zm47.089 42.935h-5.876l-36.339 71.533h78.149z"/><polygon points="779.99 189.45 840.14 121.2 899.62 189.45 978.43 189.45 889.55 89.133 963.98 0.573 891.13 0.573 839.64 61.938 789.63 0.573 715.46 0.573 790.32 89.218 700.93 189.45"/></svg></span>');
                const u = e.age_rating ? String(e.age_rating) : ""
                  , m = u ? `<span class="${N(function(e) {
                    const t = String(e || "").toUpperCase().trim();
                    if (!t)
                        return "badge-age";
                    const a = t.replace(/[^A-Z0-9+]/g, "");
                    let n = "teen";
                    return /^(NR|NOTRATED|UNRATED)$/.test(a) ? n = "nr" : /^(A|R|NC17|18\+?|M18|X|TVMA|ADULT)$/.test(a) || a.includes("ADULT") ? n = "adult" : /^(UA16\+?|15|16|17)$/.test(a) || /\b(15|16|17)\+?\b/.test(t) ? n = "mature" : /^(UA13\+?|UA|PG13|TV14|12|12A|13|14)$/.test(a) || /\b(13|14)\+?\b/.test(t) ? n = "teen" : /^(UA7\+?|PG|TVPG|TVY7|7)$/.test(a) || /\b7\+?\b/.test(t) ? n = "kids" : /^(U|G|TVY|TVG|ALL|0)$/.test(a) && (n = "all"),
                    `badge-age badge-age--${n}`
                }(u))}" title="Age rating ${N(u)}" aria-label="Age rating ${N(u)}">${N(u)}</span>` : ""
                  , f = e.series_badge ? String(e.series_badge) : ""
                  , b = f ? `<span class="badge-chip ${e.series_ongoing ? "badge-new-ep" : "badge-season"}">${N(f)}</span>` : ""
                  , w = a.length ? `<span class="badge-langs" title="${N(n)}" aria-label="Languages: ${N(n)}">${a.map(e => `<span class="badge-chip badge-lang">${N(e)}</span>`).join("")}</span>` : ""
                  , v = [o, f || c].filter(Boolean)
                  , L = a.map(e => String(e).toLowerCase()).join(",");
                return `<article class="poster-card" style="--i:${t}" data-title="${N(l)}" data-search="${N(g)}" data-genres="${N(s.join(","))}" data-langs="${N(L)}" data-imax="${e.has_imax ? "1" : "0"}" data-year="${N(o)}">\n      <a class="poster-link" href="${N(d)}" aria-label="${N(l)}">\n        <span class="poster">${p}${h}${m}<span class="poster-badges">${b}${w}</span></span>\n        <span class="poster-meta">\n          <span class="poster-name">${N(l)}</span>\n          <span class="poster-sub">${N(v.join(" · "))}</span>\n        </span>\n      </a>\n    </article>`
            }(e, t)).join("")),
            T && (T.hidden = r.length > 0),
            R(Number(i.page) || a, Number(i.pages) || 1)
        } catch (e) {
            if (e && "AbortError" === e.name)
                return;
            if (n !== I)
                return;
            A && (A.textContent = "Search error"),
            R(1, 0),
            E && (E.innerHTML = ""),
            T && (T.hidden = !1,
            T.textContent = e.message || "Search failed")
        }
    }
    q && q.addEventListener("click", e => {
        const t = e.target.closest("[data-search-page]");
        t && M && (B(M, Number(t.dataset.searchPage) || 1),
        x && x.scrollIntoView({
            behavior: "smooth",
            block: "start"
        }))
    }
    ),
    w?.addEventListener("input", function() {
        U(),
        window.clearTimeout(w._t),
        w._t = window.setTimeout( () => {
            B((w?.value || "").trim())
        }
        , 280)
    }),
    v?.addEventListener("click", e => {
        e.preventDefault(),
        w && (w.value = "",
        U(),
        B(""),
        w.focus({
            preventScroll: !0
        }))
    }
    ),
    e("#searchForm")?.addEventListener("submit", e => {
        e.preventDefault(),
        window.clearTimeout(w?._t),
        B((w?.value || "").trim())
    }
    ),
    t(".lang-link.is-active, .genre-link.is-active, .industry-link.is-active, .tag-link.is-active", a).forEach(e => {
        const t = e.closest("[data-side-fold]");
        t && t.classList.contains("is-collapsed") && c(t, !0)
    }
    );
    const D = Math.max(1, parseInt(new URLSearchParams(window.location.search).get("page") || "1", 10) || 1)
      , V = (w?.value || "").trim();
    V ? B(V, D) : j(),
    function() {
        const e = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
        let t = document.getElementById("posterTitleTip");
        t || (t = document.createElement("div"),
        t.id = "posterTitleTip",
        t.setAttribute("role", "tooltip"),
        document.body.appendChild(t));
        let a = null
          , n = 0;
        function s(e) {
            return !!(e && e.scrollWidth > e.clientWidth + 1)
        }
        function i(e) {
            const n = e.querySelector(".poster-name")
              , i = String(e.getAttribute("data-title") || n?.textContent || "").trim();
            if (!i || !s(n))
                return void r();
            const o = n.getBoundingClientRect();
            t.textContent = i,
            t.classList.add("is-on");
            const c = t.offsetWidth || 160
              , d = t.offsetHeight || 28;
            let l = o.left
              , g = o.bottom + 4;
            l + c > window.innerWidth - 8 && (l = window.innerWidth - c - 8),
            l < 8 && (l = 8),
            g + d > window.innerHeight - 8 && (g = Math.max(8, o.top - d - 4)),
            t.style.transform = "translate(" + Math.round(l) + "px," + Math.round(g) + "px)",
            a = e
        }
        function r() {
            a = null,
            n && (clearTimeout(n),
            n = 0),
            t.classList.remove("is-on")
        }
        e ? (document.addEventListener("pointerover", e => {
            const t = e.target.closest?.(".poster-card");
            t && t !== a && i(t)
        }
        , !0),
        document.addEventListener("pointerout", e => {
            const t = e.target.closest?.(".poster-card");
            if (!t || t !== a)
                return;
            const n = e.relatedTarget;
            n && t.contains(n) || r()
        }
        , !0)) : document.addEventListener("click", e => {
            const t = e.target.closest?.(".poster-name")
              , o = t?.closest?.(".poster-card");
            o && s(t) ? (e.preventDefault(),
            e.stopPropagation(),
            o !== a ? (i(o),
            n && clearTimeout(n),
            n = setTimeout(r, 3500)) : r()) : a && !e.target.closest?.("#posterTitleTip") && r()
        }
        , !0),
        window.addEventListener("scroll", () => {
            a && (e ? i(a) : r())
        }
        , {
            passive: !0,
            capture: !0
        }),
        window.addEventListener("resize", () => {
            a && i(a)
        }
        , {
            passive: !0
        })
    }()
}(),
document.addEventListener("keydown", function(e) {
    if (!("/" !== e.key || e.ctrlKey || e.metaKey || e.altKey)) {
        var t = e.target;
        if (!t || !/^(input|select|textarea)$/i.test(t.tagName) && !t.isContentEditable) {
            var a = document.getElementById("searchInput");
            a && (e.preventDefault(),
            a.focus(),
            a.select())
        }
    }
});
