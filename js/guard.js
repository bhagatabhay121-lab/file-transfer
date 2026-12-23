/* Local ad / popup / redirect guard. server.js injects this first in every page it serves. */
(function () {
  "use strict";
  var H = location.host;
  // hosts that are allowed to be opened / navigated to (share targets) and framed (trailers)
  var OPEN_OK = /(^|\.)(t\.me|telegram\.me|wa\.me|whatsapp\.com|facebook\.com|x\.com|twitter\.com)$/i;
  var FRAME_OK = /(^|\.)(youtube-nocookie\.com|youtube\.com)$/i;

  function host(u) { try { return new URL(u, location.href).host; } catch (e) { return ""; } }

  // 1. Popups and pop-unders: only same-site or share links may be opened by script
  var realOpen = window.open;
  window.open = function (u) {
    var h = u ? host(u) : "";
    if (u && (h === H || OPEN_OK.test(h))) return realOpen.apply(window, arguments);
    return null;
  };

  // 2. Scripts and iframes injected from other sites (ad loaders) are dropped
  function blocked(n) {
    if (!n || n.nodeType !== 1) return false;
    if (n.tagName === "SCRIPT") { var s = n.getAttribute("src"); return !!s && host(s) !== H; }
    if (n.tagName === "IFRAME") { var f = n.getAttribute("src"); return !(f && FRAME_OK.test(host(f))); }
    return false;
  }
  ["appendChild", "insertBefore"].forEach(function (k) {
    var orig = Node.prototype[k];
    Node.prototype[k] = function (n) { return blocked(n) ? n : orig.apply(this, arguments); };
  });
  try {
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        m.addedNodes.forEach(function (n) { if (blocked(n) && n.parentNode) n.parentNode.removeChild(n); });
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  // 3. document.write of scripts / iframes (old-style ad injection)
  var realWrite = document.write;
  document.write = function (s) {
    if (typeof s === "string" && /<(script|iframe)\b/i.test(s)) return;
    return realWrite.apply(document, arguments);
  };

  // 4. Scripted clicks on links to other sites (hidden <a target=_blank>.click() ad trick)
  var realClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var h = host(this.href);
    if (h && h !== H && !OPEN_OK.test(h)) return;
    return realClick.apply(this, arguments);
  };

  // 5. Redirects: cancel navigations to other sites that the user did not start
  try {
    if (window.navigation && navigation.addEventListener) {
      navigation.addEventListener("navigate", function (e) {
        try {
          if (e.userInitiated || !e.cancelable) return;
          var d = new URL(e.destination.url);
          if (d.origin !== location.origin && !OPEN_OK.test(d.host)) e.preventDefault();
        } catch (_) {}
      });
    }
  } catch (e) {}

  // 6. The page's anti-DevTools check sends you back to "/" if DevTools are open. The site has a
  //    built-in "developer OK" flag that turns that check off; set it before the page sets it to false.
  try {
    Object.defineProperty(window, "__PA_DEV_OK__", { configurable: true, get: function () { return true; }, set: function () {} });
  } catch (e) {}
})();
