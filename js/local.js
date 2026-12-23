/* Plays a video and subtitle files picked from the device. */
(function () {
  "use strict";
  var player = null, videoUrl = "", subs = [];
  var box = document.getElementById("box"), video = document.getElementById("vid"), msg = document.getElementById("msg");
  video.addEventListener("error", function () {
    if (!video.getAttribute("src")) return;
    msg.hidden = false; msg.textContent = "This browser can't play this video format. MP4 (H.264) and WebM work best.";
  });
  document.getElementById("vfile").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (player) { player.destroy(); location.reload(); return; }
    videoUrl = URL.createObjectURL(f);
    document.getElementById("name").textContent = f.name;
    box.hidden = false;
    player = MDPlayer({ box: box, video: video, msg: msg, direct: true, sources: [{ label: "Original file", url: videoUrl }], index: 0,
      subtitles: subs, proxy: function (u) { return u; }, key: "file_" + f.name + "_" + f.size });
    if (subs.length) player.caption(0);
    this.value = "";
  });
  document.getElementById("sfile").addEventListener("change", function () {
    var first = subs.length;
    Array.from(this.files).forEach(function (f) { subs.push({ label: f.name, url: URL.createObjectURL(f) }); });
    if (player && subs.length > first) player.caption(first);
    this.value = "";
  });
})();
