/* =========================================================================
   i18n — static client-side translations
   German lives in the HTML (works without JS, indexed by search engines).
   Other languages load from /i18n/<lang>.json (flat key → string).
   Missing keys fall back to the German source automatically.
   ========================================================================= */
(function () {
  "use strict";

  var STORE_KEY = "sp-lang";
  var SUPPORTED = ["de", "en", "ru", "ua", "bg", "mk"];
  var HTML_LANG = { de: "de", en: "en", ru: "ru", ua: "uk", bg: "bg", mk: "mk" };
  var LOCALE = { de: "de-DE", en: "en-GB", ru: "ru-RU", ua: "uk-UA", bg: "bg-BG", mk: "mk-MK" };
  var OG_LOCALE = { de: "de_DE", en: "en_GB", ru: "ru_RU", ua: "uk_UA", bg: "bg_BG", mk: "mk_MK" };
  var LANG_CHANGED = { de: "Sprache geändert", en: "Language changed", ru: "Язык изменён", ua: "Мову змінено", bg: "Езикът е променен", mk: "Јазикот е променет" };
  var SITE_URL = "https://shalumov-partner.de/";

  var base = {};          // key -> German source string captured from the DOM
  var cache = {};         // lang -> fetched dictionary
  var current = "de";

  function captureBase() {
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
    // Keep canonical / og:url / og:locale in sync with the active language variant.
    var url = lang === "de" ? SITE_URL : SITE_URL + "?lang=" + lang;
    setMeta("#canonical-link", "href", url);
    setMeta("#og-url", "content", url);
    setMeta("#og-locale", "content", OG_LOCALE[lang] || "de_DE");
  }

  function fetchDict(lang) {
    if (cache[lang]) return Promise.resolve(cache[lang]);
    return fetch("i18n/" + lang + ".json", { cache: "no-cache" })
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
      if (opts.announce !== false) {
        var st = document.getElementById("sr-status");
        if (st) st.textContent = LANG_CHANGED[lang] || "";
      }
      document.dispatchEvent(new CustomEvent("sp:languagechange", { detail: { lang: lang } }));
    };
    if (lang === "de") { done({}); return; }
    fetchDict(lang).then(done);
  }

  function init() {
    captureBase();
    var params = new URLSearchParams(location.search);
    var urlLang = params.get("lang");
    var stored;
    try { stored = localStorage.getItem(STORE_KEY); } catch (e) {}
    var initial = urlLang || stored || "de";

    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () { setLanguage(btn.getAttribute("data-lang")); });
    });

    // expose helpers immediately so posts.js has a sane default
    window.SP = window.SP || {};
    window.SP.lang = SUPPORTED.indexOf(initial) > -1 ? initial : "de";
    window.SP.locale = LOCALE[window.SP.lang] || "de-DE";
    window.SP.t = function (key) { return base[key] != null ? base[key] : key; };

    setLanguage(initial, { save: false, announce: false });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
