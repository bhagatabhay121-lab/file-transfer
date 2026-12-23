// MX Player (free, ad-supported) catalog + playback client for the local server.
// Ported from the Dart files mx_api.dart, mx_models.dart and mx_crypto.dart.
//
//   /api/mx/home?next=          -> { rows:[{id,name,wide,items:[...]}], next }
//   /api/mx/video?type=&id=     -> one movie / episode with its stream list
//   /api/mx/seasons?show=       -> [{id,title,sequence}]
//   /api/mx/episodes?season=&episode=&next=
//   /api/mx/next?id=            -> next episode (or null)
//   /api/mx/firstEpisode?show=  -> { id }
//   /api/mx/search?q=           -> { sections:[{id,name,items,next}] }
//   /api/mx/searchNext?next=    -> { section }
//
// Titles whose stream is flagged DRM are never exposed as playable: they come back with drm:true and no streams.

const crypto = require("crypto");

const HOST = (process.env.MX_HOST || "https://api.mxplayer.in").replace(/\/$/, "");
const HOME_TAB = "87c3ddc974dcf12294e9412bec44b097";
const IMAGE_BASE = "https://qqcdnpictest.mxplay.com/";
const VIDEO_BASE = "https://d3sgzbosmwirao.cloudfront.net/";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// RSA public key of the MX Player web client (used for the encrypted search request).
const RSA_PUB = process.env.MX_RSA_PUB || `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAl4CJiMro7S7EwvCjnpET
YoVkScgSC7ezawi28IT5AToVc14kkMCImOrtByuZZ+GWfyXGiX1b3qOZnTERhn5k
1SgHEK9rhSVcL7z65ixQ0fwyNUG37HyWT/A1ITatfdgeURUwkkvfu1rG4Yj6L+Jz
TUgstRoisLC7bwQq/EO67G53C/rSfbgWv2y1FUzeoxzEqaXiMXhM98KheR+PvC8s
GSZ7GYZjF/YXIfrB+LMFX9Ohqp4P2AAJBtruiz7tt2lbQXrqCAyJ/9K5hANgiiZ8
If2jQn2UOi66ACwbP6TA2grmocFwmEAhXQ71lPeU4m+rOD5Uq1XZoKkfq1YatgpK
LwIDAQAB
-----END PUBLIC KEY-----`;

// Anonymous device id, random per server start (the app used a fixed one).
const USER_ID = crypto.randomUUID();
const COMMON = {
  "device-density": "2",
  userid: USER_ID,
  platform: "com.mxplay.mobile",
  "content-languages": "hi,en,gu",
  "kids-mode-enabled": "false",
};

// ---------- helpers ----------
const s = v => (v == null ? "" : String(v));
const n = v => (typeof v === "number" ? Math.trunc(v) : parseInt(s(v), 10) || 0);
const abs = (rel, base = IMAGE_BASE) => {
  rel = s(rel);
  if (!rel) return "";
  if (/^https?:/i.test(rel)) return rel;
  return base + rel.replace(/^\//, "");
};
function decodeHtml(t) {
  return s(t)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
const strs = v => (Array.isArray(v) ? v.map(s).filter(Boolean) : []);
const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

// "a=1&b=2" token from the API -> params object
function parseToken(token) {
  const out = {};
  for (const part of s(token).split("&")) {
    const i = part.indexOf("=");
    if (i > 0) {
      try { out[decodeURIComponent(part.slice(0, i))] = decodeURIComponent(part.slice(i + 1)); }
      catch { out[part.slice(0, i)] = part.slice(i + 1); }
    }
  }
  return out;
}

// same, but values are passed through exactly as given (episode paging tokens)
function parseTokenRaw(token) {
  const out = {};
  for (const part of s(token).split("&")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}

// ---------- HTTP ----------
function url(pathname, params) {
  const u = new URL(HOST + pathname);
  for (const [k, v] of Object.entries({ ...COMMON, ...params })) u.searchParams.set(k, v);
  return u;
}
async function get(pathname, params = {}) {
  const r = await fetch(url(pathname, params), {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error("MX server returned " + r.status);
  return r.json();
}

// ---------- encrypted request (search) ----------
function guardCreate() {
  const keyStr = crypto.randomBytes(16).toString("hex"); // 32 hex chars -> AES-256 key
  const key = Buffer.from(keyStr, "utf8");
  const guardKey = crypto.publicEncrypt({ key: RSA_PUB, padding: crypto.constants.RSA_PKCS1_PADDING }, key).toString("base64");
  const c = crypto.createCipheriv("aes-256-ecb", key, null);
  const requestBody = Buffer.concat([c.update("{}", "utf8"), c.final()]).toString("base64");
  const decrypt = b64 => {
    const d = crypto.createDecipheriv("aes-256-ecb", key, null);
    return JSON.parse(Buffer.concat([d.update(Buffer.from(s(b64).trim(), "base64")), d.final()]).toString("utf8"));
  };
  return { guardKey, requestBody, decrypt };
}
async function postGuarded(pathname, params) {
  const g = guardCreate();
  const r = await fetch(url(pathname, params), {
    method: "POST",
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      "Content-Type": "application/json",
      "x-guard-flag": "true",
      "x-guard-key": g.guardKey,
    },
    body: JSON.stringify({ requestBody: g.requestBody }),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw new Error("MX search failed (" + r.status + ")");
  const j = await r.json();
  if (j && typeof j.response === "string") {
    try { return g.decrypt(j.response); }
    catch { throw new Error("Could not decrypt the MX search response"); }
  }
  return j;
}

// ---------- models ----------
function imageOf(j, types) {
  const list = Array.isArray(j.imageInfo) ? j.imageInfo : [];
  for (const t of types) for (const e of list) if (obj(e).type === t && s(e.url)) return abs(e.url);
  return "";
}
function item(j) {
  j = obj(j);
  const img = obj(j.image);
  const land = imageOf(j, ["landscape", "bigpic"]);
  const port = imageOf(j, ["portrait_large", "portrait"]);
  const fv = j.firstVideo;
  const hls = obj(obj(j.stream).hls);
  return {
    id: s(j.id),
    title: decodeHtml(j.title).trim(),
    type: s(j.type),
    description: decodeHtml(j.description).trim(),
    year: (s(j.releaseDate).match(/^\d{4}/) || [""])[0],
    rating: n(j.rating) > 0 ? n(j.rating) : 0,
    duration: n(j.duration),
    languages: strs(j.languages),
    genres: strs(j.genres),
    landscape: land || abs(img["16x9"]),
    portrait: port || abs(img["2x3"]),
    firstVideoId: fv && typeof fv === "object" ? s(fv.id) : "",
    sequence: n(j.sequence),
    isSeries: s(j.type) === "tvshow",
    _hlsPath: s(hls.high),
  };
}
const items = list => (Array.isArray(list) ? list : []).map(item).filter(i => i.id && i.title).map(({ _hlsPath, ...rest }) => rest);

function video(j) {
  j = obj(j);
  const contrib = (Array.isArray(j.contributors) ? j.contributors : []).map(obj);
  const byType = t => contrib.filter(c => s(c.type) === t && s(c.name)).map(c => s(c.name));
  const season = obj(j.container);
  const show = obj(season.container);
  const isSeason = s(season.type) === "season";
  const st = obj(j.stream);
  const hlsMap = obj(st.hls);
  const paths = ["base", "main", "high"].map(k => s(hlsMap[k])).filter(Boolean);
  const drm = st.drmProtect === true;
  const labels = ["Low", "Medium", "High"];
  const streams = drm ? [] : paths.map((p, i) => ({ label: paths.length === 1 ? "Auto" : labels[3 - paths.length + i], url: abs(p, VIDEO_BASE) }));
  let land = "";
  for (const e of (Array.isArray(j.imageInfo) ? j.imageInfo : []).map(obj)) if (e.type === "bigpic" && s(e.url)) land = abs(e.url);
  if (!land) for (const e of (Array.isArray(j.imageInfo) ? j.imageInfo : []).map(obj)) if (s(e.url)) { land = abs(e.url); break; }
  return {
    id: s(j.id),
    type: s(j.type),
    title: decodeHtml(j.title).trim(),
    description: decodeHtml(j.description).trim(),
    year: (s(j.releaseDate).match(/^\d{4}/) || [""])[0],
    duration: n(j.duration),
    rating: n(j.rating) > 0 ? n(j.rating) : 0,
    sequence: n(j.sequence),
    languages: strs(j.languages),
    genres: strs(j.genres),
    cast: byType("actor"),
    directors: byType("director"),
    publisher: s(obj(j.publisher).name),
    landscape: land,
    seasonId: isSeason ? s(season.id) : "",
    seasonTitle: isSeason ? s(season.title) : "",
    showId: isSeason ? s(show.id) : "",
    showTitle: isSeason ? decodeHtml(show.title) : "",
    isEpisode: s(j.type) === "episode",
    drm,
    streams,
  };
}

function sections(j) {
  return (Array.isArray(obj(j).sections) ? j.sections : []).map(obj).map(sec => ({
    id: s(sec.id),
    name: s(sec.name) || "Results",
    items: items(sec.items),
    next: s(sec.next) || null,
  })).filter(sec => sec.items.length);
}

// ---------- API ----------
async function home(next, pageSize = 4) {
  const j = await get("/v1/web/home/tab/" + HOME_TAB, { pageSize: String(pageSize), ...parseToken(next) });
  const rows = sections(j).map(sec => ({ id: sec.id, name: sec.name === "Results" ? "Featured" : sec.name, wide: /^slide/.test(s(obj(j.sections.find(x => s(x.id) === sec.id)).style)), items: sec.items }));
  return { rows, next: s(obj(j).next) || null };
}
async function videoDetail(type, id) {
  const v = video(await get("/v1/web/detail/video", { type, id }));
  if (!v.id) throw new Error("Video not found");
  return v;
}
async function episodes(seasonId, episodeId, next) {
  const j = await get("/v1/web/detail/tab/aroundcurrentepisodes", { type: "season", id: seasonId, filterId: episodeId, ...parseTokenRaw(next) });
  return { items: items(obj(j).items), next: s(obj(j).next) || null };
}
function collectSeasons(j, out) {
  if (Array.isArray(j)) return j.forEach(v => collectSeasons(v, out));
  if (j && typeof j === "object") {
    if (s(j.type) === "season" && s(j.id) && !out.has(s(j.id))) {
      const seq = n(j.sequence ?? j.seasonNumber);
      const title = s(j.title).trim();
      out.set(s(j.id), { id: s(j.id), title: title || (seq > 0 ? "Season " + seq : "Season"), sequence: seq });
    }
    Object.values(j).forEach(v => collectSeasons(v, out));
  }
}
async function seasons(showId) {
  const tries = [
    ["/v1/web/detail/collection", { type: "tvshow", id: showId }],
    ["/v1/web/detail/tab/tvshowseasons", { type: "tv_show", id: showId, filterId: showId }],
    ["/v1/web/detail/collection", { type: "tv_show", id: showId }],
  ];
  for (const [p, q] of tries) {
    try {
      const found = new Map();
      collectSeasons(await get(p, q), found);
      if (found.size) {
        const list = [...found.values()];
        if (list.every(x => x.sequence > 0)) list.sort((a, b) => a.sequence - b.sequence);
        return list;
      }
    } catch { /* try the next guess */ }
  }
  return [];
}
async function seasonEpisodes(seasonId, next) {
  for (const p of ["/v1/web/detail/tab/tvshowepisodes", "/v1/web/detail/tab/aroundcurrentepisodes"]) {
    try {
      const j = await get(p, { type: "season", id: seasonId, filterId: seasonId, ...parseTokenRaw(next) });
      const list = items(obj(j).items);
      if (list.length) return { items: list, next: s(obj(j).next) || null };
    } catch { /* next */ }
  }
  return { items: [], next: null };
}
async function nextVideo(id) {
  try {
    const v = video(await get("/v1/web/detail/nextVideo", { id, type: "episode" }));
    return v.id ? v : null;
  } catch { return null; }
}
async function firstEpisode(showId) {
  const j = obj(await get("/v1/web/detail/collection", { type: "tvshow", id: showId }));
  return { id: j.firstVideo && typeof j.firstVideo === "object" ? s(j.firstVideo.id) : "" };
}
async function search(q) {
  return { sections: sections(await postGuarded("/v1/web/search/resultv2", { query: q })) };
}
async function searchNext(next) {
  const list = sections(await postGuarded("/v1/web/search/resultv2", parseToken(next)));
  return { section: list[0] || null };
}

// ---------- HTTP handler used by server.js ----------
async function handle(name, q) {
  switch (name) {
    case "home": return home(q.next || "", 4);
    case "video": return videoDetail(q.type === "movie" ? "movie" : "episode", s(q.id));
    case "seasons": return seasons(s(q.show));
    case "episodes": return q.episode ? episodes(s(q.season), s(q.episode), q.next) : seasonEpisodes(s(q.season), q.next);
    case "next": return nextVideo(s(q.id));
    case "firstEpisode": return firstEpisode(s(q.show));
    case "search": return search(s(q.q));
    case "searchNext": return searchNext(s(q.next));
    default: throw Object.assign(new Error("Unknown MX call"), { status: 404 });
  }
}

module.exports = { handle, _test: { guardCreate, item, video, parseToken } };
