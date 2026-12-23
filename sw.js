// Makes the app installable. Nothing is cached, so edits show up on reload.
self.addEventListener("fetch", function (e) {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(function () {
    return new Response("<meta name=viewport content='width=device-width'><p>The local server isn't running. Start it with <b>node server.js</b>, then reload.</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }));
});
