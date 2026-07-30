/* =========================================================================
   posts.js — render the "Aktuelles" section from a static JSON file.
   Fully client-side, GitHub-Pages friendly. Each post is multilingual;
   fields fall back to German. Clicking a post opens an on-page modal
   (no per-post HTML files needed).
   ========================================================================= */
(function () {
  "use strict";

  var grid = document.getElementById("posts");
  var empty = document.getElementById("posts-empty");
  if (!grid) return;

  var POSTS = [];
  var CATEGORIES = [];
  var modal = null;
  var HOMEPAGE_LIMIT = 3; // homepage shows a teaser of the latest posts; full portal lives at /aktuelles/

  function lang() { return (window.SP && window.SP.lang) || "de"; }
  function locale() { return (window.SP && window.SP.locale) || "de-DE"; }
  function ui(key, fallback) {
    var v = window.SP && window.SP.t ? window.SP.t(key) : null;
    return v && v !== key ? v : fallback;
  }

  function pick(field) {
    if (field == null) return "";
    if (typeof field === "string") return field;
    return field[lang()] || field.de || field[Object.keys(field)[0]] || "";
  }

  function postUrl(post) {
    var rest = "/aktuelles/" + post.id + "/";
    return window.SP && window.SP.pathFor ? window.SP.pathFor(lang(), rest) : rest;
  }

  function assetUrl(path) {
    if (!path || /^(?:[a-z]+:)?\/\//i.test(path) || path.charAt(0) === "/") return path;
    return "/" + path.replace(/^\.?\//, "");
  }

  function catLabel(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return pick(CATEGORIES[i].label);
    return "";
  }

  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    try {
      return new Intl.DateTimeFormat(locale(), { day: "2-digit", month: "long", year: "numeric" }).format(d);
    } catch (e) { return iso; }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function paragraphs(text) {
    return String(text || "")
      .split(/\n{2,}/)
      .map(function (p) { return p.trim(); })
      .filter(Boolean)
      .map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; })
      .join("");
  }

  function render(animate) {
    grid.innerHTML = "";
    if (!POSTS.length) {
      grid.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }
    grid.hidden = false;
    if (empty) empty.hidden = true;

    POSTS.slice(0, HOMEPAGE_LIMIT).forEach(function (post, i) {
      var title = pick(post.title);
      var excerpt = pick(post.excerpt);
      var article = document.createElement("article");
      article.className = "cell post-cell reveal";
      if (animate) article.setAttribute("data-reveal-index", String(i % 3));

      var href = postUrl(post);
      var cat = post.category ? catLabel(post.category) : "";
      var html = "";
      if (post.image) {
        html += '<img class="post-thumb" src="' + esc(assetUrl(post.image)) + '" alt="" loading="lazy">';
      } else {
        html += '<div class="post-thumb post-thumb--ph"><span class="news-ph-word">' + esc(cat || "§") + "</span></div>";
      }
      html += '<p class="post-meta">';
      if (cat) html += '<span class="post-cat">' + esc(cat) + "</span>";
      html += '<span class="post-date">' + esc(fmtDate(post.date)) + "</span></p>";
      html += '<h3 class="post-title">' + esc(title) + "</h3>";
      if (excerpt) html += '<p class="post-excerpt">' + esc(excerpt) + "</p>";
      html += '<a class="post-link" href="' + esc(href) + '">' + esc(ui("news.readMore", "Akte öffnen")) + " &rarr;</a>";
      article.innerHTML = html;

      // Real href (crawlable, works with new-tab/middle-click/no-JS); a plain
      // left-click intercepts to open the on-page modal instead of navigating.
      article.querySelector(".post-link").addEventListener("click", function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openModal(post);
      });
      article.addEventListener("click", function (e) {
        if (e.target.closest(".post-link")) return;
        openModal(post);
      });

      if (!animate) article.classList.add("in");
      grid.appendChild(article);
    });

    if (animate) {
      // let main.js observe the freshly injected reveal cells
      document.dispatchEvent(new CustomEvent("sp:postsrendered"));
    }
  }

  /* ---------- Modal ---------- */
  var lastFocus = null;
  var closeTimer = null;
  var openPost = null;
  var LANDMARKS = ["#header", "#main", ".footer"];

  function buildModal() {
    modal = document.createElement("div");
    modal.className = "post-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "post-modal-title");
    modal.hidden = true;
    modal.innerHTML =
      '<div class="post-modal-backdrop" data-close></div>' +
      '<div class="post-modal-panel">' +
      '  <button class="post-modal-close" type="button" data-close aria-label="Schließen">&times;</button>' +
      '  <p class="post-date" data-field="date"></p>' +
      '  <h2 class="post-modal-title" id="post-modal-title" data-field="title"></h2>' +
      '  <img class="post-modal-img" data-field="image" alt="">' +
      '  <div class="post-modal-body" data-field="body"></div>' +
      "</div>";
    document.body.appendChild(modal);
    modal.addEventListener("click", function (e) {
      if (e.target.hasAttribute("data-close")) closeModal();
    });
  }

  function populateModal(post) {
    modal.querySelector('[data-field="date"]').textContent = fmtDate(post.date);
    modal.querySelector('[data-field="title"]').textContent = pick(post.title);
    var img = modal.querySelector('[data-field="image"]');
    if (post.image) {
      img.src = assetUrl(post.image); img.style.display = ""; img.alt = pick(post.title);
    } else {
      img.removeAttribute("src"); img.alt = ""; img.style.display = "none";
    }
    modal.querySelector('[data-field="body"]').innerHTML = paragraphs(pick(post.body) || pick(post.excerpt));
  }

  function backgroundInert(on) {
    LANDMARKS.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      if (on) { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); }
      else { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); }
    });
  }

  function focusables() {
    return Array.prototype.slice.call(
      modal.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
  }

  function openModal(post) {
    if (!modal) buildModal();
    clearTimeout(closeTimer); closeTimer = null;
    openPost = post;
    populateModal(post);

    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("no-scroll");
    backgroundInert(true);
    // Force a reflow so the open transition runs without depending on rAF
    // (rAF is throttled when the tab is hidden, which would leave the panel invisible).
    void modal.offsetWidth;
    modal.classList.add("is-open");
    modal.querySelector(".post-modal-close").focus();
    document.addEventListener("keydown", onKey);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    document.removeEventListener("keydown", onKey);
    backgroundInert(false);
    openPost = null;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () { modal.hidden = true; }, 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === "Escape") { closeModal(); return; }
    if (e.key !== "Tab") return;
    var f = focusables();
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- Load ---------- */
  function load() {
    fetch("/content/posts.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : { posts: [] }; })
      .catch(function () { return { posts: [] }; })
      .then(function (data) {
        POSTS = (data && data.posts) || [];
        CATEGORIES = (data && data.categories) || [];
        POSTS.sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
        render(true);
      });
  }

  document.addEventListener("sp:languagechange", function () {
    if (POSTS.length || (grid && grid.children.length)) render(false);
    if (openPost && modal && !modal.hidden) populateModal(openPost);
  });

  /* Safety: never let a page get frozen by a modal left open across a
     navigation. If the user opens a post modal (which sets `inert` on the
     header/main/footer) and then leaves — or the browser restores the page
     from the back/forward cache — the inert state could otherwise persist and
     make the whole page unclickable ("the posts don't open anymore"). Reset
     it on pagehide (before the bfcache snapshot) and on a restored pageshow. */
  function resetModalState() {
    document.body.classList.remove("no-scroll");
    backgroundInert(false);
    openPost = null;
    if (modal) { modal.classList.remove("is-open"); modal.hidden = true; }
    document.removeEventListener("keydown", onKey);
  }
  window.addEventListener("pagehide", resetModalState);
  window.addEventListener("pageshow", function (e) { if (e.persisted) resetModalState(); });

  load();
})();
