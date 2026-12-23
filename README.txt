HDPlay4u local clone
====================
Structure:
  index.html     home page (local)
  server.js      local server + live-site proxy
  css/           all stylesheets
  js/            all scripts (hls.min.js 1.7.4 is included, served locally)

Run (Node 18+, internet required):
  node server.js
Open: http://127.0.0.1:5500
(Do not use Live Server - it has no /series, /watch or /api routes.)

What the server does
  /series/<id>/... and /watch/<id>  real page for THAT title, fetched live from hdplay4u.tv, with:
        - hls.js loaded from js/hls.min.js (no dependency on jsdelivr)
        - the third-party ad script (cloudfront ?lzcod=) and Google Tag Manager loader removed
        - video requests sent through /_p/ with hdplay4u.tv as Origin/Referer
  /assets/min/css|js/<file>        your local css/ js/ copy if it exists, else the live file
  Home page: ad script, tag loader and Cloudflare beacon removed too (they only cause console errors locally)
  /?tag= /?cat= /?type= /?lang= /?genre= /?industry= /?page=   catalog pages, fetched live (/?q= search stays local)
  /api/*                           proxied to hdplay4u.tv

Options (environment variables)
  MEDIA_PROXY=0   do not route video through the server
  KEEP_ADS=1      keep the ad / tag-manager scripts
  REMOTE=https://other.tv   PORT=3000

If the video still does not play
  Watch the terminal while you press play. Lines you will see:
     [page] stream host: <host>...     the stream host the player is using
     [media] 200/206 <host>...         proxy works
     [media] 403 / 401 <host>...       the stream host rejects the request
     [media] FAILED <host>             host unreachable from your network
     [page] xhr error: <host>          the browser could not get the stream
  FAILED / xhr error usually means your ISP blocks that host: turn on a VPN / 1.1.1.1 WARP, or set
  Android Private DNS to dns.google, then reload. (The server runs on your phone, so it uses the
  same network and cannot get around an ISP block by itself.)

Stream segments (/range/...)
  The stream host (e.g. caspianor.top) serves its HLS playlist and segments disguised as .jpg/.png/.js/.html
  files under /range/. The server remembers the stream host from the first playlist request and forwards
  any /range/... request that reaches it to that host. To force a host:  STREAM_HOST=caspianor.top node server.js

Ads, popups and redirects (on by default; KEEP_ADS=1 turns it all off)
  server.js removes the third-party ad script, Google Tag Manager and the Cloudflare beacon from every page,
  and injects js/guard.js first in every page. guard.js:
     - blocks window.open popups / pop-unders (only same-site and share links such as t.me are allowed)
     - drops scripts and iframes that scripts inject from other sites (YouTube trailers are allowed)
     - blocks scripted clicks on links to other sites and old-style document.write ad injection
     - cancels scripted redirects to other sites (Chrome / Edge / Android Chrome); your own clicks still work
     - sets the site's built-in "developer OK" flag so opening DevTools does not send you back to the home page

Branding (brand.json + brand/ folder)
  The live site's name, logo and credits (HDPlay4u / HDHub4u / HubCloud) are replaced everywhere:
  page titles, meta tags, footer, header/footer logo, favicon, share text and the right-click menu credit.
  brand.json            { "name": "MovieDox", "hideTelegram": true, "hideShare": true, "hideLegalLinks": false }
  brand/logo.png        header + footer logo (transparent PNG, shown 50px tall)
  brand/favicon.png     browser tab icon
  brand/apple-touch.png iPhone home-screen icon
  To rebrand again: change the name in brand.json and replace the three PNGs (keep the file names).
  If brand/logo.png is missing, a text logo is generated from the name.
  hideTelegram   removes the Telegram buttons (header + footer "Join Telegram"); they link to the original site's channel
  hideShare      hides the Share buttons and the share dialog (WhatsApp / Telegram / X / Facebook)
  hideLegalLinks removes the footer links Privacy Policy / Terms / DMCA / Disclaimer (the original site's pages)
  Set any of them to true / false and restart the server.
  One-off name:  BRAND_NAME=Other node server.js   (PowerShell: $env:BRAND_NAME = "Other")

MX Player  (http://127.0.0.1:5500/mx)
  A free, ad-supported catalog from MX Player's own web API, ported from the Dart files mx_api / mx_models /
  mx_crypto. Files: mx-server.js (API client + encrypted search), mx.html, js/mx.js, css/mx.css.
  There is an "MX Player" pill after the platform logos on the home and catalog pages.
     - home rows (infinite scroll), search (with "Show more"), title page with player, quality switch
     - TV shows: seasons, episode list, "Next episode", autoplay-next when an episode ends
     - titles flagged DRM-protected are shown but not played
     - video goes through /_p/?k=mx : MX's Origin/Referer are used and every playlist/segment/key URL is rewritten
  Options:  MX_HOST=https://api.mxplayer.in (default)   MX_RSA_PUB=<pem>  (replace the search public key)
Prime Video  (http://127.0.0.1:5500/pv)
  A catalog + player backed by the net77.cc "pv" API, ported from the Dart files movie_api /
  movie_models. Files: pv-server.js (API client + signed stream links), pv.html, js/pv.js, css/pv.css.
  There is a real "Prime Video" pill after the Netflix logo on the home and catalog pages, replacing
  the old placeholder pill that just linked to this site's own ?tag=prime-video catalog filter.
     - home (banner slider + category rows), search, title page (movie or series) with player
     - TV shows: seasons, episode list, "Next episode"
     - quality switch (Auto / Full HD / Mid HD / Low HD) and subtitle tracks when the source provides them
     - Watch Later is kept in the browser's localStorage (not synced anywhere)
     - video goes through /_p/?k=pv : net52.cc's Origin/Referer are used and every playlist/segment URL is rewritten
  The session values in pv-server.js (SESSION_HASH / SESSION_KEY) identify a working account; if
  streams stop working, grab a fresh working link from the API and update those two constants.

Player (js/md-player.js + css/md-player.css, shared by /pv and /mx)
  Quality, audio language, captions (+ text size), speed, screen fit, 10s skip / double-tap, lock,
  picture-in-picture, full screen, next episode, resume position. Audio and caption choices depend on
  what each stream contains. Keys: space/k, arrows, m, f, c.

Touch: hold for 2x. In full screen, swipe up/down: right side volume, left side brightness.
Sleep timer: in the speed menu (15/30/60 min or end of video).
Library (/pv#/library, /mx#/library): My List and watch history, kept in this browser.
Install: open in Chrome on the device running the server, then menu > Install app / Add to Home screen.
My files (/local): play a video and .srt/.vtt subtitles from the device.


VERCEL DEPLOYMENT
=================
This ZIP now includes vercel.json, package.json and api/index.js for Vercel's Node.js
serverless runtime. Import the repository/ZIP into Vercel with Root Directory ./ and
Framework Preset Other. Leave Build Command and Output Directory empty; keep Install
Command automatic. The project uses Node.js 22.x.

Important deployment notes:
- The original local server is preserved: `node server.js` still runs on port 5500.
- Vercel routes requests through api/index.js and reads the existing HTML/CSS/JS/brand files.
- Stream range-host routing is stored in a first-party cookie so it can work across
  separate serverless invocations, rather than relying only on in-memory state.
- Vercel serverless functions have execution-time, response-size and bandwidth limits.
  Long video streams and high traffic may exceed Hobby-plan limits or become expensive;
  test playback with short clips before relying on this for production. A dedicated media
  delivery service may be needed for reliable high-volume video playback.
- Third-party catalogs and stream providers can change or block requests at any time.
  This deployment setup cannot guarantee availability or rights to any third-party content.
