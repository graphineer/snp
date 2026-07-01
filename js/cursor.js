/* =========================================================================
   cursor.js — custom cursor + magnetic buttons (desktop, fine pointer only)
   Purely decorative; disabled on touch and prefers-reduced-motion.
   ========================================================================= */
(function () {
  "use strict";

  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fine || reduce) return;

  var dot = document.getElementById("cursor-dot");
  var ring = document.getElementById("cursor-ring");
  if (!dot || !ring) return;

  document.body.classList.add("has-cursor");

  var DARK = ".topbar, .stats, .contact-panel, .site-footer, .marquee, .hero";
  var HOVER = "a, button, summary, .cell, .post-cell, .magnetic, [data-lang], input, textarea, select, label";

  var mx = window.innerWidth / 2, my = window.innerHeight / 2;
  var rx = mx, ry = my, ready = false;

  window.addEventListener("mousemove", function (e) {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = "translate(" + mx + "px," + my + "px)";
    if (!ready) { ready = true; rx = mx; ry = my; document.body.classList.add("cursor-ready"); }
    var t = e.target;
    if (t && t.closest) {
      document.body.classList.toggle("cursor-hover", !!t.closest(HOVER));
      document.body.classList.toggle("cursor-dark", !!t.closest(DARK));
    }
  }, { passive: true });

  document.addEventListener("mouseleave", function () { document.body.classList.remove("cursor-ready"); });
  document.addEventListener("mouseenter", function () { document.body.classList.add("cursor-ready"); });

  (function loop() {
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    ring.style.transform = "translate(" + rx.toFixed(2) + "px," + ry.toFixed(2) + "px)";
    requestAnimationFrame(loop);
  })();

  /* ---------- Magnetic buttons ---------- */
  Array.prototype.forEach.call(document.querySelectorAll(".magnetic"), function (el) {
    var rect = null;
    el.addEventListener("mouseenter", function () { rect = el.getBoundingClientRect(); });
    el.addEventListener("mousemove", function (e) {
      if (!rect) rect = el.getBoundingClientRect();
      var relX = e.clientX - (rect.left + rect.width / 2);
      var relY = e.clientY - (rect.top + rect.height / 2);
      el.style.transform = "translate(" + (relX * 0.3).toFixed(1) + "px," + (relY * 0.45).toFixed(1) + "px)";
    });
    el.addEventListener("mouseleave", function () { el.style.transform = ""; rect = null; });
  });
})();
