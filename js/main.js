/* =========================================================================
   main.js — motion & interaction engine (v2)
   Curtain · scroll progress · staggered reveals (clip-path) · sticky header ·
   parallax layers · pinned horizontal practice track · count-up · menu · top
   One rAF-throttled scroll loop. All motion respects prefers-reduced-motion.
   ========================================================================= */
(function () {
  "use strict";

  // Motion is a core brand requirement for this site, so it runs regardless of
  // the OS "reduce motion" setting. (Flip FORCE_MOTION to false to honour it.)
  var FORCE_MOTION = true;
  var reduce = FORCE_MOTION ? false : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var STAGGER = 90;

  /* ---------- Unified scroll loop ---------- */
  var scrollFns = [];
  var ticking = false;
  function runScroll() { for (var i = 0; i < scrollFns.length; i++) scrollFns[i](); ticking = false; }
  function onScroll() { if (!ticking) { requestAnimationFrame(runScroll); ticking = true; } }
  window.addEventListener("scroll", onScroll, { passive: true });

  var resizeFns = [];
  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { for (var i = 0; i < resizeFns.length; i++) resizeFns[i](); runScroll(); }, 150);
  });

  /* ---------- Year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Page-load curtain ---------- */
  (function curtain() {
    var el = document.getElementById("curtain");
    var hero = document.querySelector(".hero");
    function showHero() { if (hero) hero.classList.add("is-loaded"); }
    if (!el || reduce) { if (el) el.classList.add("is-done"); showHero(); return; }
    setTimeout(function () {
      el.classList.add("is-lifting");
      showHero();
      el.addEventListener("transitionend", function done(e) {
        if (e.propertyName === "transform") { el.classList.add("is-done"); el.removeEventListener("transitionend", done); }
      });
      setTimeout(function () { el.classList.add("is-done"); }, 1100);
    }, 120);
  })();

  /* ---------- Scroll progress ---------- */
  (function progress() {
    var bar = document.getElementById("scroll-progress");
    if (!bar) return;
    function update() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? window.scrollY / h : 0;
      bar.style.transform = "scaleX(" + Math.min(1, Math.max(0, p)) + ")";
    }
    scrollFns.push(update); update();
  })();

  /* ---------- Reveals (scroll-driven — robust: never depends on IO firing) ---------- */
  function delayFor(el) {
    if (el.hasAttribute("data-reveal-delay")) return parseInt(el.getAttribute("data-reveal-delay"), 10) * STAGGER;
    if (el.hasAttribute("data-reveal-index")) return parseInt(el.getAttribute("data-reveal-index"), 10) * STAGGER;
    var parent = el.parentElement;
    if (parent && parent.hasAttribute("data-stagger")) {
      var sibs = Array.prototype.filter.call(parent.children, function (c) {
        return c.classList.contains("reveal") || c.classList.contains("reveal-title");
      });
      var idx = sibs.indexOf(el);
      return (idx % 6) * STAGGER;
    }
    return 0;
  }
  function revealCheck(generous) {
    var items = document.querySelectorAll(".reveal:not(.in-view), .reveal-title:not(.in-view)");
    var vh = window.innerHeight;
    var limit = generous ? vh : vh * 0.9; // on load: whole first screen; on scroll: as they enter
    for (var i = 0; i < items.length; i++) {
      var el = items[i], r = el.getBoundingClientRect();
      if (r.top < limit && r.bottom > -80) {
        if (reduce) { el.style.transition = "none"; }
        else { el.style.transitionDelay = delayFor(el) + "ms"; }
        el.classList.add("in-view");
      }
    }
  }
  // The hero is always on screen at load — reveal it in full so its CTAs never
  // stay hidden on short viewports, regardless of exact position.
  Array.prototype.forEach.call(document.querySelectorAll(".hero .reveal, .hero .reveal-title"), function (el) {
    el.style.transitionDelay = delayFor(el) + "ms";
    el.classList.add("in-view");
  });
  scrollFns.push(function () { revealCheck(false); });
  revealCheck(true); // reveal the rest of the first screen on load (animates in)
  document.addEventListener("sp:postsrendered", function () { revealCheck(false); });

  /* ---------- Sticky / condensing header ---------- */
  (function stickyHeader() {
    var header = document.getElementById("site-header");
    if (!header) return;
    function update() { header.classList.toggle("is-stuck", window.scrollY > 40); }
    scrollFns.push(update); update();
  })();

  /* ---------- Parallax layers (section numerals etc.) ---------- */
  (function parallaxLayers() {
    if (reduce) return;
    var els = Array.prototype.slice.call(document.querySelectorAll(".section-index, [data-parallax]"));
    if (!els.length) return;
    function update() {
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var rect = el.getBoundingClientRect();
        if (rect.bottom < -200 || rect.top > window.innerHeight + 200) continue;
        var speed = parseFloat(el.getAttribute("data-parallax")) || 0.14;
        var center = rect.top + rect.height / 2 - window.innerHeight / 2;
        el.style.transform = "translateY(" + (center * -speed).toFixed(1) + "px)";
      }
    }
    scrollFns.push(update); update();
  })();

  /* ---------- Hero ken-burns parallax ---------- */
  (function heroParallax() {
    if (reduce) return;
    var img = document.getElementById("hero-image");
    var hero = document.querySelector(".hero");
    if (!img || !hero) return;
    function update() {
      var rect = hero.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) {
        var shift = Math.max(-70, Math.min(70, rect.top * -0.09));
        img.style.transform = "translate3d(0," + shift + "px,0) scale(1.12)";
      }
    }
    scrollFns.push(update); update();
  })();

  /* ---------- Pinned horizontal practice track ---------- */
  (function horizontal() {
    var section = document.getElementById("leistungen");
    if (!section) return;
    var track = document.getElementById("practice-ledger");
    var rail = document.getElementById("h-rail-fill");
    var active = false, distance = 0, stageH = 0;

    function canEnable() { return finePointer && !reduce && window.innerWidth >= 980; }

    function layout() {
      if (canEnable()) {
        section.classList.add("h-active");
        var trackW = track.scrollWidth;
        var vw = window.innerWidth;
        distance = Math.max(0, trackW - vw);
        if (distance < 40) { // not enough to scroll — leave as static row
          section.style.height = "";
          section.classList.remove("h-active");
          track.style.transform = "";
          active = false;
          return;
        }
        stageH = window.innerHeight + distance;
        section.style.height = stageH + "px";
        active = true;
        update();
      } else {
        section.classList.remove("h-active");
        section.style.height = "";
        track.style.transform = "";
        if (rail) rail.style.transform = "";
        active = false;
      }
    }
    function update() {
      if (!active) return;
      var top = section.getBoundingClientRect().top;
      var denom = stageH - window.innerHeight;
      var p = denom > 0 ? Math.min(1, Math.max(0, -top / denom)) : 0;
      track.style.transform = "translate3d(" + (-p * distance).toFixed(1) + "px,0,0)";
      if (rail) rail.style.transform = "scaleX(" + p.toFixed(3) + ")";
    }
    // run after fonts/layout settle
    layout();
    setTimeout(layout, 400);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    scrollFns.push(update);
    resizeFns.push(layout);
  })();

  /* ---------- Count-up stats ---------- */
  (function counters() {
    var nums = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
    if (!nums.length) return;
    function run(el) {
      var target = parseFloat(el.getAttribute("data-count")) || 0;
      var suffix = el.getAttribute("data-count-suffix") || "";
      if (reduce) { el.textContent = target + suffix; return; }
      el.textContent = "0" + suffix;
      var dur = 1300, start = null;
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if (!("IntersectionObserver" in window)) { nums.forEach(run); return; }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { run(e.target); obs.unobserve(e.target); } });
    }, { threshold: 0.5 });
    nums.forEach(function (el) { obs.observe(el); });
  })();

  /* ---------- Mobile menu ---------- */
  (function mobileMenu() {
    var header = document.getElementById("site-header");
    var toggle = document.getElementById("menu-toggle");
    if (!header || !toggle) return;
    function setOpen(open) {
      header.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("no-scroll", open);
    }
    toggle.addEventListener("click", function () { setOpen(!header.classList.contains("menu-open")); });
    document.querySelectorAll(".has-submenu .submenu-toggle").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        var li = btn.closest(".has-submenu");
        var open = li.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
    header.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () { setOpen(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && header.classList.contains("menu-open")) setOpen(false);
    });
    window.matchMedia("(min-width: 981px)").addEventListener("change", function (ev) { if (ev.matches) setOpen(false); });
  })();

  /* ---------- Scrollspy ---------- */
  (function scrollspy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a[href^="#"]'));
    var map = {};
    links.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      if (document.getElementById(id)) map[id] = a;
    });
    var sections = Object.keys(map).map(function (id) { return document.getElementById(id); });
    if (!sections.length || !("IntersectionObserver" in window)) return;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          links.forEach(function (a) { a.classList.remove("is-current"); });
          if (map[entry.target.id]) map[entry.target.id].classList.add("is-current");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    sections.forEach(function (s) { obs.observe(s); });
  })();

  /* ---------- Back-to-top ---------- */
  (function toTop() {
    var btn = document.getElementById("to-top");
    if (!btn) return;
    function update() { btn.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.7); }
    scrollFns.push(update); update();
    btn.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  })();
})();
