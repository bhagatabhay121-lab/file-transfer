// Local dev server for the HDPlay4u clone.   Run:  node server.js   (Node 18+)
// Open:  http://127.0.0.1:5500
//
//  /                          -> index.html (local)
//  /css/*  /js/*              -> your local files
//  /series/<id>/...  /watch/<id>
//                             -> the REAL page for that title, fetched live from hdplay4u.tv
//                                (so every series/movie shows its own data)
//  /assets/min/css|js/...     -> served from your local css/ and js/ folders when a file
//                                with that name exists (so your edits are used), else live site
//  /api/*  and anything else  -> proxied to hdplay4u.tv
//  /_p/?u=<url>               -> video/stream requests relayed with hdplay4u.tv as Origin/Referer

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 5500;
const REMOTE = (process.env.REMOTE || "https://hdplay4u.tv").replace(/\/$/, "");
const ROOT = __dirname;
// ---- Branding: replaces the live site's name, logo and credits everywhere (edit brand.json) ----
const BRAND = { name: "MovieDox", hideTelegram: true, hideShare: true, hideLegalLinks: false };
try { Object.assign(BRAND, JSON.parse(fs.readFileSync(path.join(__dirname, "brand.json"), "utf8"))); } catch (e) {}
if (process.env.BRAND_NAME) BRAND.name = process.env.BRAND_NAME;
const NAME = String(BRAND.name || "MovieDox");
const xml = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Wordmark logo as SVG, built from the name (two-tone when the name is CamelCase, e.g. Reel|Nest)
function logoSvg(iconOnly) {
  const cut = NAME.search(/(?<=[a-z])[A-Z]/);
  const a = cut > 0 ? NAME.slice(0, cut) : NAME, b = cut > 0 ? NAME.slice(cut) : "";
  const tw = Math.round(NAME.length * 28 * 0.6);
  const W = iconOnly ? 50 : 54 + tw + 8;
  const text = iconOnly ? "" :
    `<text x="54" y="35" font-family="Poppins,Figtree,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif" font-size="28" font-weight="800" textLength="${tw}" lengthAdjust="spacingAndGlyphs"><tspan fill="#ffffff">${xml(a)}</tspan><tspan fill="#ffa62b">${xml(b)}</tspan></text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 50" width="${W}" height="50"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff3d71"/></linearGradient></defs><rect x="3" y="5" width="40" height="40" rx="11" fill="url(#g)"/><path d="M19 15.5v19l16-9.5z" fill="#fff"/>${text}</svg>`;
}

// Text replacements for pages (HTML) and scripts (JS)
function brandHtml(html, origin) {
  const host = origin.replace(/^https?:\/\//, "");
  html = html
    .replace(/<link[^>]*rel=["']icon["'][^>]*>/gi, '<link rel="icon" type="image/png" href="/brand/favicon.png">')
    .replace(/<link[^>]*rel=["']apple-touch-icon["'][^>]*>/gi, '<link rel="apple-touch-icon" href="/brand/apple-touch.png">')
    .replace(/\/hdplay4u-logo\.png(\?[^"'\s)]*)?/gi, "/brand/logo.png")
    .replace(/<meta name=["']keywords["'][^>]*>/gi, `<meta name="keywords" content="${xml(NAME.toLowerCase())}, watch movies online, web series online, hindi dubbed movies, bollywood movies, hollywood movies, south movies">`)
    .replace(/Made with Love by HDHub4u Team and HubCloud/gi, `Made with &#10084; by the ${xml(NAME)} team`)
    .replace(/,?\s*powered by HDHub4u\.?/gi, "")
    .replace(/https?:\/\/(www\.)?hdplay4u\.tv/gi, origin)
    .replace(/hdplay4u\.tv/gi, host)
    .replace(/hdplay4u|hdhub4u|hubcloud/gi, xml(NAME));
  // "Prime Video" and "MX Player" pills after the platform logos (Netflix / JioHotstar / ZEE5):
  // both are real local features (server-backed catalogs, not the site's own ?tag= filter).
  if (!/class="filter-pill"[^>]*href="\/pv"/.test(html)) {
    html = html.replace(/(<a class="filter-pill filter-pill-logo[^"]*"[^>]*data-filter-tag="netflix"[^>]*>[\s\S]*?<\/a>)/i,
      '$1<a class="filter-pill" href="/pv" title="Prime Video" aria-label="Prime Video">Prime Video</a>');
  }
  if (!/class="filter-pill"[^>]*href="\/mx"/.test(html)) {
    html = html.replace(/(<a class="filter-pill filter-pill-logo[^"]*"[^>]*data-filter-tag="zee5"[^>]*>[\s\S]*?<\/a>)/i,
      '$1<a class="filter-pill" href="/mx" title="MX Player" aria-label="MX Player">MX Player</a><a class="filter-pill" href="/local">My files</a>');
  }
  // Things that belong to the original site: removed from the markup and hidden with CSS as a backstop
  const hide = [];
  if (BRAND.hideTelegram) {
    html = html.replace(/<a[^>]*href=["']https?:\/\/(?:t\.me|telegram\.me)\/[^"']*["'][^>]*>[\s\S]*?<\/a>/gi, "");
    hide.push(".tg-btn", ".tg-join", 'a[href*="t.me/"]');
  }
  if (BRAND.hideShare) hide.push("#btnShare", "#btnShareSeries", ".embed-share-btn", "#paShareRoot", ".pa-share-social");
  if (BRAND.hideLegalLinks) {
    html = html.replace(/<nav class="foot-links"[^>]*>[\s\S]*?<\/nav>/gi, "");
    hide.push(".foot-links");
  }
  if (hide.length) html = html.replace(/<head[^>]*>/i, m => m + "<style>" + hide.join(",") + "{display:none!important}</style>");
  return html;
}
function brandJs(js) { return js.replace(/hdplay4u|hdhub4u|hubcloud/gi, NAME); }

const mx = require("./mx-server.js");
const pv = require("./pv-server.js");
const MEDIA_PROXY = process.env.MEDIA_PROXY !== "0"; // video streams go through this server (set MEDIA_PROXY=0 to turn off)
const KEEP_ADS = process.env.KEEP_ADS === "1";      // by default the ad/tracker scripts in <head> are removed
const { Readable } = require("stream");

// Injected into series/watch pages when MEDIA_PROXY=1: sends cross-origin video requests
// (m3u8 / ts / m4s / mp4 / vtt ...) through /_p/ so the stream host sees hdplay4u.tv as the origin.
const PATCH = `<script>(function(){var P="/_p/?u=",O=location.origin,re=/\\.(m3u8|ts|m4s|mp4|m4a|aac|vtt|key|webvtt)(\\?|#|$)|\\/range\\//i,skip=/google|gtag|cloudflareinsights|jsdelivr|tmdb|clarity/i;var seen={};function lg(m){try{navigator.sendBeacon("/_log?m="+encodeURIComponent(m))}catch(e){}}function fix(u){try{var a=new URL(u,location.href);if(a.origin!==O&&/^https?:$/.test(a.protocol)&&re.test(a.pathname+a.search)&&!skip.test(a.host)){if(!seen[a.host]){seen[a.host]=1;lg("stream host: "+a.host+a.pathname.slice(0,40))}return P+encodeURIComponent(a.href)}}catch(e){}return u}var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){var x=fix(String(u));arguments[1]=x;if(x.indexOf(P)===0){var h=new URL(decodeURIComponent(x.slice(P.length))).host;this.addEventListener("error",function(){lg("xhr error: "+h)});this.addEventListener("load",function(){if(this.status>=400)lg("xhr "+this.status+": "+h)})}return xo.apply(this,arguments)};var f=window.fetch;if(f)window.fetch=function(i,o){if(typeof i==="string")i=fix(i);else if(i&&i.url){var n=fix(i.url);if(n!==i.url)i=new Request(n,i)}return f.call(this,i,o)}})();</script>`;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Expose-Headers": "Content-Length,Content-Range,Accept-Ranges" };

// Streams a remote media file with Range support and the live site's Origin/Referer.
// The stream playlist (.m3u8 disguised as .jpg) lists segments as root-relative paths like /range/xxx.html.
// hls.js resolves those against the URL it got the playlist from, which is our local /_p/ URL, so the
// segment requests arrive here as plain /range/... on 127.0.0.1. We remember the stream host and forward them.
let streamBase = process.env.STREAM_HOST ? (/^https?:/.test(process.env.STREAM_HOST) ? process.env.STREAM_HOST : "https://" + process.env.STREAM_HOST) : "";

const MX_ORIGIN = "https://www.mxplayer.in";
const PV_ORIGIN = pv.STREAM_HOST; // https://net52.cc — Prime Video's stream host, sent as Origin/Referer
async function mediaProxy(req, res, target, kind) {
  let t;
  try { t = new URL(target); } catch (e) { res.writeHead(400, CORS); return res.end("Bad URL"); }
  if (!/^https?:$/.test(t.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[)/i.test(t.hostname)) {
    res.writeHead(403, CORS); return res.end("Blocked");
  }
  if (/^\/range\//.test(t.pathname) && streamBase !== t.origin) { streamBase = t.origin; console.log("[media] stream host:", streamBase); }
  try {
    const h = {
      "User-Agent": req.headers["user-agent"] || "Mozilla/5.0",
      "Accept": "*/*",
      "Origin": kind === "mx" ? MX_ORIGIN : kind === "pv" ? PV_ORIGIN : REMOTE,
      "Referer": (kind === "mx" ? MX_ORIGIN : kind === "pv" ? PV_ORIGIN : REMOTE) + "/",
    };
    if (req.headers.range) h["Range"] = req.headers.range;
    const r = await fetch(t, { headers: h, redirect: "follow" });
    console.log("[media]", r.status, t.host + t.pathname.slice(0, 60));
    // MX Player / Prime Video playlists: rewrite every segment / key / sub-playlist URI so it is fetched through this proxy too
    if (r.ok && (/mpegurl/i.test(r.headers.get("content-type") || "") || /\.m3u8(?:$|[?#])/i.test(t.href))) {
      const wrap = u => { try { return "/_p/?k=" + encodeURIComponent(kind || "") + "&u=" + encodeURIComponent(new URL(u, t).href); } catch (e) { return u; } };
      const text = (await r.text()).split(/\r?\n/).map(line => {
        if (!line.trim()) return line;
        if (line.startsWith("#")) return line.replace(/URI="([^"]+)"/g, (_, u) => 'URI="' + wrap(u) + '"');
        return wrap(line.trim());
      }).join("\n");
      res.writeHead(r.status, { ...CORS, "content-type": "application/vnd.apple.mpegurl", "cache-control": "no-store" });
      return res.end(text);
    }
    const out = { ...CORS };
    // Persist the upstream /range host in a first-party cookie. Vercel functions are
    // stateless, so relying only on the in-memory streamBase variable is unsafe.
    if (/^\/range\//.test(t.pathname)) {
      out["Set-Cookie"] = "md_stream_host=" + encodeURIComponent(t.origin) + "; Path=/; Max-Age=7200; SameSite=Lax" + ((req.headers["x-forwarded-proto"] || "").includes("https") ? "; Secure" : "");
    }
    for (const k of ["content-type", "content-range", "accept-ranges"]) if (r.headers.get(k)) out[k] = r.headers.get(k);
    if (r.headers.get("content-length") && !r.headers.get("content-encoding")) out["content-length"] = r.headers.get("content-length");
    res.writeHead(r.status, out);
    if (req.method === "HEAD" || !r.body) return res.end();
    const stream = Readable.fromWeb(r.body);
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  } catch (e) {
    console.log("[media] FAILED", t.host, e.message);
    res.writeHead(502, CORS); res.end("Media proxy failed: " + e.message);
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
};

function sendFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(500); return res.end("Read error"); }
    const ext = path.extname(file).toLowerCase();
    if (ext === ".js" && !/hls\.min\.js$/.test(file)) buf = Buffer.from(brandJs(buf.toString("utf8")), "utf8");
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(buf);
  });
}


// Local tweaks applied to the live series/watch pages.
function rewriteHtml(html, playerPage, origin) {
  // hls.js: use the local copy (js/hls.min.js) so the page does not depend on jsdelivr being reachable
  html = html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/hls\.js@[\d.]+\/dist\/hls\.min\.js/g, "/js/hls.min.js");
  if (!KEEP_ADS) {
    // third-party ad script (cloudfront ?lzcod=...) and Google Tag Manager loader
    html = html.replace(/<script[^>]*src=["'](?:https?:)?\/\/[^"']*cloudfront\.net\/\?lzcod=[^"']*["'][^>]*><\/script>/gi, "");
    html = html.replace(/<script[^>]*src=["']https:\/\/www\.googletagmanager\.com\/gtag\/js[^"']*["'][^>]*><\/script>/gi, "");
  }
  // Cloudflare analytics beacon: posts to /cdn-cgi/rum, which does not exist locally (405 errors)
  html = html.replace(/<script[^>]*cloudflareinsights\.com[^>]*><\/script>/gi, "");
  if (!KEEP_ADS) {
    // home page: renamed gtag loader (<script async src="a.js">) that does not exist locally (404)
    html = html.replace(/<script[^>]*src=["']a\.js["'][^>]*><\/script>/gi, "");
  }
  html = brandHtml(html, origin || "http://127.0.0.1:" + PORT);
  // installable app (manifest + service worker)
  html = html.replace(/<\/head>/i, m => '<link rel="manifest" href="/manifest.webmanifest"><script>if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js")</script>' + m);
  // guard first (popups / injected ad scripts / redirects), then the stream patch on player pages
  if (!KEEP_ADS) html = html.replace(/<head[^>]*>/i, m => m + '<script src="/js/guard.js"></script>');
  if (playerPage && MEDIA_PROXY) html = html.replace(/<head[^>]*>/i, m => m + PATCH);
  return html;
}

async function proxy(req, res, urlPath) {
  try {
    const headers = {
      "User-Agent": req.headers["user-agent"] || "Mozilla/5.0",
      "Accept": req.headers["accept"] || "*/*",
      "Accept-Language": req.headers["accept-language"] || "en-US,en;q=0.9",
      "Referer": REMOTE + "/",
    };
    if (req.headers.cookie) headers["Cookie"] = req.headers.cookie;

    let body;
    if (req.method !== "GET" && req.method !== "HEAD") {
      body = await new Promise(ok => { const c = []; req.on("data", d => c.push(d)); req.on("end", () => ok(Buffer.concat(c))); });
      if (req.headers["content-type"]) headers["Content-Type"] = req.headers["content-type"];
      headers["Origin"] = REMOTE;
    }
    const r = await fetch(REMOTE + urlPath, {
      method: req.method,
      headers,
      body,
      redirect: "manual", // pass redirects to the browser so the address bar matches the page
    });

    const out = { "Cache-Control": "no-store" };
    const ct = r.headers.get("content-type");
    if (ct) out["Content-Type"] = ct;

    const loc = r.headers.get("location");
    if (loc) out["Location"] = loc.replace(/^https?:\/\/(www\.)?hdplay4u\.tv/i, "").replace(REMOTE, "") || "/";

    const setCookie = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (setCookie.length) out["Set-Cookie"] = setCookie.map(c => c.replace(/;\s*domain=[^;]+/i, "").replace(/;\s*secure/i, ""));

    let buf = Buffer.from(await r.arrayBuffer());
    if (/text\/html/i.test(ct || "") && r.status === 200) {
      buf = Buffer.from(rewriteHtml(buf.toString("utf8"), /^\/(series|watch)\//.test(urlPath), requestOrigin), "utf8");
    } else if (/javascript/i.test(ct || "") && r.status === 200) {
      buf = Buffer.from(brandJs(buf.toString("utf8")), "utf8");
    }
    res.writeHead(r.status, out);
    res.end(buf);
  } catch (e) {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Could not reach " + REMOTE + urlPath + "\n" + e.message);
  }
}

async function handler(req, res) {
  const protocol = (req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  const requestOrigin = protocol + "://" + (req.headers["x-forwarded-host"] || req.headers.host || "127.0.0.1:" + PORT);
  const u = new URL(req.url, requestOrigin);
  const pathname = decodeURIComponent(u.pathname);
  const full = pathname + u.search;

  // 0b. Logo / icons: your files in brand/ (logo.png, favicon.png, apple-touch.png); the live site's
  //     own logo/icon URLs are answered with them too. Without brand/logo.png a text logo is generated.
  const brandFile = f => path.join(ROOT, "brand", f);
  if (pathname === "/brand/logo.png" || /^\/hdplay4u-logo\.png$/i.test(pathname)) {
    if (fs.existsSync(brandFile("logo.png"))) return sendFile(res, brandFile("logo.png"));
    res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" }); return res.end(logoSvg(false));
  }
  if (pathname === "/brand/favicon.png" || pathname === "/favicon.ico") {
    if (fs.existsSync(brandFile("favicon.png"))) return sendFile(res, brandFile("favicon.png"));
    res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" }); return res.end(logoSvg(true));
  }
  if (/^\/hdplay4u-apple-touch\.png$/i.test(pathname)) return sendFile(res, brandFile("apple-touch.png"));

  // 0a. Browser -> terminal diagnostics
  if (pathname === "/_log") { console.log("[page]", u.searchParams.get("m")); res.writeHead(204); return res.end(); }

  // 0. Media proxy
  if (pathname === "/_p/" || pathname === "/_p") {
    if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
    return mediaProxy(req, res, u.searchParams.get("u") || "", u.searchParams.get("k") || "");
  }

  // 1-pre. Catalog pages: /?tag=netflix, /?cat=latest, /?type=series, /?lang=hi, /?genre=drama, /?industry=..., /?page=2
  //        The live site renders these on the server, so fetch them live. (/?q=... search stays on the local page.)
  if (pathname === "/" || pathname === "/index.html") {
    const keys = [...u.searchParams.keys()];
    const FILTERS = ["tag", "cat", "type", "industry", "lang", "language", "genre", "page", "year", "quality"];
    if (!u.searchParams.has("q") && keys.some(k => FILTERS.includes(k))) return proxy(req, res, "/" + u.search);
  }

  // 0m. MX Player: JSON api and the /mx page
  if (pathname.startsWith("/api/mx/")) {
    const q = Object.fromEntries(u.searchParams);
    return mx.handle(pathname.slice(8), q).then(
      data => { res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(data)); },
      err => { console.log("[mx]", pathname, err.message); res.writeHead(err.status || 502, { "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify({ error: err.message })); }
    );
  }
  if (pathname === "/mx" || pathname === "/mx/") {
    return fs.readFile(path.join(ROOT, "mx.html"), "utf8", (err, html) => {
      if (err) { res.writeHead(500); return res.end("Cannot read mx.html"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(rewriteHtml(html, false, requestOrigin));
    });
  }

  // 0p. Prime Video: JSON api and the /pv page
  if (pathname.startsWith("/api/pv/")) {
    const q = Object.fromEntries(u.searchParams);
    return pv.handle(pathname.slice(8), q).then(
      data => { res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(data)); },
      err => { console.log("[pv]", pathname, err.message); res.writeHead(err.status || 502, { "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify({ error: err.message })); }
    );
  }
  if (pathname === "/pv" || pathname === "/pv/") {
    return fs.readFile(path.join(ROOT, "pv.html"), "utf8", (err, html) => {
      if (err) { res.writeHead(500); return res.end("Cannot read pv.html"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(rewriteHtml(html, false, requestOrigin));
    });
  }

  // 0f. Your own files
  if (pathname === "/local" || pathname === "/local/") {
    return fs.readFile(path.join(ROOT, "local.html"), "utf8", (err, html) => {
      if (err) { res.writeHead(500); return res.end("Cannot read local.html"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(rewriteHtml(html, false, requestOrigin));
    });
  }

  // 1. Home page (local)
  if (pathname === "/" || pathname === "/index.html") {
    return fs.readFile(path.join(ROOT, "index.html"), "utf8", (err, html) => {
      if (err) { res.writeHead(500); return res.end("Cannot read index.html"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(rewriteHtml(html, false, requestOrigin));
    });
  }

  // Analytics / telemetry endpoints that only exist on the real site: answer "no content"
  if (pathname.startsWith("/cdn-cgi/") || pathname === "/a.js") { res.writeHead(204); return res.end(); }

  // 1b. Segment URLs resolved against our origin -> stream host. The cookie is
  // authoritative across Vercel serverless invocations; the global is a local-dev fallback.
  if (/^\/range\//.test(pathname)) {
    const cookies = Object.fromEntries(String(req.headers.cookie || "").split(";").map(v => { const i = v.indexOf("="); return i < 0 ? ["", ""] : [v.slice(0, i).trim(), v.slice(i + 1).trim()]; }));
    let base = streamBase;
    try {
      const candidate = decodeURIComponent(cookies.md_stream_host || "");
      const parsed = new URL(candidate);
      if (/^https?:$/.test(parsed.protocol) && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[)/i.test(parsed.hostname)) base = parsed.origin;
    } catch (_) {}
    if (base) return mediaProxy(req, res, base + full);
  }

  // 1c. Player telemetry that only the real site accepts
  if (pathname === "/api/player-log.php") { res.writeHead(204); return res.end(); }

  // 2. Series / movie pages -> live page for that exact title (query string kept, e.g. ?cont=1)
  if (/^\/(series|watch)\/[^/]+/.test(pathname)) return proxy(req, res, full);

  // 3. Live site's asset URLs -> your local copies when they exist
  //    /assets/min/css/player.css, /assets/min/css/plugins/share.css, /assets/min/js/plugins/resume.js ...
  const am = pathname.match(/^\/assets\/(?:min\/)?(css|js)\/(?:plugins\/)?([^/]+)$/);
  if (am) {
    const f = path.join(ROOT, am[1], am[2]);
    if (fs.existsSync(f)) return sendFile(res, f);
  }

  // 4. Local static files (/css, /js, ...), blocked from escaping this folder
  const file = path.normalize(path.join(ROOT, pathname));
  if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) return sendFile(res, file);

  // 5. Everything else (/api/*, /favicon.ico, /watchlist, ...) from the live site
  return proxy(req, res, full);
}

// Vercel serverless entry point. The same handler is also used by the local Node server.
module.exports = handler;

if (require.main === module) {
  http.createServer(handler).listen(PORT, "0.0.0.0", () => console.log(`Running at http://127.0.0.1:${PORT}  (live site: ${REMOTE}, media proxy: ${MEDIA_PROXY ? "ON" : "off"})\nserver.js v9 - brand: ${NAME}. MX Player at /mx. Filters load live; ads, popups and redirects blocked.`));
}
