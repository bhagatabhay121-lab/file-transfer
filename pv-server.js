// Prime Video catalog + playback client for the local server.
// Ported from the Dart files movie_api.dart and movie_models.dart (net77.cc "pv" API).
//
//   /api/pv/home                      -> { slider:[...], rows:[{name, ids}] }
//   /api/pv/search?q=                 -> [{id,title,year,isSeries}]
//   /api/pv/title?id=                 -> full title details (movie "m" or series "t")
//   /api/pv/episodes?season=&series=&page=
//   /api/pv/stream?id=&title=         -> { title, sources:[{label,url,isDefault}], subtitles:[{label,url}] }
//
// Video is played back through /_p/?k=pv&u=<url> (server.js mediaProxy), which sends this
// site's Origin/Referer (net52.cc) the way the Flutter app's playerHeaders did.

const crypto = require("crypto");

const BASE = "https://net77.cc/pv";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// Host that serves playlist2.php and the HLS files (the `file` paths in the
// playlist response are relative, e.g. "/pv/hls/<id>.m3u8?...").
const STREAM_HOST = "https://net52.cc";

// Your account values, taken from a working link (see movie_api.dart for how these were
// derived). If streams stop working later, grab a fresh working link and update these.
const SESSION_HASH = "85788a4f8d9fc2e2fbb2425fa630de84"; // A
const SESSION_KEY = "ba10f090fc7bb0a9546fbb68b0795ed5"; // C

const IMAGE_TMPL = "https://imgcdn.kim/pv/341/{id}.jpg";
const EP_IMAGE_TMPL = "https://imgcdn.kim/pvepimg/341/{id}.jpg";
const posterUrl = id => IMAGE_TMPL.replace("{id}", id);
const episodeImageUrl = id => EP_IMAGE_TMPL.replace("{id}", id);

const s = v => (v == null ? "" : String(v));
const n = v => parseInt(s(v), 10) || 0;
function decodeHtml(t) {
  return s(t)
    .replace(/&#34;/g, '"').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function md5(str) { return crypto.createHash("md5").update(str, "utf8").digest("hex"); }

async function get(path) {
  const r = await fetch(BASE + "/" + path, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("Server returned " + r.status);
  return r.json();
}

// ---------- models ----------
function slide(j) {
  j = j || {};
  return { id: s(j.id), img: s(j.img), desc: decodeHtml(s(j.desc)), logo: s(j.namelogo), title: s(j.title) };
}
function row(j) {
  j = j || {};
  return { name: s(j.cate), ids: s(j.ids).split(",").map(x => x.trim()).filter(Boolean) };
}
function searchHit(j) {
  j = j || {};
  const runtime = s(j.r);
  const id = s(j.id);
  return { id, title: decodeHtml(s(j.t)), year: s(j.y), runtime, isSeries: runtime.toLowerCase() === "series", poster: posterUrl(id) };
}
function season(j) {
  j = j || {};
  return { number: s(j.s), id: s(j.id), episodeCount: n(j.ep) };
}
function episode(j) {
  j = j || {};
  return {
    id: s(j.id), title: decodeHtml(s(j.t)), season: s(j.s), episode: s(j.ep),
    desc: decodeHtml(s(j.ep_desc)), time: s(j.time), date: s(j.r_date),
  };
}
function episodePage(j) {
  j = j || {};
  const list = Array.isArray(j.episodes) ? j.episodes.filter(e => e && typeof e === "object").map(episode) : [];
  return { episodes: list, hasMore: s(j.nextPageShow) === "1", nextPage: n(j.nextPage) || 2 };
}
function detail(id, j) {
  const list = (k, f) => (Array.isArray(j[k]) ? j[k].filter(e => e && typeof e === "object").map(f) : []);
  return {
    id,
    title: decodeHtml(s(j.title)),
    year: s(j.year),
    ua: s(j.ua),
    rating: s(j.match),
    quality: s(j.hdsd),
    type: s(j.type), // "t" series, "m" movie
    isSeries: s(j.type) === "t",
    director: s(j.director),
    writer: s(j.writer),
    studio: s(j.studio),
    cast: s(j.cast) || s(j.short_cast),
    genre: s(j.genre),
    vibe: s(j.thismovieis),
    maturity: s(j.m_desc),
    maturityReason: s(j.m_reason),
    desc: decodeHtml(s(j.desc)),
    runtime: s(j.runtime),
    defaultLang: s(j.d_lang),
    nextPageSeason: s(j.nextPageSeason),
    seasons: list("season", season),
    episodes: list("episodes", episode),
    langs: list("lang", m => ({ name: s(m.l), code: s(m.s) })),
    suggest: list("suggest", m => s(m.id)),
    hasMorePages: s(j.nextPageShow) === "1",
    nextPage: n(j.nextPage) || 2,
    poster: posterUrl(id),
  };
}

// ---------- streaming ----------
// Turns the guest `in=` value from playlist2.php into the signed one.
function signIn(url, id) {
  if (!SESSION_HASH || !SESSION_KEY) return url;
  const m = url.match(/([?&])in=([^&]*)/);
  if (!m) return url;
  const parts = m[2].split("::");
  if (parts.length < 3 || !/^\d+$/.test(parts[2])) return url;
  const ts = parts[2]; // keep the server's own timestamp
  const signed = `${SESSION_HASH}::${md5(ts + id)}::${ts}::ni::p::${SESSION_KEY}`;
  return url.slice(0, m.index) + m[1] + "in=" + signed + url.slice(m.index + m[0].length);
}
function abs(f) {
  f = s(f);
  if (f.startsWith("//")) return "https:" + f;
  if (/^https?:/i.test(f)) return f;
  return STREAM_HOST + (f.startsWith("/") ? "" : "/") + f;
}

// Builds HLS links locally (verified to play): same signed `in=` rule, no playlist2.php
// call. Used when the playlist2.php request fails; carries no subtitles.
function localStream(id, title) {
  const ts = String(Math.floor(Date.now() / 1000));
  const inVal = `${SESSION_HASH}::${md5(ts + id)}::${ts}::ni::p::${SESSION_KEY}`;
  const u = q => `${STREAM_HOST}/pv/hls/${id}.m3u8?${q ? "q=" + q + "&" : ""}in=${inVal}`;
  return {
    title,
    sources: [
      { label: "Auto", url: u(null), isDefault: false },
      { label: "Full HD", url: u("1080p"), isDefault: false },
      { label: "Mid HD", url: u("720p"), isDefault: true },
      { label: "Low HD", url: u("480p"), isDefault: false },
    ],
    subtitles: [],
  };
}

// playlist2.php -> all qualities + subtitle tracks for a movie or episode id.
// playlist2.php works without the signed `h` token, so it's called without one.
async function loadPlaylist(id, title) {
  const tm = Math.floor(Date.now() / 1000);
  const uri = new URL(STREAM_HOST + "/pv/playlist2.php");
  uri.searchParams.set("id", id);
  uri.searchParams.set("t", title);
  uri.searchParams.set("tm", String(tm));
  const r = await fetch(uri, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("Playlist request failed (" + r.status + ")");
  const j = await r.json();
  const it = Array.isArray(j) && j.length ? j[0] : j;
  if (!it || typeof it !== "object") throw new Error("Unexpected playlist response");
  const sources = (Array.isArray(it.sources) ? it.sources : [])
    .filter(m => m && m.file != null)
    .map(m => ({ label: s(m.label) || "Auto", url: signIn(abs(m.file), id), isDefault: s(m.default) === "true" }));
  if (!sources.length) throw new Error("No playable sources returned");
  const subtitles = (Array.isArray(it.tracks) ? it.tracks : [])
    .filter(m => m && m.file != null)
    .map(m => ({ label: s(m.label) || "Subtitles", url: abs(m.file) }));
  return { title: s(it.title) || title, sources, subtitles };
}

async function loadStream(id, title) {
  try {
    return await loadPlaylist(id, title);
  } catch (e) {
    if (!SESSION_HASH || !SESSION_KEY) throw e;
    return localStream(id, title);
  }
}

// ---------- API ----------
async function homepage() {
  const j = await get("homepage.php");
  const sliderList = (Array.isArray(j.slider) ? j.slider : []).filter(e => e && typeof e === "object").map(slide);
  const rows = (Array.isArray(j.post) ? j.post : []).filter(e => e && typeof e === "object").map(row).filter(r => r.ids.length);
  return { slider: sliderList, rows };
}
async function search(q) {
  const j = await get("search.php?s=" + encodeURIComponent(q));
  const list = (Array.isArray(j.searchResult) ? j.searchResult : []).filter(e => e && typeof e === "object").map(searchHit);
  if (!list.length && j.error) throw new Error(s(j.error));
  return list;
}
async function title(id) {
  const ts = Math.floor(Date.now() / 1000);
  const j = await get(`post.php?id=${encodeURIComponent(id)}&t=${ts}`);
  if (j.status !== "y" && j.error) throw new Error(s(j.error));
  return detail(id, j);
}
async function episodesPage(seasonId, seriesId, page) {
  const ts = Math.floor(Date.now() / 1000);
  const j = await get(`episodes.php?s=${encodeURIComponent(seasonId)}&series=${encodeURIComponent(seriesId)}&t=${ts}&page=${page || 1}`);
  return episodePage(j);
}

// ---------- HTTP handler used by server.js ----------
async function handle(name, q) {
  switch (name) {
    case "home": return homepage();
    case "search": return search(s(q.q));
    case "title": return title(s(q.id));
    case "episodes": return episodesPage(s(q.season), s(q.series), n(q.page) || 1);
    case "stream": return loadStream(s(q.id), s(q.title));
    default: throw Object.assign(new Error("Unknown Prime Video call"), { status: 404 });
  }
}

module.exports = { handle, posterUrl, episodeImageUrl, STREAM_HOST };
