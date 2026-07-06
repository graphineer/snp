/* =========================================================================
   i18n — static client-side translations, real per-language URLs
   German lives at the root ("/") and works without JS (indexed as-is).
   Other languages are pre-rendered static pages under /en/ /ru/ /ua/ /bg/ /mk/
   (see scripts/generate.js) — this script's job on those pages is mostly
   bookkeeping (window.SP, active pill, posts.js hookup); the content is
   already correct at load. Switching language is a real navigation to the
   other language's URL, so the address bar always matches what's displayed.
   ========================================================================= */
(function () {
  "use strict";

  var STORE_KEY = "sp-lang";
  var SUPPORTED = ["de", "en", "ru", "ua", "bg", "mk"];
  var HTML_LANG = { de: "de", en: "en", ru: "ru", ua: "uk", bg: "bg", mk: "mk" };
  var LOCALE = { de: "de-DE", en: "en-GB", ru: "ru-RU", ua: "uk-UA", bg: "bg-BG", mk: "mk-MK" };
  var OG_LOCALE = { de: "de_DE", en: "en_GB", ru: "ru_RU", ua: "uk_UA", bg: "bg_BG", mk: "mk_MK" };
  var LANG_CHANGED = { de: "Sprache geändert", en: "Language changed", ru: "Язык изменён", ua: "Мову змінено", bg: "Езикът е променен", mk: "Јазикот е променет" };
  var SITE_ORIGIN = "https://shalumov-partner.de";

  var base = {};          // key -> German source string (ground truth for fallback)
  var cache = {};         // lang -> fetched dictionary
  var current = "de";

  /* ---------- Path <-> language helpers ---------- */
  function pathLang() {
    var m = location.pathname.match(/^\/(en|ru|ua|bg|mk)(?:\/|$)/);
    return m ? m[1] : "de";
  }
  function stripLangPrefix(pathname) {
    var m = pathname.match(/^\/(en|ru|ua|bg|mk)(\/.*)?$/);
    if (!m) return pathname || "/";
    return m[2] || "/";
  }
  function pathFor(lang, pathname) {
    var rest = stripLangPrefix(pathname || location.pathname);
    if (rest.charAt(0) !== "/") rest = "/" + rest;
    return lang === "de" ? rest : "/" + lang + rest;
  }

  /* ---------- Base (German fallback) ---------- */
  function captureBase() {
    var embedded = document.getElementById("i18n-base");
    if (embedded) {
      try {
        var parsed = JSON.parse(embedded.textContent);
        if (parsed && Object.keys(parsed).length) {
          Object.keys(parsed).forEach(function (k) { base[k] = parsed[k]; });
          return;
        }
      } catch (e) {}
    }
    // Fallback: scrape the current DOM. Only correct if this page is German —
    // fine as a safety net (embedded base should always be present in practice).
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      if (!(k in base)) base[k] = el.textContent.trim();
    });
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      var k = el.getAttribute("data-i18n-html");
      if (!(k in base)) base[k] = el.innerHTML.trim();
    });
    document.querySelectorAll("[data-i18n-meta]").forEach(function (el) {
      var k = el.getAttribute("data-i18n-meta");
      if (!(k in base)) base[k] = el.getAttribute("content") || "";
    });
    document.querySelectorAll("[data-i18n-title]").forEach(function (el) {
      var k = el.getAttribute("data-i18n-title");
      if (!(k in base)) base[k] = document.title.trim();
    });
    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      parsePairs(el.getAttribute("data-i18n-attr")).forEach(function (p) {
        if (!(p.key in base)) base[p.key] = el.getAttribute(p.attr) || "";
      });
    });
  }

  function parsePairs(spec) {
    // "aria-label:hotline.aria;title:foo.bar" -> [{attr, key}, ...]
    return (spec || "")
      .split(";")
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
      .map(function (s) {
        var i = s.indexOf(":");
        return { attr: s.slice(0, i).trim(), key: s.slice(i + 1).trim() };
      });
  }

  function val(dict, key) {
    if (dict && dict[key] != null && dict[key] !== "") return dict[key];
    return base[key] != null ? base[key] : key;
  }

  function applyDict(dict) {
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = val(dict, el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      el.innerHTML = val(dict, el.getAttribute("data-i18n-html"));
    });
    document.querySelectorAll("[data-i18n-meta]").forEach(function (el) {
      el.setAttribute("content", val(dict, el.getAttribute("data-i18n-meta")));
    });
    document.querySelectorAll("[data-i18n-title]").forEach(function (el) {
      document.title = val(dict, el.getAttribute("data-i18n-title"));
    });
    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      parsePairs(el.getAttribute("data-i18n-attr")).forEach(function (p) {
        el.setAttribute(p.attr, val(dict, p.key));
      });
    });
  }

  function updatePills(lang) {
    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      var on = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setMeta(sel, attr, value) {
    var el = document.querySelector(sel);
    if (el) el.setAttribute(attr, value);
  }

  function updateSeo(lang) {
    // Canonical / og:url / og:locale reflect this page's own (real) URL.
    var url = SITE_ORIGIN + pathFor(lang, location.pathname);
    setMeta("#canonical-link", "href", url);
    setMeta("#og-url", "content", url);
    setMeta("#og-locale", "content", OG_LOCALE[lang] || "de_DE");
  }

  function fetchDict(lang) {
    if (cache[lang]) return Promise.resolve(cache[lang]);
    return fetch("/i18n/" + lang + ".json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (d) {
        // Cache only successful, non-empty dictionaries so a failed load can be retried later.
        if (d && Object.keys(d).length) cache[lang] = d;
        return d || {};
      });
  }

  function setLanguage(lang, opts) {
    opts = opts || {};
    if (SUPPORTED.indexOf(lang) === -1) lang = "de";
    var done = function (dict) {
      current = lang;
      applyDict(dict);
      document.documentElement.lang = HTML_LANG[lang] || "de";
      updatePills(lang);
      updateSeo(lang);
      if (opts.save !== false) { try { localStorage.setItem(STORE_KEY, lang); } catch (e) {} }
      window.SP = window.SP || {};
      window.SP.lang = lang;
      window.SP.locale = LOCALE[lang] || "de-DE";
      window.SP.dict = dict;
      window.SP.t = function (key) { return val(dict, key); };
      window.SP.pathFor = pathFor;
      if (opts.announce !== false) {
        var st = document.getElementById("sr-status");
        if (st) st.textContent = LANG_CHANGED[lang] || "";
      }
      document.dispatchEvent(new CustomEvent("sp:languagechange", { detail: { lang: lang } }));
    };
    if (lang === "de") { done({}); return; }
    fetchDict(lang).then(done);
  }

  /* ---------- Navigate to another language's equivalent URL ---------- */
  function goToLanguage(lang) {
    if (SUPPORTED.indexOf(lang) === -1) lang = "de";
    try { localStorage.setItem(STORE_KEY, lang); } catch (e) {}
    var target = pathFor(lang, location.pathname) + location.hash;
    if (target === location.pathname + location.hash) return; // already there
    location.href = target;
  }

  function init() {
    captureBase();

    var pLang = pathLang();
    var params = new URLSearchParams(location.search);
    var legacyLang = params.get("lang"); // old ?lang= links — redirect to the real URL

    if (pLang === "de" && legacyLang && SUPPORTED.indexOf(legacyLang) > -1 && legacyLang !== "de") {
      location.replace(pathFor(legacyLang, location.pathname) + location.hash);
      return;
    }

    var initial = pLang;
    if (pLang === "de" && !legacyLang) {
      // Root/unprefixed page: honour a returning visitor's stored preference
      // by sending them to that language's real URL (crawlers never have
      // this stored, so they always see the German root — correct).
      var stored;
      try { stored = localStorage.getItem(STORE_KEY); } catch (e) {}
      if (stored && SUPPORTED.indexOf(stored) > -1 && stored !== "de") {
        location.replace(pathFor(stored, location.pathname) + location.hash);
        return;
      }
    }

    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () { goToLanguage(btn.getAttribute("data-lang")); });
    });

    // expose helpers immediately so posts.js has a sane default
    window.SP = window.SP || {};
    window.SP.lang = SUPPORTED.indexOf(initial) > -1 ? initial : "de";
    window.SP.locale = LOCALE[window.SP.lang] || "de-DE";
    window.SP.t = function (key) { return base[key] != null ? base[key] : key; };
    window.SP.pathFor = pathFor;

    setLanguage(initial, { save: false, announce: false });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
