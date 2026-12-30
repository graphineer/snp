#!/usr/bin/env node
/* =========================================================================
   generate.js — bakes the static site. Dependency-free (Node built-ins).

   Sources (edit these by hand):
     index.html            German homepage template (data-i18n-* hooks)
     i18n/<lang>.json      translations (missing keys fall back to German;
                           false = the element is left out in that language)
     content/posts.json    articles of "Aktuelles"
     content/reviews.json  Google / anwalt.de ratings and selected reviews

   Usage:
     node scripts/generate.js
         In place: rewrites index.html's baked blocks and writes /en/ /ru/ /ua/
         /bg/ /mk/, /aktuelles/…, sitemap.xml into the repo (as before, so
         Vercel and a plain static host keep working).

     node scripts/generate.js --out .build/staging --base /staging --noindex
         Full standalone copy of the site in --out, with every root-absolute
         URL prefixed by --base (for a site that lives in a sub-folder, e.g.
         https://shalumov-partner.de/staging/). --noindex marks every page
         noindex and leaves out robots.txt and sitemap.xml.

   sitemap.xml lists every page the run wrote that search engines may index,
   in every language (see sitemap() below), so a new article in
   content/posts.json or a new page such as kosten.html at the top level
   appears there without changing this script.
   ========================================================================= */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const ALL_LANGS = ["de", "en", "ru", "ua", "bg", "mk"];
const HTML_LANG = { de: "de", en: "en", ru: "ru", ua: "uk", bg: "bg", mk: "mk" };
const OG_LOCALE = { de: "de_DE", en: "en_GB", ru: "ru_RU", ua: "uk_UA", bg: "bg_BG", mk: "mk_MK" };
const LANG_NAME = { de: "Deutsch", en: "English", ru: "Русский", ua: "Українська", bg: "Български", mk: "Македонски" };
const LANG_CODE = { de: "DE", en: "EN", ru: "RU", ua: "UA", bg: "BG", mk: "MK" };
const SITE_ORIGIN = "https://shalumov-partner.de";
const BACK_LABEL = { de: "Zurück zur Übersicht", en: "Back to overview", ru: "Назад к обзору", ua: "Назад до огляду", bg: "Обратно към прегледа", mk: "Назад кон прегледот" };
// Anchors that only exist on the homepage; on other pages they point back to it.
const HOME_ANCHORS = ["top", "kanzlei", "rechtsgebiete", "anwaelte", "bewertungen", "aktuelles", "kontakt"];

const FLAGS = {
  de: '<svg viewBox="0 0 3 2" preserveAspectRatio="none"><rect width="3" height="2" fill="#000"/><rect y=".667" width="3" height=".667" fill="#DD0000"/><rect y="1.333" width="3" height=".667" fill="#FFCE00"/></svg>',
  en: '<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice"><clipPath id="{id}"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><path d="M0,0v30h60v-30z" fill="#012169"/><path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0L60,30M60,0L0,30" clip-path="url(#{id})" stroke="#C8102E" stroke-width="4"/><path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/></svg>',
  ru: '<svg viewBox="0 0 3 2" preserveAspectRatio="none"><rect width="3" height="2" fill="#fff"/><rect y=".667" width="3" height=".667" fill="#0039A6"/><rect y="1.333" width="3" height=".667" fill="#D52B1E"/></svg>',
  ua: '<svg viewBox="0 0 3 2" preserveAspectRatio="none"><rect width="3" height="2" fill="#FFD700"/><rect width="3" height="1" fill="#0057B7"/></svg>',
  bg: '<svg viewBox="0 0 3 2" preserveAspectRatio="none"><rect width="3" height="2" fill="#fff"/><rect y=".667" width="3" height=".667" fill="#00966E"/><rect y="1.333" width="3" height=".667" fill="#D62612"/></svg>',
  mk: '<svg viewBox="0 0 20 10" preserveAspectRatio="xMidYMid slice"><rect width="20" height="10" fill="#D20000"/><path fill="#FFE600" d="M0,0H2.5L10,5L0,1.8ZM0,10H2.5L10,5L0,8.2ZM20,0H17.5L10,5L20,1.8ZM20,10H17.5L10,5L20,8.2ZM8.8,0H11.2L10,5ZM8.8,10H11.2L10,5ZM0,4V6L10,5ZM20,4V6L10,5Z"/><circle cx="10" cy="5" r="2.1" fill="#FFE600" stroke="#D20000" stroke-width=".45"/></svg>',
};
let flagSeq = 0;
function flag(lang) { flagSeq++; return '<span class="flag" aria-hidden="true">' + FLAGS[lang].replace(/\{id\}/g, "gb" + flagSeq) + "</span>"; }

/* ---------- CLI ---------- */
function parseArgs(argv) {
  const o = { out: ROOT, base: "", noindex: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out") o.out = path.resolve(argv[++i]);
    else if (a === "--base") o.base = argv[++i].replace(/\/+$/, "");
    else if (a === "--noindex") o.noindex = true;
    else throw new Error("Unknown argument: " + a);
  }
  if (o.base && !o.base.startsWith("/")) o.base = "/" + o.base;
  o.inPlace = path.resolve(o.out) === path.resolve(ROOT);
  if (o.inPlace && (o.base || o.noindex)) throw new Error("--base / --noindex need a separate --out directory");
  return o;
}
const OPT = parseArgs(process.argv.slice(2));

let written = 0;
function log(m) { console.log(m); }
function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }
function writeOut(rel, content) {
  const abs = path.join(OPT.out, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
  written++;
}

/* ---------- Dictionaries ---------- */
function stripMeta(d) { const o = {}; Object.keys(d).forEach((k) => { if (k.charAt(0) !== "_") o[k] = d[k]; }); return o; }
const BASE_DICT = stripMeta(readJson(path.join(ROOT, "i18n", "de.json")));
const DICTS = {};
ALL_LANGS.forEach((l) => { DICTS[l] = l === "de" ? {} : stripMeta(readJson(path.join(ROOT, "i18n", l + ".json"))); });
function t(lang, key) {
  const d = DICTS[lang];
  if (d && d[key] != null && d[key] !== "") return d[key];
  return BASE_DICT[key] != null ? BASE_DICT[key] : key;
}

function escapeHtml(s) { return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])); }
function escapeAttr(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

/* ---------- i18n substitution ---------- */
// German stays as written in index.html; other languages replace the text of
// every element carrying data-i18n / data-i18n-html / data-i18n-title.
function applyText(html, attr, lang, escapeFn) {
  const re = new RegExp("<([a-zA-Z0-9]+)([^>]*?)\\s" + attr + '="([^"]+)"([^>]*)>([\\s\\S]*?)</\\1>', "g");
  if (lang === "de") return html; // German source text in index.html is authoritative
  return html.replace(re, (whole, tag, before, key, after) => {
    const v = t(lang, key);
    // false in a language file: this element is left out in that language.
    if (v === false) return "";
    return "<" + tag + before + " " + attr + '="' + key + '"' + after + ">" + escapeFn(v) + "</" + tag + ">";
  });
}
function applyMeta(html, lang) {
  if (lang === "de") return html;
  return html.replace(/<meta\b([^>]*?)\sdata-i18n-meta="([^"]+)"([^>]*?)\scontent="([^"]*)"([^>]*)>/g,
    (w, b, key, mid, old, after) => "<meta" + b + ' data-i18n-meta="' + key + '"' + mid + ' content="' + escapeAttr(t(lang, key)) + '"' + after + ">");
}
function applyAttr(html, lang) {
  if (lang === "de") return html;
  return html.replace(/<([a-zA-Z0-9]+)\b[^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/g, (tagHtml, tag, spec) => {
    let out = tagHtml;
    spec.split(";").map((s) => s.trim()).filter(Boolean).forEach((pair) => {
      const i = pair.indexOf(":");
      const attr = pair.slice(0, i).trim(), key = pair.slice(i + 1).trim();
      out = out.replace(new RegExp("\\s" + attr + '="[^"]*"'), " " + attr + '="' + escapeAttr(t(lang, key)) + '"');
    });
    return out;
  });
}
function applyI18n(html, lang) {
  html = applyText(html, "data-i18n-html", lang, (s) => s);
  html = applyText(html, "data-i18n", lang, escapeHtml);
  html = applyText(html, "data-i18n-title", lang, escapeHtml);
  html = applyMeta(html, lang);
  html = applyAttr(html, lang);
  return html;
}

/* ---------- URLs ---------- */
function pathFor(lang, subPath) { return lang === "de" ? subPath : "/" + lang + subPath; }

function setBlock(html, name, content, optional) {
  const re = new RegExp("(<!-- " + name + ":START -->)[\\s\\S]*?(<!-- " + name + ":END -->)");
  if (!re.test(html)) { if (optional) return html; throw new Error("Marker " + name + " not found in index.html"); }
  return html.replace(re, (w, a, b) => a + content + b);
}
function getBlock(html, name) {
  const m = html.match(new RegExp("<!-- " + name + ":START -->([\\s\\S]*?)<!-- " + name + ":END -->"));
  if (!m) throw new Error("Marker " + name + " not found in index.html");
  return m[0];
}

// langs: languages the page exists in; the others link to their article overview.
function langMenu(lang, subPath, langs) {
  const btn = flag(lang) + "<span>" + LANG_CODE[lang] + '</span><span class="caret" aria-hidden="true"></span>';
  const items = ALL_LANGS.map((l) =>
    '<li><a href="' + pathFor(l, !langs || langs.includes(l) ? subPath : "/aktuelles/") + '" hreflang="' + HTML_LANG[l] + '" lang="' + HTML_LANG[l] + '"' +
    (l === lang ? ' aria-current="page"' : "") + ">" + flag(l) + "<span>" + LANG_NAME[l] + "</span></a></li>").join("");
  return { btn, items };
}

function localizeChrome(html, lang, subPath, isHome, langs) {
  const lm = langMenu(lang, subPath, langs);
  html = setBlock(html, "LANGBTN", lm.btn, true);
  html = setBlock(html, "LANGMENU", lm.items, true);
  html = html.replace(/(<a class="brand" href=")[^"]*(" data-home-link)/, "$1" + pathFor(lang, "/") + "$2");
  if (!isHome) {
    const re = new RegExp('href="#(' + HOME_ANCHORS.join("|") + ')"', "g");
    html = html.replace(re, 'href="' + pathFor(lang, "/") + '#$1"');
  }
  if (lang !== "de") html = html.replace(/href="\/aktuelles\/"/g, 'href="/' + lang + '/aktuelles/"');
  return html;
}

function rewriteSeo(html, lang, subPath, langs) {
  langs = langs || ALL_LANGS;
  const url = SITE_ORIGIN + pathFor(lang, subPath);
  html = html.replace(/<html lang="[a-z]+"/, '<html lang="' + HTML_LANG[lang] + '"');
  html = html.replace(/(<link rel="canonical" id="canonical-link" href=")[^"]*(")/, "$1" + url + "$2");
  html = html.replace(/(<meta property="og:url" id="og-url" content=")[^"]*(")/, "$1" + url + "$2");
  html = html.replace(/(<meta property="og:locale" id="og-locale" content=")[^"]*(")/, "$1" + OG_LOCALE[lang] + "$2");
  const block = langs.map((l) => '    <link rel="alternate" hreflang="' + HTML_LANG[l] + '" href="' + SITE_ORIGIN + pathFor(l, subPath) + '" />').join("\n") +
    '\n    <link rel="alternate" hreflang="x-default" href="' + SITE_ORIGIN + pathFor("de", subPath) + '" />';
  return html.replace(/\s*<link rel="alternate" hreflang="de"[\s\S]*?hreflang="x-default"[^>]*>/, "\n" + block);
}

// Last step for every HTML file that leaves this script.
function finalize(html) {
  if (OPT.noindex) {
    html = html.replace("<!-- ROBOTS -->", '<meta name="robots" content="noindex, nofollow" />');
    html = html.replace(/<meta name="robots" content="index, follow" \/>/, '<meta name="robots" content="noindex, nofollow" />');
  }
  if (OPT.base) {
    const b = OPT.base;
    html = html.replace(/(\s(?:href|src|action|poster)=")\/(?!\/)/g, "$1" + b + "/");
    html = html.replace(/(\ssrcset=")([^"]*)(")/g, (w, a, v, c) => a + v.replace(/(^|,\s*)\/(?!\/)/g, "$1" + b + "/") + c);
  }
  return html;
}

/* ---------- Content helpers ---------- */
function pick(field, lang) {
  if (field == null) return "";
  if (typeof field === "string") return field;
  return field[lang] || field.de || field[Object.keys(field)[0]] || "";
}
function fmtDate(iso, lang) {
  const d = new Date(iso + "T12:00:00Z");
  if (isNaN(d)) return iso || "";
  try { return new Intl.DateTimeFormat(HTML_LANG[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d); }
  catch (e) { return iso; }
}
function fmtScore(n, lang) {
  try { return new Intl.NumberFormat(HTML_LANG[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n); }
  catch (e) { return String(n); }
}
// Article body: blank line = new paragraph; "## " = sub-heading; "- " lines = list.
function bodyHtml(text) {
  return String(text || "").split(/\n{2,}/).map((blk) => blk.trim()).filter(Boolean).map((blk) => {
    if (/^###\s+/.test(blk)) return "<h3>" + escapeHtml(blk.replace(/^###\s+/, "")) + "</h3>";
    if (/^##\s+/.test(blk)) return "<h2>" + escapeHtml(blk.replace(/^##\s+/, "")) + "</h2>";
    const lines = blk.split("\n");
    if (lines.every((l) => /^[-•]\s+/.test(l))) return '<ul class="dash-list">' + lines.map((l) => "<li>" + escapeHtml(l.replace(/^[-•]\s+/, "")) + "</li>").join("") + "</ul>";
    return "<p>" + escapeHtml(blk).replace(/\n/g, "<br>") + "</p>";
  }).join("\n            ");
}

const POSTS_DATA = readJson(path.join(ROOT, "content", "posts.json"));
const CATEGORIES = POSTS_DATA.categories || [];
const POSTS = (POSTS_DATA.posts || []).filter((p) => p.id).slice()
  .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
// A post gets a page in a language only if it has its own title there; the
// listings of other languages link to the German page instead.
function postLangs(post) { return ALL_LANGS.filter((l) => l === "de" || (post.title && typeof post.title === "object" && post.title[l])); }
function postLang(post, lang) { return postLangs(post).includes(lang) ? lang : "de"; }
function langAttr(post, lang) { return postLang(post, lang) === lang ? "" : ' lang="' + HTML_LANG.de + '"'; }
function catLabel(id, lang) { const c = CATEGORIES.find((x) => x.id === id); return c ? pick(c.label, lang) : ""; }
function postMeta(post, lang, noAuthor) {
  const bits = [escapeHtml(fmtDate(post.date, lang))];
  if (post.category && catLabel(post.category, lang)) bits.push(escapeHtml(catLabel(post.category, lang)));
  if (post.author && !noAuthor) bits.push(escapeHtml(post.author));
  return bits.join(" · ") + (post.placeholder ? '<span class="tag">' + escapeHtml(t(lang, "news.placeholder")) + "</span>" : "");
}
// mode "list": overview page (excerpt, filter category); "home": homepage
// list without the author, which is the same on every post; "lead": the
// newest post on the homepage, which also shows its excerpt.
function newsItem(post, lang, mode) {
  const href = pathFor(postLang(post, lang), "/aktuelles/" + post.id + "/");
  const la = langAttr(post, lang);
  // Every article carries its excerpt; where a screen has no room for them
  // (phones) CSS hides all of them, so the list always looks the same.
  const excerpt = pick(post.excerpt, lang) ? '<span class="news-excerpt"' + la + ">" + escapeHtml(pick(post.excerpt, lang)) + "</span>" : "";
  return '<li class="news-item' + (mode === "lead" ? " news-lead" : "") + '"' + (mode === "list" ? ' data-category="' + escapeAttr(post.category || "") + '"' : "") + '><a href="' + href + '">' +
    '<span class="news-meta">' + postMeta(post, lang, mode !== "list") + "</span>" +
    '<span class="news-title"' + la + ">" + escapeHtml(pick(post.title, lang)) + "</span>" + excerpt +
    '<span class="news-arrow" aria-hidden="true"></span></a></li>';
}

/* ---------- Reviews ---------- */
const REVIEWS = readJson(path.join(ROOT, "content", "reviews.json"));
const PLATFORM_DEFAULTS = {
  google: { name: "Google", url: "https://www.google.com/maps/search/?api=1&query=Shalumov%20und%20Partner%20Rechtsanw%C3%A4lte%20G%C3%B6rresstra%C3%9Fe%2024%2080798%20M%C3%BCnchen&query_place_id=ChIJWWOQxzF1nkcR0bIaFYqdRcc" },
  anwalt: { name: "anwalt.de", url: "https://www.anwalt.de/shalumov--partner/bewertungen" },
};
// The reviews section has three parts, all in one layout for every platform:
// a summary row (only platforms with a confirmed score), one rail of quotes
// with their source, and links to all profiles. Google comes first.
const PLATFORM_ORDER = ["google", "anwalt"];
function platformsData() {
  const plats = REVIEWS.platforms || {};
  return PLATFORM_ORDER.map((key) => Object.assign({ key }, PLATFORM_DEFAULTS[key], plats[key] || {}));
}
// "23 отзыва" but "25 отзывов": the noun takes the plural form that fits
// the number (reviews.countNoun.one / .few / .many, by Intl.PluralRules);
// without such a form, reviews.countNoun is used.
function countLabel(n, lang) {
  let form = "other";
  try { form = new Intl.PluralRules(HTML_LANG[lang] || lang).select(n); } catch (e) { /* keep "other" */ }
  const d = DICTS[lang] || {};
  return n + " " + (d["reviews.countNoun." + form] || t(lang, "reviews.countNoun"));
}
// A laurel wreath in gold line around the score, five stars in an arc above
// the number: the two branches rise from the foot and stay open at the top.
// Drawn once; the same drawing serves every platform and language.
const MEDAL_SVG = (function () {
  const f = (x) => (Math.round(x * 10) / 10).toString();
  const cx = 100, cy = 104, R = 84, a0 = (98 * Math.PI) / 180, a1 = (238 * Math.PI) / 180, n = 9;
  const leaf = (px, py, ang, L, W) => {
    const tx = px + L * Math.cos(ang), ty = py + L * Math.sin(ang), nx = -Math.sin(ang), ny = Math.cos(ang);
    const mx = px + L * 0.5 * Math.cos(ang), my = py + L * 0.5 * Math.sin(ang);
    return "M" + f(px) + " " + f(py) + "Q" + f(mx + nx * W) + " " + f(my + ny * W) + " " + f(tx) + " " + f(ty) +
      "Q" + f(mx - nx * W) + " " + f(my - ny * W) + " " + f(px) + " " + f(py);
  };
  let stem = "", leaves = "";
  [-1, 1].forEach((side) => {
    const ang = (a) => (side === -1 ? a : Math.PI - a);
    const pt = (a) => [cx + R * Math.cos(ang(a)), cy + R * Math.sin(ang(a))];
    const tangent = (a) => ang(a) + (side === -1 ? Math.PI / 2 : -Math.PI / 2);
    const s0 = pt(a0), s1 = pt(a1);
    stem += "M" + f(s0[0]) + " " + f(s0[1]) + "A" + R + " " + R + " 0 0 " + (side === -1 ? 1 : 0) + " " + f(s1[0]) + " " + f(s1[1]);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.6) / n, a = a0 + (a1 - a0) * t, p = pt(a), L = 21 - 8 * t, W = 6.2 - 2.2 * t;
      [1, -1].forEach((out) => { leaves += leaf(p[0], p[1], tangent(a) - ((34 * Math.PI) / 180) * out * -side, L, W); });
    }
    leaves += leaf(s1[0], s1[1], tangent(a1), 13, 4);
  });
  const stars = [-34, -17, 0, 17, 34].map((d) => {
    const a = ((-90 + d) * Math.PI) / 180, sx = cx + 56 * Math.cos(a), sy = cy + 4 + 56 * Math.sin(a);
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const b = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 2.9 : 7.2;
      pts.push(f(sx + r * Math.cos(b)) + " " + f(sy + r * Math.sin(b)));
    }
    return '<path class="m-star" d="M' + pts.join("L") + 'Z"/>';
  }).join("");
  return '<svg class="medal-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><path class="m-stem" d="' + stem +
    '"/><path class="m-leaves" d="' + leaves + '"/>' + stars + "</svg>";
})();
function reviewsSummaryHtml(lang) {
  const items = platformsData().filter((p) => typeof p.score === "number" && isFinite(p.score)).map((p) => {
    // The count links to all reviews on the platform.
    const count = p.count ? escapeHtml(countLabel(p.count, lang)) : escapeHtml(t(lang, "reviews.allReviews"));
    const countHtml = p.url
      ? '<a class="pf-count" href="' + escapeAttr(p.url) + '" target="_blank" rel="noopener noreferrer nofollow">' + count + ' <span aria-hidden="true">↗</span></a>'
      : (p.count ? '<p class="pf-count">' + count + "</p>" : "");
    return '<div class="rv-platform"><div class="medal">' + MEDAL_SVG + '<p class="pf-score"><span class="pf-num">' + escapeHtml(fmtScore(p.score, lang)) +
      '</span><span class="sr-only"> · ' + escapeHtml(t(lang, "reviews.starsAria")) + '</span></p></div><p class="pf-name">' + escapeHtml(p.name) + "</p>" + countHtml + "</div>";
  });
  return items.length ? '<div class="rv-summary">' + items.join("") + "</div>" : "";
}
function reviewsHtml(lang) {
  const names = Object.fromEntries(platformsData().map((p) => [p.key, p.name]));
  const quotes = PLATFORM_ORDER.flatMap((key) => (REVIEWS.reviews || []).filter((r) => r.platform === key && (r.rating == null || r.rating >= 5)).slice(0, 3));
  return quotes.map((r) => {
    const orig = r.lang || "de";
    const translated = r.text && r.text[lang] && lang !== orig;
    const text = (r.text && (r.text[lang] || r.text[orig])) || "";
    return '<blockquote class="quote"' + (translated ? "" : ' lang="' + HTML_LANG[orig] + '"') + "><p>" + escapeHtml(text) + '</p><footer><span class="quote-author">' +
      escapeHtml(r.author || t(lang, "reviews.anonymous")) + '</span><span class="quote-src">' + escapeHtml(names[r.platform] || r.platform) +
      (translated ? " · " + escapeHtml(t(lang, "reviews.translationLabel")) : "") + "</span></footer></blockquote>";
  }).join("\n            ");
}

/* ---------- Pages ---------- */
function bakeHome(src, lang) {
  let html = src;
  html = setBlock(html, "REVIEWS_SUM", reviewsSummaryHtml(lang));
  html = setBlock(html, "REVIEWS", "\n            " + reviewsHtml(lang) + "\n            ");
  const latest = POSTS.slice(0, 3).map((p, i) => newsItem(p, lang, i === 0 ? "lead" : "home")).join("\n            ");
  html = setBlock(html, "NEWS", "\n            " + (latest || '<li class="news-empty">' + escapeHtml(t(lang, "news.empty")) + "</li>") + "\n            ");
  html = applyI18n(html, lang);
  html = localizeChrome(html, lang, "/", true);
  html = rewriteSeo(html, lang, "/");
  return html;
}

function shellFrom(src) {
  const head = src.match(/<head>([\s\S]*?)<\/head>/)[1];
  return { head, header: getBlock(src, "HEADER"), footer: getBlock(src, "FOOTER"), scripts: getBlock(src, "SCRIPTS"), skip: (src.match(/<a class="skip-link"[^>]*>[\s\S]*?<\/a>/) || [""])[0] };
}

function pageHead(shell, lang, subPath, title, description, ld) {
  let head = shell.head;
  head = head.replace(/<title[^>]*>[\s\S]*?<\/title>/, "<title>" + escapeHtml(title) + " | Shalumov &amp; Partner</title>");
  head = head.replace(/(<meta name="description")[^>]*content="[^"]*"/, '$1 content="' + escapeAttr(description) + '"');
  head = head.replace(/(<meta property="og:title")[^>]*content="[^"]*"/, '$1 content="' + escapeAttr(title) + '"');
  head = head.replace(/(<meta property="og:description")[^>]*content="[^"]*"/, '$1 content="' + escapeAttr(description) + '"');
  head = head.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '<script type="application/ld+json">' + JSON.stringify(ld) + "</script>");
  head = applyI18n(head, lang);
  return head;
}

function page(shell, lang, subPath, head, main, langs) {
  const chrome = (s) => localizeChrome(applyI18n(s, lang), lang, subPath, false, langs);
  let html = '<!doctype html>\n<html lang="de">\n  <head>' + head + "</head>\n\n  <body>\n    " + applyI18n(shell.skip, lang) + "\n    " +
    chrome(shell.header) + "\n\n    " + main + "\n\n    " + chrome(shell.footer) + "\n\n    " + shell.scripts + "\n  </body>\n</html>\n";
  return rewriteSeo(html, lang, subPath, langs);
}

function listingPage(shell, lang) {
  const sub = "/aktuelles/";
  const title = t(lang, "news.pageTitle"), lead = t(lang, "news.lead");
  const head = pageHead(shell, lang, sub, title, lead, {
    "@context": "https://schema.org", "@type": "CollectionPage", name: title, description: lead,
    url: SITE_ORIGIN + pathFor(lang, sub), inLanguage: HTML_LANG[lang],
  });
  const used = CATEGORIES.filter((c) => POSTS.some((p) => p.category === c.id));
  const filters = used.length > 1
    ? '<div class="filters" role="group" aria-label="' + escapeAttr(t(lang, "news.filterAria")) + '">' +
      '<button type="button" data-filter="all" aria-pressed="true">' + escapeHtml(t(lang, "news.all")) + "</button>" +
      used.map((c) => '<button type="button" data-filter="' + escapeAttr(c.id) + '" aria-pressed="false">' + escapeHtml(pick(c.label, lang)) + "</button>").join("") + "</div>"
    : "";
  const main =
    '<main id="main" class="page">\n      <div class="wrap">\n' +
    '        <h1 class="label">' + escapeHtml(title) + "</h1>\n" +
    "        " + filters + "\n" +
    '        <ol class="news-list">\n          ' + POSTS.map((p) => newsItem(p, lang, "list")).join("\n          ") + "\n        </ol>\n" +
    '        <p class="news-empty"' + (POSTS.length ? " hidden" : "") + ">" + escapeHtml(t(lang, POSTS.length ? "news.empty2" : "news.empty")) + "</p>\n" +
    "      </div>\n    </main>";
  return page(shell, lang, sub, head, main);
}

function postPage(shell, post, lang) {
  const sub = "/aktuelles/" + post.id + "/";
  const title = pick(post.title, lang), excerpt = pick(post.excerpt, lang);
  const head = pageHead(shell, lang, sub, title, excerpt, {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: title, description: excerpt,
    datePublished: post.date, inLanguage: HTML_LANG[lang], mainEntityOfPage: SITE_ORIGIN + pathFor(lang, sub),
    author: post.author ? { "@type": "Person", name: post.author } : { "@type": "Organization", name: "Shalumov & Partner" },
    publisher: { "@type": "Organization", name: "Shalumov & Partner", logo: { "@type": "ImageObject", url: SITE_ORIGIN + "/assets/Dash_Logo.png" } },
  }).replace(/(<meta property="og:type" content=")[^"]*(")/, "$1article$2");
  const source = post.source ? '<a class="text-link" href="' + escapeAttr(post.source) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(t(lang, "news.source")) + " ↗</a>" : "";
  const main =
    '<main id="main" class="page">\n      <article class="wrap narrow">\n' +
    '        <a class="text-link back" href="' + pathFor(lang, "/aktuelles/") + '">' + escapeHtml(BACK_LABEL[lang] || BACK_LABEL.de) + "</a>\n" +
    '        <p class="post-meta">' + postMeta(post, lang) + "</p>\n" +
    '        <h1 class="post-title">' + escapeHtml(title) + "</h1>\n" +
    '        <div class="post-body">\n            ' + bodyHtml(pick(post.body, lang) || excerpt) + "\n        </div>\n" +
    '        <div class="post-foot"><a class="btn" href="' + pathFor(lang, "/") + '#kontakt">' + escapeHtml(t(lang, "contact.cta")) + "</a>" + source + "</div>\n" +
    "      </article>\n    </main>";
  const html = page(shell, lang, sub, head, main, postLangs(post));
  // A placeholder is not a real article: kept out of search engines and sitemap.xml.
  return post.placeholder ? html.replace("<!-- ROBOTS -->", '<meta name="robots" content="noindex, follow" />') : html;
}

/* ---------- sitemap.xml ----------
   Built from the HTML files this run wrote, so it lists exactly the pages
   that exist. A page is listed unless it is not meant for search engines:
     - <meta name="robots" content="noindex…"> (admin.html, placeholders),
     - a redirect (<meta http-equiv="refresh">),
     - a canonical link to another address (a duplicate).
   Its hreflang links become the alternates of the entry; links to pages
   that do not exist are dropped. lastmod: an article's "updated" or "date"
   from content/posts.json, any other page the date of the last commit that
   changed its sources (left out when git is not available). */
const SITEMAP_SKIP_DIRS = new Set(["node_modules", "staging", "development"]);
const LEGAL_PAGES = new Set(["impressum.html", "datenschutz.html"]);
function htmlFiles(dir, rel) {
  let found = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach((d) => {
    if (d.name.charAt(0) === ".") return;
    const r = rel ? rel + "/" + d.name : d.name;
    if (d.isDirectory()) { if (!SITEMAP_SKIP_DIRS.has(d.name)) found = found.concat(htmlFiles(path.join(dir, d.name), r)); }
    else if (/\.html$/.test(d.name)) found.push(r);
  });
  return found;
}
function xmlEscape(v) { return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c])); }
function tagAttr(tag, name) { const m = tag.match(new RegExp("\\s" + name + '="([^"]*)"', "i")); return m ? m[1] : null; }
// Date of the last commit that really changed one of the files: commits
// that only raise a ?v= version number (new CSS or JS) do not count.
const gitDates = {};
function git(args) { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }); }
function gitDate(files) {
  const key = files.join(" ");
  if (key in gitDates) return gitDates[key];
  let date = "";
  try {
    const log = git(["log", "--format=%H %cs", "--"].concat(files)).trim().split("\n").filter(Boolean).slice(0, 300);
    for (const line of log) {
      const [hash, d] = line.split(" ");
      const norm = (l) => l.slice(1).replace(/\?v=\d+/g, "?v=");
      const lines = git(["show", "--format=", "--unified=0", hash, "--"].concat(files)).split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l));
      const out = lines.filter((l) => l[0] === "-").map(norm).sort().join("\n"), inn = lines.filter((l) => l[0] === "+").map(norm).sort().join("\n");
      if (out !== inn) { date = d; break; }
    }
  } catch (e) { date = ""; }
  return (gitDates[key] = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "");
}
// Which page a file is: its language, kind and (for an article) its post.
function pageKind(rel) {
  const m = rel.match(/^(?:(en|ru|ua|bg|mk)\/)?(.*)$/);
  const lang = m[1] || "de", rest = m[2];
  const art = rest.match(/^aktuelles\/([^/]+)\/index\.html$/);
  if (rest === "index.html") return { lang, kind: 0, prio: "1.0", freq: "monthly", src: ["index.html", "i18n/" + lang + ".json", "content/reviews.json", "content/posts.json"] };
  if (rest === "aktuelles/index.html") return { lang, kind: 1, prio: "0.8", freq: "weekly", src: ["content/posts.json", "i18n/" + lang + ".json"] };
  if (art) return { lang, kind: 2, prio: "0.7", freq: "yearly", post: POSTS.find((p) => p.id === art[1]) };
  return { lang, kind: 3, prio: LEGAL_PAGES.has(rest) ? "0.3" : "0.5", freq: "yearly", src: [rest] };
}
function sitemap() {
  const pages = [];
  htmlFiles(OPT.out, "").forEach((rel) => {
    const html = fs.readFileSync(path.join(OPT.out, rel), "utf8");
    const head = (html.match(/<head[\s\S]*?<\/head>/i) || [""])[0];
    const url = SITE_ORIGIN + "/" + rel.replace(/(^|\/)index\.html$/, "$1");
    const robots = (head.match(/<meta\s[^>]*name="robots"[^>]*>/i) || [""])[0];
    if (/noindex/i.test(tagAttr(robots, "content") || "")) return;
    if (/<meta\s[^>]*http-equiv="refresh"/i.test(head)) { log("  sitemap: left out " + rel + " (redirect)"); return; }
    const canonTag = (head.match(/<link\s[^>]*rel="canonical"[^>]*>/i) || [""])[0];
    const canon = tagAttr(canonTag, "href");
    if (canon && canon !== url) { log("  sitemap: left out " + rel + " (canonical is " + canon + ")"); return; }
    const alts = (head.match(/<link\s[^>]*rel="alternate"[^>]*hreflang="[^"]*"[^>]*>/gi) || [])
      .map((tag) => [tagAttr(tag, "hreflang"), tagAttr(tag, "href")]).filter((a) => a[0] && a[1]);
    const info = pageKind(rel);
    const lastmod = info.kind === 2 ? (info.post ? info.post.updated || info.post.date || "" : "") : gitDate(info.src.filter((f) => fs.existsSync(path.join(ROOT, f))));
    pages.push({ rel, url, alts, info, lastmod });
  });
  const known = new Set(pages.map((p) => p.url));
  const order = (p) => [ALL_LANGS.indexOf(p.info.lang), p.info.kind, p.info.kind === 2 ? -Date.parse(p.lastmod || 0) || 0 : 0, p.rel];
  pages.sort((a, b) => { const x = order(a), y = order(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
  const urls = pages.map((p) => {
    const alts = p.alts.filter((a) => { if (known.has(a[1])) return true; log("  sitemap: " + p.rel + ": alternate " + a[1] + " does not exist, left out"); return false; });
    return "  <url>\n    <loc>" + xmlEscape(p.url) + "</loc>\n" +
      (p.lastmod ? "    <lastmod>" + p.lastmod + "</lastmod>\n" : "") +
      "    <changefreq>" + p.info.freq + "</changefreq>\n    <priority>" + p.info.prio + "</priority>\n" +
      (alts.length > 1 ? alts.map((a) => '    <xhtml:link rel="alternate" hreflang="' + xmlEscape(a[0]) + '" href="' + xmlEscape(a[1]) + '" />\n').join("") : "") +
      "  </url>";
  });
  log("  sitemap.xml: " + urls.length + " page(s)");
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + urls.join("\n") + "\n</urlset>\n";
}

/* ---------- Static files (only for a separate --out) ---------- */
const STATIC = ["css", "js", "assets", "favicon.ico", ".nojekyll"];
function copyRecursive(from, to) {
  const st = fs.statSync(from);
  if (st.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from).forEach((f) => { if (f !== ".DS_Store") copyRecursive(path.join(from, f), path.join(to, f)); });
  } else fs.copyFileSync(from, to);
}

// Remove generated article folders whose post no longer exists.
function pruneOldPosts() {
  ALL_LANGS.forEach((l) => {
    const keep = new Set(POSTS.filter((p) => postLangs(p).includes(l)).map((p) => p.id));
    const dir = path.join(OPT.out, l === "de" ? "" : l, "aktuelles");
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach((f) => {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory() && !keep.has(f) && fs.existsSync(path.join(p, "index.html"))) {
        fs.rmSync(p, { recursive: true });
        log("  removed stale " + path.relative(OPT.out, p));
      }
    });
  });
}

/* ---------- Main ---------- */
function main() {
  const srcPath = path.join(ROOT, "index.html");
  const src = fs.readFileSync(srcPath, "utf8");
  const shell = shellFrom(src);

  if (!OPT.inPlace) {
    fs.rmSync(OPT.out, { recursive: true, force: true });
    STATIC.forEach((f) => { const from = path.join(ROOT, f); if (fs.existsSync(from)) copyRecursive(from, path.join(OPT.out, f)); });
    const manifest = fs.readFileSync(path.join(ROOT, "site.webmanifest"), "utf8").replace(/"\/(?!\/)/g, '"' + OPT.base + "/");
    writeOut("site.webmanifest", manifest);
    // Every top-level page except the homepage template and the editor, so a
    // new page (e.g. kosten.html) is published and listed in sitemap.xml.
    fs.readdirSync(ROOT).filter((f) => /\.html$/.test(f) && f !== "index.html" && f !== "admin.html").sort()
      .forEach((f) => writeOut(f, finalize(fs.readFileSync(path.join(ROOT, f), "utf8"))));
    if (!OPT.noindex) writeOut("robots.txt", fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8"));
  }

  // Homepages. In place, the German one is index.html itself (markers keep it idempotent).
  ALL_LANGS.forEach((lang) => {
    const html = bakeHome(src, lang);
    if (lang === "de" && OPT.inPlace) { if (html !== src) fs.writeFileSync(srcPath, html, "utf8"); written++; }
    else writeOut(path.join(lang === "de" ? "" : lang, "index.html"), finalize(html));
  });

  pruneOldPosts();
  ALL_LANGS.forEach((lang) => {
    const pre = lang === "de" ? "" : lang;
    writeOut(path.join(pre, "aktuelles", "index.html"), finalize(listingPage(shell, lang)));
    POSTS.filter((post) => postLangs(post).includes(lang)).forEach((post) => writeOut(path.join(pre, "aktuelles", post.id, "index.html"), finalize(postPage(shell, post, lang))));
  });

  if (!OPT.noindex) writeOut("sitemap.xml", sitemap());
  log("Built " + written + " file(s) into " + (OPT.inPlace ? "the repository (in place)" : path.relative(ROOT, OPT.out) || OPT.out) +
    (OPT.base ? " · base " + OPT.base : "") + (OPT.noindex ? " · noindex" : "") + " · " + POSTS.length + " post(s)");
}

main();
