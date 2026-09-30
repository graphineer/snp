/* =========================================================================
   main.js — clean motion layer
   Load-in (hero) + scroll reveals (robust, position-based) + progress +
   sticky header + count-up + mobile menu + scrollspy + back-to-top.
   Motion runs regardless of the OS reduce-motion setting (brand requirement).
   ========================================================================= */
(function () {
  "use strict";
  var mobileMQ = window.matchMedia("(max-width: 1120px)");
  function unit() { return mobileMQ.matches ? 55 : 90; }

  var scrollFns = [], ticking = false;
  function runScroll() { for (var i = 0; i < scrollFns.length; i++) scrollFns[i](); ticking = false; }
  function onScroll() { if (!ticking) { requestAnimationFrame(runScroll); ticking = true; } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { runScroll(); });

  // Custom smooth-scroll. Browsers make native scroll-behavior:smooth /
  // scrollIntoView({behavior:'smooth'}) INSTANT when the OS "reduce motion"
  // setting is on — this one always eases (animation is a brand requirement).
  function smoothScrollTo(targetY, duration) {
    var startY = window.scrollY;
    var maxY = document.documentElement.scrollHeight - window.innerHeight;
    var dist = Math.max(0, Math.min(targetY, maxY)) - startY;
    if (Math.abs(dist) < 2) return;
    var start = null;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      window.scrollTo(0, startY + dist * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function delay(el) {
    if (el.hasAttribute("data-load")) return (parseInt(el.getAttribute("data-load"), 10) || 0) * unit();
    if (el.hasAttribute("data-reveal-delay")) return (parseInt(el.getAttribute("data-reveal-delay"), 10) || 0) * unit();
    // Grid stagger only makes sense on multi-column layouts; on mobile the
    // items are stacked and each enters the viewport on its own.
    if (mobileMQ.matches) return 0;
    if (el.hasAttribute("data-reveal-index")) return (parseInt(el.getAttribute("data-reveal-index"), 10) || 0) * unit();
    var p = el.parentElement;
    if (p && p.hasAttribute("data-stagger")) {
      var sibs = Array.prototype.filter.call(p.children, function (c) { return c.classList.contains("reveal"); });
      return (sibs.indexOf(el) % 6) * unit();
    }
    return 0;
  }

  /* Year */
  var y = document.getElementById("year"); if (y) y.textContent = String(new Date().getFullYear());

  /* -----------------------------------------------------------------------
     Headline word-by-word reveal (hero title + section h-lg titles).
     Words are wrapped in spans on demand, from whatever text is currently
     in the DOM — i18n.js always resets textContent/innerHTML on a language
     change BEFORE dispatching sp:languagechange, so re-splitting there always
     reads fresh, correctly-translated text. splitHeadline is idempotent (it
     bails if .word spans already exist) so it's always safe to call.
     ----------------------------------------------------------------------- */
  var HERO_WORD_STAGGER = 55, SECTION_WORD_STAGGER = 35;

  function wrapWords(node) {
    var frag = document.createDocumentFragment();
    Array.prototype.forEach.call(node.childNodes, function (child) {
      if (child.nodeType === 3) {
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (part === "") return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var outer = document.createElement("span");
          outer.className = "word";
          var inner = document.createElement("span");
          inner.className = "word-inner";
          inner.textContent = part;
          outer.appendChild(inner);
          frag.appendChild(outer);
        });
      } else if (child.nodeType === 1) {
        var clone = child.cloneNode(false);
        clone.appendChild(wrapWords(child));
        frag.appendChild(clone);
      }
    });
    return frag;
  }
  /* Brand tittle: the red square from the logo becomes the dot on every
     lowercase "i" in a display heading (CSS .brand-i). Runs AFTER word
     wrapping — wrapping first would make each "i" its own .word and break
     the headline into separately animated fragments mid-word. Only the plain
     ASCII "i" is touched: the overlay geometry is measured from Fraunces, and
     accented variants (í, ï) carry a mark of their own. */
  function wrapChar(root, ch, cls) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue.indexOf(ch) !== -1 &&
          !(n.parentNode.classList && n.parentNode.classList.contains(cls))) nodes.push(n);
    }
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(ch).forEach(function (part, idx) {
        if (idx) {
          var mark = document.createElement("span");
          mark.className = cls;
          mark.textContent = ch;
          frag.appendChild(mark);
        }
        if (part) frag.appendChild(document.createTextNode(part));
      });
      node.parentNode.replaceChild(frag, node);
    });
  }
  function markTittles(root) { wrapChar(root, "i", "brand-i"); }

  /* The middots that separate practice areas, roles and languages carry the
     brand red as well — same mark, smaller job. Re-run after a language
     change, because i18n.js resets those elements to plain text. */
  var SEP_SELECTOR = ".lawyer-role, .stat-l, .lang-by";
  function markSeparators() {
    Array.prototype.forEach.call(document.querySelectorAll(SEP_SELECTOR), function (el) {
      wrapChar(el, "·", "brand-sep");
    });
  }
  markSeparators();
  document.addEventListener("sp:languagechange", markSeparators);
  function splitHeadline(el) {
    if (el.querySelector(".word")) return; // already split — avoid double-wrapping
    var frag = wrapWords(el);
    while (el.firstChild) el.removeChild(el.firstChild);
    el.appendChild(frag);
    markTittles(el);
  }
  function revealHeadline(el, baseDelay) {
    splitHeadline(el);
    Array.prototype.forEach.call(el.querySelectorAll(".word-inner"), function (w, i) {
      w.style.transitionDelay = (baseDelay + i * HERO_WORD_STAGGER) + "ms";
    });
    el.classList.add("split-in");
  }
  function revealSectionHeadline(el, instant) {
    splitHeadline(el);
    Array.prototype.forEach.call(el.querySelectorAll(".word-inner"), function (w, i) {
      if (instant) w.classList.add("no-anim");
      else w.style.transitionDelay = (i * SECTION_WORD_STAGGER) + "ms";
    });
    el.classList.add("split-in");
  }
  // Re-split whenever the language changes — i18n.js has already flattened
  // the element back to plain (translated) text by the time this fires.
  document.addEventListener("sp:languagechange", function () {
    Array.prototype.forEach.call(document.querySelectorAll(".hero-title, .h-lg"), splitHeadline);
  });

  /* Hero: ken-burns + staggered load-in */
  var hero = document.querySelector(".hero"); if (hero) hero.classList.add("ready");
  setTimeout(function () {
    Array.prototype.forEach.call(document.querySelectorAll(".load"), function (el) {
      var baseDelay = delay(el);
      if (el.classList.contains("hero-title")) revealHeadline(el, baseDelay);
      else { el.style.transitionDelay = baseDelay + "ms"; el.classList.add("in"); }
    });
  }, 60);

  /* Scroll reveals (position-based — never depends on IO) */
  function revealCheck(gen) {
    var items = document.querySelectorAll(".reveal:not(.in)");
    var vh = window.innerHeight;
    // Trigger a touch before the element is fully in view so it rises into
    // place. Generous full-height limit for the on-load first-screen pass.
    var lim = gen ? vh : vh * 0.92;
    for (var i = 0; i < items.length; i++) {
      var el = items[i], r = el.getBoundingClientRect();
      if (r.top >= lim || r.bottom <= 0) continue;
      // Only skip the animation when we've genuinely flown past the element
      // (its top is already above the viewport). Everything entering normally
      // from the bottom animates — the previous guard was far too aggressive
      // and killed the animation for ordinary scrolling.
      var fast = !gen && r.top < 0;
      if (fast) {
        el.classList.add("no-anim");
      } else {
        el.style.transitionDelay = delay(el) + "ms";
      }
      el.classList.add("in");

      var heading = el.classList.contains("h-lg") ? el : el.querySelector(".h-lg");
      if (heading) revealSectionHeadline(heading, fast);
    }
  }
  scrollFns.push(function () { revealCheck(false); });
  revealCheck(true);
  document.addEventListener("sp:postsrendered", function () { revealCheck(false); });

  /* Scroll progress */
  var prog = document.getElementById("progress");
  if (prog) scrollFns.push(function () {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    prog.style.transform = "scaleX(" + Math.min(1, Math.max(0, h > 0 ? window.scrollY / h : 0)) + ")";
  });

  /* Sticky header */
  var header = document.getElementById("header");
  if (header) scrollFns.push(function () { header.classList.toggle("stuck", window.scrollY > 30); });

  /* The hero slides up underneath the translucent header, so it needs the
     header's live height (it changes with the logo size and breakpoints). */
  if (header) {
    var setHeaderH = function () {
      document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px");
    };
    setHeaderH();
    window.addEventListener("resize", setHeaderH);
    if (window.ResizeObserver) new ResizeObserver(setHeaderH).observe(header);
  }

  /* On phones — and any short viewport, e.g. a phone held sideways — the
     header gets out of the way while scrolling down and returns on the
     first scroll up. Never while the menu is open. */
  if (header) {
    var shortMQ = window.matchMedia("(max-width: 1120px), (max-height: 560px)");
    var lastY = window.scrollY;
    var headerAway = function (y) {
      if (!shortMQ.matches || y <= header.offsetHeight || header.classList.contains("menu-open")) {
        lastY = y;
        return false;
      }
      var dy = y - lastY;
      // Ignore finger jitter; lastY stays put so small moves still add up.
      if (Math.abs(dy) < 6) return header.classList.contains("header-away");
      lastY = y;
      return dy > 0 && y > header.offsetHeight * 2;
    };
    scrollFns.push(function () {
      header.classList.toggle("header-away", headerAway(window.scrollY));
    });
  }

  /* Practice areas: one short sentence stays visible, the rest of the
     description becomes a bullet list behind a toggle. Built from the card's
     own (translated) paragraph, which stays as the no-JS fallback, and
     rebuilt after every language switch since i18n.js rewrites that text. */
  (function () {
    var cards = document.querySelectorAll(".card");
    if (!cards.length) return;
    function tr(key, fallback) {
      var v = window.SP && typeof window.SP.t === "function" ? window.SP.t(key) : "";
      return v && v !== key ? v : fallback;
    }
    // Sentence ends followed by an upper-case letter — so abbreviations like
    // "z. B." or "т. е." (next word lower-case) never split a point in two.
    var SPLIT = /(?<=[.!?])\s+(?=\p{Lu})/u;
    function build(card, i) {
      var src = card.querySelector(".card-text");
      if (!src) return;
      var old = card.querySelectorAll(".card-lead, .card-toggle, .card-more");
      Array.prototype.forEach.call(old, function (n) { n.remove(); });
      var parts = src.textContent.trim().split(SPLIT).filter(Boolean);
      if (parts.length < 2) { src.hidden = false; return; }
      src.hidden = true;

      var lead = document.createElement("p");
      lead.className = "card-lead";
      lead.textContent = parts[0];

      var id = "card-more-" + i;
      var more = document.createElement("div");
      more.className = "card-more";
      more.id = id;
      var inner = document.createElement("div");
      inner.className = "card-more-inner";
      var ul = document.createElement("ul");
      ul.className = "card-points";
      parts.slice(1).forEach(function (s) {
        var li = document.createElement("li");
        li.textContent = s;
        ul.appendChild(li);
      });
      inner.appendChild(ul);
      more.appendChild(inner);

      var open = card.classList.contains("is-open");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card-toggle";
      btn.setAttribute("aria-controls", id);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      var label = document.createElement("span");
      label.textContent = open ? tr("services.less", "Weniger anzeigen") : tr("services.more", "Mehr erfahren");
      var icon = document.createElement("span");
      icon.className = "card-toggle-icon";
      icon.setAttribute("aria-hidden", "true");
      btn.appendChild(label);
      btn.appendChild(icon);
      btn.addEventListener("click", function () {
        var nowOpen = !card.classList.contains("is-open");
        card.classList.toggle("is-open", nowOpen);
        btn.setAttribute("aria-expanded", nowOpen ? "true" : "false");
        label.textContent = nowOpen ? tr("services.less", "Weniger anzeigen") : tr("services.more", "Mehr erfahren");
      });

      src.insertAdjacentElement("afterend", lead);
      lead.insertAdjacentElement("afterend", more);
      more.insertAdjacentElement("afterend", btn);
    }
    function buildAll() { Array.prototype.forEach.call(cards, build); }
    buildAll();
    document.addEventListener("sp:languagechange", buildAll);
  })();

  /* Count-up */
  (function () {
    var nums = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
    if (!nums.length) return;
    function run(el) {
      var target = parseFloat(el.getAttribute("data-count")) || 0, dur = 1300, start = null;
      el.textContent = "0";
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      setTimeout(function () { el.textContent = target; }, dur + 400); // safety: always land on target
    }
    function check() {
      nums = nums.filter(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.85 && r.bottom > 0) { run(el); return false; }
        return true;
      });
    }
    scrollFns.push(check);
  })();

  /* Review placeholders + future API loader.
     The static HTML deliberately contains no copied ratings or testimonials.
     When data-reviews-endpoint is set on [data-reviews-root], this loader calls:
       GET <endpoint>?lang=de&rating=5&limit=3
     The endpoint should be a same-origin server proxy; provider credentials
     must never be exposed in this client file. Expected JSON:
       {
         "platforms": {
           "google": { "score": 5, "count": 11 },
           "anwalt": { "score": 5, "count": 8 }
         },
         "reviews": [{
           "author": "...", "source": "Google", "rating": 5,
           "text": "...", "languageLabel": "Original auf Deutsch",
           "translated": false
         }]
       }
     Only five-star entries are rendered. Text is inserted via textContent, and
     translations must be labelled by the API instead of being presented as
     originals. Without an endpoint the skeletons remain a quiet placeholder,
     not an indefinitely announced loading state. */
  (function () {
    var root = document.querySelector("[data-reviews-root]");
    if (!root) return;
    var endpoint = (root.getAttribute("data-reviews-endpoint") || "").trim();
    var list = root.querySelector("[data-review-list]");
    var status = root.querySelector("[data-review-status]");
    var announcement = root.querySelector("[data-review-announcement]");
    if (!list) return;

    function tr(key, fallback) {
      var value = window.SP && typeof window.SP.t === "function" ? window.SP.t(key) : "";
      return value && value !== key ? value : fallback;
    }
    function setState(state, busy) {
      root.setAttribute("data-reviews-state", state);
      list.setAttribute("aria-busy", busy ? "true" : "false");
    }
    function setStatus(key, fallback) {
      var message = tr(key, fallback);
      if (status) {
        status.textContent = message;
        status.setAttribute("data-i18n", key);
      }
      if (announcement) {
        announcement.textContent = message;
        announcement.setAttribute("data-i18n", key);
      }
    }
    function empty(el) {
      while (el.firstChild) el.removeChild(el.firstChild);
    }
    function number(value, digits) {
      var locale = window.SP && window.SP.locale ? window.SP.locale : document.documentElement.lang;
      try {
        return new Intl.NumberFormat(locale, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(value);
      } catch (e) {
        return Number(value).toFixed(digits);
      }
    }
    function renderPlatform(name, data) {
      var host = root.querySelector('[data-review-platform="' + name + '"]');
      if (!host || !data) return;
      // Number(null) is 0, and isFinite(0) is true — an unverified platform
      // (score/count left null in the JSON on purpose) would otherwise render
      // as "0.0 / 5 · 0 reviews", asserting a fact nobody confirmed. Require
      // an actual number before treating either value as present.
      var hasScore = typeof data.score === "number" && isFinite(data.score);
      var hasCount = typeof data.count === "number" && isFinite(data.count);
      if (!hasScore && !hasCount) return;
      // Keep the Google figure in the Fokus stats in step with the live rating.
      if (name === "google" && hasScore) {
        var statScore = document.querySelector("[data-stat-google]");
        if (statScore) statScore.textContent = number(data.score, 1);
      }
      empty(host);
      host.removeAttribute("aria-hidden");
      if (hasScore) {
        var scoreEl = document.createElement("span");
        scoreEl.className = "review-score";
        scoreEl.textContent = data.scoreLabel || (number(data.score, 1) + " / 5");
        host.appendChild(scoreEl);
      }
      if (hasCount) {
        var countEl = document.createElement("span");
        countEl.className = "review-platform-count";
        countEl.textContent = data.countLabel || (number(data.count, 0) + " " + tr("reviews.countNoun", "Bewertungen"));
        host.appendChild(countEl);
      }
    }
    function reviewCard(review) {
      var card = document.createElement("article");
      card.className = "review-card";

      var top = document.createElement("div");
      top.className = "review-card-top";
      var stars = document.createElement("span");
      stars.className = "review-stars";
      stars.setAttribute("aria-label", tr("reviews.starsAria", "5 von 5 Sternen"));
      stars.textContent = "★★★★★";
      var language = document.createElement("span");
      language.className = "review-language";
      language.textContent = review.languageLabel || (review.translated
        ? tr("reviews.translationLabel", "Übersetzung")
        : tr("reviews.originalLabel", "Original"));
      top.appendChild(stars);
      top.appendChild(language);

      var quote = document.createElement("blockquote");
      quote.textContent = review.text;
      var author = document.createElement("p");
      author.className = "review-author";
      author.textContent = review.author || tr("reviews.anonymous", "Anonym");
      if (review.source) {
        var source = document.createElement("span");
        source.textContent = " · " + review.source;
        author.appendChild(source);
      }

      card.appendChild(top);
      card.appendChild(quote);
      card.appendChild(author);
      return card;
    }
    /* Source: a curated static file the firm maintains itself
       (content/reviews.json) — Google and anwalt.de have no public API that may
       be scraped into a page, so ratings/quotes are entered by hand from the
       real profiles. Set data-reviews-endpoint to override with a server proxy. */
    function buildUrl() {
      if (!endpoint) return "/content/reviews.json";
      var url = new URL(endpoint, window.location.origin);
      var lang = window.SP && window.SP.lang ? window.SP.lang : document.documentElement.lang;
      url.searchParams.set("lang", lang);
      url.searchParams.set("rating", "5");
      url.searchParams.set("limit", "3");
      return url.toString();
    }
    // Resolve a review's text for the page language and tell the caller whether
    // what it got is a translation, so it can never be shown as the original.
    function resolveText(review) {
      var lang = (window.SP && window.SP.lang) || document.documentElement.lang || "de";
      var origin = review.lang || review.originalLang || "de";
      if (typeof review.text === "string") {
        return { text: review.text, translated: !!review.translated };
      }
      var t = review.text || {};
      if (t[lang] && String(t[lang]).trim()) return { text: t[lang], translated: lang !== origin };
      var fallback = t[origin] || t.de || t[Object.keys(t)[0]] || "";
      return { text: fallback, translated: false }; // original shown — never mislabel
    }
    function loadReviews() {
      setState("loading", true);
      setStatus("reviews.loading", "Bewertungen werden geladen.");
      fetch(buildUrl(), { headers: { Accept: "application/json" }, credentials: "same-origin" })
        .then(function (response) {
          if (!response.ok) throw new Error("Reviews source returned " + response.status);
          return response.json();
        })
        .then(function (payload) {
          payload = payload || {};
          var platforms = payload.platforms || {};
          renderPlatform("google", platforms.google);
          renderPlatform("anwalt", platforms.anwalt);
          var reviews = (Array.isArray(payload.reviews) ? payload.reviews : [])
            .map(function (review) {
              var r = resolveText(review);
              return { author: review.author, source: review.source, rating: review.rating,
                       text: r.text, translated: r.translated, languageLabel: review.languageLabel };
            })
            .filter(function (review) { return Number(review.rating) === 5 && review.text && review.text.trim(); })
            .slice(0, 3);

          // Always drop the loading skeletons — an unfilled section must look
          // deliberately empty, never permanently "loading".
          empty(list);
          if (!reviews.length) {
            setState("empty", false);
            setStatus("reviews.empty", "Derzeit sind keine freigegebenen 5-Sterne-Bewertungen verfügbar.");
            return;
          }
          reviews.forEach(function (review) { list.appendChild(reviewCard(review)); });
          setState("ready", false);
          setStatus("reviews.ready", "Verifizierte 5-Sterne-Bewertungen aus den angebundenen Profilen.");
        })
        .catch(function () {
          empty(list);
          setState("error", false);
          setStatus("reviews.error", "Die Bewertungsprofile sind direkt über die Plattformkarten erreichbar.");
        });
    }
    /* anwalt.de: the firm's official review widget. Its script is only
       requested once the section is near the viewport (a third-party call),
       and the average/count it prints are copied into the anwalt.de card so
       the card never shows a figure the platform itself does not. */
    (function () {
      var host = root.querySelector("[data-anwalt-widget]");
      if (!host) return;
      var loaded = false;
      function readScore() {
        var m = (host.textContent || "").match(/(\d+[.,]\d)\s+aus\s+(\d+)/);
        if (!m) return false;
        renderPlatform("anwalt", { score: parseFloat(m[1].replace(",", ".")), count: parseInt(m[2], 10) });
        root.setAttribute("data-anwalt-ready", "");
        return true;
      }
      function load() {
        if (loaded) return;
        loaded = true;
        new MutationObserver(function (records, observer) {
          if (readScore()) observer.disconnect();
        }).observe(host, { childList: true, subtree: true });
        var script = document.createElement("script");
        script.async = true;
        script.src = host.getAttribute("data-anwalt-widget");
        document.body.appendChild(script);
      }
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); }
        }, { rootMargin: "600px 0px" });
        io.observe(host);
      } else {
        load();
      }
      document.addEventListener("sp:languagechange", readScore); // re-label the count
    })();

    document.addEventListener("sp:languagechange", function () {
      if (root.getAttribute("data-reviews-state") !== "loading") loadReviews();
    });

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadReviews);
    else loadReviews();
  })();

  /* Mobile menu */
  (function () {
    var burger = document.getElementById("burger");
    if (!header || !burger) return;
    var nav = header.querySelector(".nav");
    var drawerMQ = window.matchMedia("(max-width: 1120px)");

    function syncDrawerAccess(open) {
      if (!nav) return;
      if (drawerMQ.matches) {
        nav.toggleAttribute("inert", !open);
        nav.setAttribute("aria-hidden", open ? "false" : "true");
      } else {
        nav.removeAttribute("inert");
        nav.removeAttribute("aria-hidden");
      }
    }

    function set(open) {
      var wasOpen = header.classList.contains("menu-open");
      if (!open && wasOpen && nav && nav.contains(document.activeElement)) burger.focus();
      header.classList.toggle("menu-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("lock", open);
      syncDrawerAccess(open);
      if (open && nav) {
        requestAnimationFrame(function () {
          var firstLink = nav.querySelector(".nav-list a");
          if (firstLink) firstLink.focus();
        });
      }
      if (!open) {
        var ld = document.getElementById("lang-drawer");
        var ldt = document.getElementById("lang-drawer-trigger");
        if (ld) ld.classList.remove("open");
        if (ldt) ldt.setAttribute("aria-expanded", "false");
      }
    }
    burger.addEventListener("click", function () { set(!header.classList.contains("menu-open")); });
    var backdrop = document.getElementById("nav-backdrop");
    if (backdrop) backdrop.addEventListener("click", function () { set(false); });
    document.querySelectorAll(".nav-list a").forEach(function (a) { a.addEventListener("click", function () { set(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        set(false);
        return;
      }
      if (e.key !== "Tab" || !header.classList.contains("menu-open") || !nav) return;
      var navFocus = Array.prototype.slice.call(nav.querySelectorAll("a[href], button:not([disabled])")).filter(function (el) {
        return !el.closest("[inert]") && getComputedStyle(el).visibility !== "hidden";
      });
      if (!navFocus.length) return;
      var first = navFocus[0];
      var last = navFocus[navFocus.length - 1];
      if (!e.shiftKey && document.activeElement === burger) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        burger.focus();
      } else if (e.shiftKey && document.activeElement === burger) {
        e.preventDefault();
        last.focus();
      }
    });
    drawerMQ.addEventListener("change", function () { set(false); });
    syncDrawerAccess(false);
  })();

  /* Language dropdowns — desktop trigger (header) + drawer trigger (mobile menu) */
  (function () {
    var LANG_NAMES = { de: "Deutsch", en: "English", ru: "Русский", ua: "Українська", bg: "Български", mk: "Македонски" };
    var instances = [];

    function wire(ddId, trId, curId, showFullName) {
      var dd = document.getElementById(ddId);
      var tr = document.getElementById(trId);
      var cur = curId ? document.getElementById(curId) : null;
      var menu = dd ? dd.querySelector("ul") : null;
      if (!dd || !tr) return;
      function syncMenu(opened) {
        if (!menu) return;
        menu.toggleAttribute("inert", !opened);
        menu.setAttribute("aria-hidden", opened ? "false" : "true");
      }
      function close() {
        dd.classList.remove("open");
        tr.setAttribute("aria-expanded", "false");
        syncMenu(false);
      }
      function open() {
        dd.classList.add("open");
        tr.setAttribute("aria-expanded", "true");
        syncMenu(true);
      }
      tr.addEventListener("click", function (e) {
        e.stopPropagation();
        if (dd.classList.contains("open")) close(); else open();
      });
      document.addEventListener("click", function (e) { if (!dd.contains(e.target)) close(); });
      instances.push({
        close: close,
        setLabel: function (l) {
          if (!cur) return;
          cur.textContent = showFullName ? (LANG_NAMES[l] || LANG_NAMES.de) : (l || "de").toUpperCase();
        },
      });
      syncMenu(false);
    }

    wire("lang", "lang-trigger", "lang-current", false);
    wire("lang-drawer", "lang-drawer-trigger", "lang-drawer-current", true);

    function apply(l) { instances.forEach(function (i) { i.setLabel(l); }); }
    apply(window.SP && window.SP.lang);
    document.addEventListener("sp:languagechange", function (e) {
      apply(e.detail && e.detail.lang);
      instances.forEach(function (i) { i.close(); });
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") instances.forEach(function (i) { i.close(); }); });
  })();

  /* Scrollspy — highlights the nav item for the section in view. A link's
     target section id comes from its "#hash" href, or from a data-spy attribute
     when the link navigates elsewhere (e.g. "Aktuelles" points at the /aktuelles/
     page but still lights up while its homepage teaser section is on screen). */
  (function () {
    var links = Array.prototype.slice.call(document.querySelectorAll(".nav-list a"));
    function spyId(a) {
      var href = a.getAttribute("href") || "";
      return href.charAt(0) === "#" ? href.slice(1) : (a.getAttribute("data-spy") || "");
    }
    var entries = links.map(function (a) {
      var sec = spyId(a) ? document.getElementById(spyId(a)) : null;
      return sec ? { a: a, id: sec.id, sec: sec } : null;
    }).filter(Boolean);
    if (!entries.length) return;
    scrollFns.push(function () {
      var y = window.scrollY + window.innerHeight * 0.35, cur = null;
      entries.forEach(function (e) { if (e.sec.offsetTop <= y) cur = e.id; });
      links.forEach(function (a) { a.classList.toggle("current", !!cur && spyId(a) === cur); });
    });
  })();

  /* Impressum accordion — SMOOTH_ACCORDION_JS_HEIGHT.
     Drive the open/close height animation from JS instead of the pure-CSS
     grid-template-rows trick, which only animated on the first toggle (on
     close the UA re-applies content-visibility:hidden to the <details>'s
     children, killing the collapse transition and every subsequent open).
     We measure .disclosure-inner's natural height and transition height
     0<->measured, sequencing the native <details> open state so the CLOSE
     animation can finish before the content is hidden: on close we keep
     open=true, run the collapse, then clear open on transitionend.
     Also bring it into view on open — it lives at the very bottom of the
     page, so expanding it can push the just-revealed content below the
     (short) viewport with no cue anything happened; ease the page up so the
     summary settles near the top. Uses the custom smoothScrollTo so it still
     eases with the OS "reduce motion" setting on (a brand requirement). */
  (function () {
    var details = document.getElementById("impressum");
    if (!details) return;
    var sum = details.querySelector(".disclosure-sum");
    var inner = details.querySelector(".disclosure-inner");
    if (!sum || !inner) return;

    var DUR = 450; // ms — matches the CSS `transition: height 0.45s`.
    var animating = false;

    function scrollIntoViewOnOpen() {
      var pad = parseInt(getComputedStyle(document.documentElement).scrollPaddingTop, 10) || 24;
      var targetY = sum.getBoundingClientRect().top + window.scrollY - pad - 16;
      // Wait a frame so the open animation has started, then ease up.
      requestAnimationFrame(function () { smoothScrollTo(targetY, 550); });
    }

    function afterTransition(cb) {
      var done = false;
      function fire() { if (done) return; done = true; inner.removeEventListener("transitionend", onEnd); cb(); }
      function onEnd(e) { if (e.target === inner && e.propertyName === "height") fire(); }
      inner.addEventListener("transitionend", onEnd);
      // Fallback in case transitionend never fires (throttled/hidden tab, or
      // a zero-height panel): resolve slightly after the nominal duration.
      setTimeout(fire, DUR + 80);
    }

    function openPanel() {
      animating = true;
      details.open = true;            // reveal markup so it's measurable + fires `toggle`
      inner.style.height = "0px";     // start collapsed
      // Force a reflow so the browser registers the 0px start before we grow.
      void inner.offsetHeight;
      inner.style.height = inner.scrollHeight + "px";
      afterTransition(function () {
        // Let it size naturally afterwards (e.g. on resize / column reflow).
        if (details.open) inner.style.height = "auto";
        animating = false;
      });
      scrollIntoViewOnOpen();
    }

    function closePanel() {
      animating = true;
      // Pin the current pixel height, then collapse to 0 on the next frame.
      inner.style.height = inner.scrollHeight + "px";
      void inner.offsetHeight;
      inner.style.height = "0px";
      afterTransition(function () {
        details.open = false;         // now safe to hide the content
        inner.style.height = "";      // hand control back to the CSS resting state
        animating = false;
      });
    }

    // Intercept the summary click so WE control open/close timing. Native
    // <details> would flip `open` instantly (snapping the close); preventing
    // the default lets the close animation play first.
    sum.addEventListener("click", function (e) {
      e.preventDefault();
      if (animating) return;          // ignore rapid re-clicks mid-animation
      if (details.open) closePanel(); else openPanel();
    });

    // In-page links into the Impressum (e.g. Andrii Krasovytskyi's
    // supplementary disclosures) must open the collapsed panel first — a
    // plain jump would land on hidden content.
    document.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#impressum"]') : null;
      if (!a) return;
      var target = document.getElementById(a.getAttribute("href").slice(1));
      if (!target || !details.contains(target)) return;
      e.preventDefault();
      if (history.replaceState) history.replaceState(null, "", "#" + target.id);
      if (!details.open) openPanel();
      if (target === details) return;
      setTimeout(function () {
        var pad = parseInt(getComputedStyle(document.documentElement).scrollPaddingTop, 10) || 24;
        smoothScrollTo(target.getBoundingClientRect().top + window.scrollY - pad - 16, 550);
      }, DUR + 40);
    });
  })();

  /* Lawyer cards with extra detail behind a toggle (currently Andrii
     Krasovytskyi's). The label's data-i18n key is swapped too, so a language
     switch while it's open keeps the right wording. */
  (function () {
    Array.prototype.forEach.call(document.querySelectorAll("[data-expand]"), function (item) {
      var btn = item.querySelector(".desk-toggle");
      var label = btn && btn.querySelector("[data-i18n]");
      if (!btn || !label) return;
      btn.addEventListener("click", function () {
        var open = !item.classList.contains("is-open");
        item.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        var key = open ? "services.less" : "services.more";
        var text = window.SP && typeof window.SP.t === "function" ? window.SP.t(key) : "";
        label.setAttribute("data-i18n", key);
        label.textContent = text && text !== key ? text : (open ? "Weniger anzeigen" : "Mehr erfahren");
      });
    });
  })();

  /* Back to top */
  (function () {
    var tt = document.getElementById("to-top");
    if (!tt) return;
    scrollFns.push(function () { tt.classList.toggle("show", window.scrollY > window.innerHeight * 0.7); });
    tt.addEventListener("click", function () { smoothScrollTo(0, 600); });
  })();

  /* News page — category filter + text search + "show more" (only /aktuelles/).
     Every card is baked with data-category + data-search; changing the filter or
     query fades non-matching cards out (transition), hides them once the fade
     ends, and fades matching ones in with a gentle stagger. The grid shows a
     window of STEP cards; "show more" grows it. The featured lead is always
     shown when it matches (it's not part of the load-more window). Runs
     regardless of the OS reduce-motion flag, like the rest of the site. */
  (function () {
    var page = document.querySelector(".news-page");
    var grid = document.getElementById("news-grid");
    if (!page || !grid) return;
    var catSelect = document.getElementById("news-cat");
    var fromInput = document.getElementById("news-from");
    var toInput = document.getElementById("news-to");
    var searchInput = document.getElementById("news-search");
    var resetBtn = document.getElementById("news-reset");
    var filterBox = document.getElementById("news-filterbox");
    var filterTrigger = document.getElementById("news-filter-trigger");
    var filterCount = document.getElementById("news-filter-count");
    var loadMoreBtn = document.getElementById("news-loadmore");
    var emptyEl = document.getElementById("news-empty");
    var featured = page.querySelector(".news-featured");
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".news-card"));
    var HIDE_MS = 470;
    var STEP = 6;
    var shownLimit = STEP;

    function show(el, i) {
      if (el._hideT) { clearTimeout(el._hideT); el._hideT = null; }
      el.hidden = false;
      el.classList.remove("no-anim"); // a fast-scroll reveal may have frozen its transition
      void el.offsetWidth;            // reflow so the fade-in actually transitions
      el.style.transitionDelay = (i * (mobileMQ.matches ? 28 : 40)) + "ms";
      el.classList.remove("filtered-out");
      el.classList.add("in");         // visible even if it was never scroll-revealed
    }
    function hide(el) {
      el.classList.remove("no-anim");
      el.style.transitionDelay = "0ms";
      el.classList.add("filtered-out");
      if (el._hideT) clearTimeout(el._hideT);
      el._hideT = setTimeout(function () {
        if (el.classList.contains("filtered-out")) el.hidden = true;
        el._hideT = null;
      }, HIDE_MS);
    }

    function cat() { return catSelect ? catSelect.value : "all"; }
    function query() { return searchInput ? searchInput.value.trim().toLowerCase() : ""; }
    function from() { return fromInput ? fromInput.value : ""; } // ISO "YYYY-MM-DD" or ""
    function to() { return toInput ? toInput.value : ""; }
    function anyFilter() { return cat() !== "all" || !!query() || !!from() || !!to(); }

    // ISO date strings compare correctly with < / > lexicographically.
    function matches(el) {
      var c = cat();
      if (c !== "all" && (el.getAttribute("data-category") || "") !== c) return false;
      var q = query();
      if (q && (el.getAttribute("data-search") || "").indexOf(q) === -1) return false;
      var d = el.getAttribute("data-date") || "";
      if (d) { var f = from(), t = to(); if (f && d < f) return false; if (t && d > t) return false; }
      return true;
    }

    function recompute() {
      var vis = 0;
      var featuredMatch = !!featured && matches(featured);
      if (featured) { featuredMatch ? show(featured, vis++) : hide(featured); }
      var matched = cards.filter(matches);
      cards.forEach(function (c) {
        var mi = matched.indexOf(c);
        if (mi !== -1 && mi < shownLimit) show(c, vis++);
        else hide(c);
      });
      if (loadMoreBtn) loadMoreBtn.hidden = matched.length <= shownLimit;
      if (emptyEl) emptyEl.hidden = featuredMatch || matched.length > 0;
      if (resetBtn) resetBtn.hidden = !anyFilter();
      // Badge on the trigger: how many dropdown filters are set (search shows itself).
      var n = (cat() !== "all" ? 1 : 0) + (from() ? 1 : 0) + (to() ? 1 : 0);
      if (filterCount) { filterCount.textContent = String(n); filterCount.hidden = n === 0; }
      if (filterTrigger) filterTrigger.classList.toggle("has-filters", n > 0);
    }
    function onFilterChange() { shownLimit = STEP; recompute(); }

    /* Dropdown open/close — same pattern as the language dropdowns: toggle on
       the trigger, close on outside click / Escape. Changing a value inside
       does NOT close it, so a user can set category + both dates in one go. */
    if (filterBox && filterTrigger) {
      var closeMenu = function () { filterBox.classList.remove("open"); filterTrigger.setAttribute("aria-expanded", "false"); };
      filterTrigger.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = filterBox.classList.toggle("open");
        filterTrigger.setAttribute("aria-expanded", open ? "true" : "false");
      });
      document.addEventListener("click", function (e) { if (!filterBox.contains(e.target)) closeMenu(); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
    }

    // Initial window: reveal cards start invisible (.reveal), so hiding the
    // tail beyond STEP causes no flash — they simply never fade in until asked.
    cards.forEach(function (c, i) { if (i >= STEP) { c.hidden = true; c.classList.add("filtered-out"); } });
    if (loadMoreBtn) loadMoreBtn.hidden = cards.length <= STEP;

    if (catSelect) catSelect.addEventListener("change", onFilterChange);
    if (fromInput) fromInput.addEventListener("change", onFilterChange);
    if (toInput) toInput.addEventListener("change", onFilterChange);
    if (searchInput) searchInput.addEventListener("input", onFilterChange);
    if (resetBtn) resetBtn.addEventListener("click", function () {
      if (catSelect) catSelect.value = "all";
      if (fromInput) fromInput.value = "";
      if (toInput) toInput.value = "";
      if (searchInput) searchInput.value = "";
      onFilterChange();
    });
    if (loadMoreBtn) loadMoreBtn.addEventListener("click", function () { shownLimit += STEP; recompute(); });
  })();

  runScroll();
})();
