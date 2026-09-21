#!/usr/bin/env node
/* =========================================================================
   generate.js — bakes real, crawlable static pages for SEO.
   Dependency-free (Node built-ins only). Run: node scripts/generate.js

   Produces, from index.html + i18n/*.json + content/posts.json:
     /<lang>/index.html            for lang in en,ru,ua,bg,mk (de stays index.html)
     /aktuelles/<slug>/index.html          (German post pages)
     /<lang>/aktuelles/<slug>/index.html   (post pages per language)

   Why: the site previously served ONE html file for every language, swapped
   client-side via ?lang=/localStorage — search engines only ever saw the
   German version. Real per-language URLs (baked at generate-time, no JS
   needed to see correct content) let each language rank independently.
   Same reasoning for posts, which previously only existed inside a JS modal
   with no URL of their own at all.

   Re-run this after ANY change to index.html, i18n/*.json, or content/posts.json.
   ========================================================================= */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const LANGS = ["en", "ru", "ua", "bg", "mk"]; // "de" is the root, not regenerated
const ALL_LANGS = ["de", "en", "ru", "ua", "bg", "mk"];
const HTML_LANG = { de: "de", en: "en", ru: "ru", ua: "uk", bg: "bg", mk: "mk" };
const HREFLANG = { de: "de", en: "en", ru: "ru", ua: "uk", bg: "bg", mk: "mk" };
const OG_LOCALE = { de: "de_DE", en: "en_GB", ru: "ru_RU", ua: "uk_UA", bg: "bg_BG", mk: "mk_MK" };
const SITE_ORIGIN = "https://shalumov-partner.de";

// Same glyphs as the lawyer cards in index.html — keep the two in sync.
const LINKEDIN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8.3V19H3V8.3h3.5ZM4.75 3A2.05 2.05 0 1 1 4.75 7.1 2.05 2.05 0 0 1 4.75 3ZM12 8.3v1.46h.05c.49-.92 1.69-1.9 3.48-1.9 3.72 0 4.41 2.45 4.41 5.64V19h-3.5v-4.88c0-1.16-.02-2.66-1.62-2.66-1.62 0-1.87 1.27-1.87 2.58V19h-3.5V8.3H12Z"/></svg>';
const INSTAGRAM_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.1c2.57 0 2.88.01 3.89.06.94.04 1.45.2 1.79.33.45.17.77.38 1.11.72.34.34.55.66.72 1.11.13.34.29.85.33 1.79.05 1.01.06 1.32.06 3.89s-.01 2.88-.06 3.89c-.04.94-.2 1.45-.33 1.79-.17.45-.38.77-.72 1.11-.34.34-.66.55-1.11.72-.34.13-.85.29-1.79.33-1.01.05-1.32.06-3.89.06s-2.88-.01-3.89-.06c-.94-.04-1.45-.2-1.79-.33-.45-.17-.77-.38-1.11-.72-.34-.34-.55-.66-.72-1.11-.13-.34-.29-.85-.33-1.79-.05-1.01-.06-1.32-.06-3.89s.01-2.88.06-3.89c.04-.94.2-1.45.33-1.79.17-.45.38-.77.72-1.11.34-.34.66-.55 1.11-.72.34-.13.85-.29 1.79-.33 1.01-.05 1.32-.06 3.89-.06Zm0-1.73c-2.61 0-2.94.01-3.97.06-1.02.05-1.72.21-2.33.45-.63.25-1.17.57-1.7 1.11-.54.53-.86 1.07-1.11 1.7-.24.61-.4 1.31-.45 2.33-.05 1.03-.06 1.36-.06 3.98s.01 2.95.06 3.98c.05 1.02.21 1.72.45 2.33.25.63.57 1.17 1.11 1.7.53.54 1.07.86 1.7 1.11.61.24 1.31.4 2.33.45 1.03.05 1.36.06 3.97.06s2.94-.01 3.97-.06c1.02-.05 1.72-.21 2.33-.45.63-.25 1.17-.57 1.7-1.11.54-.53.86-1.07 1.11-1.7.24-.61.4-1.31.45-2.33.05-1.03.06-1.36.06-3.98s-.01-2.95-.06-3.98c-.05-1.02-.21-1.72-.45-2.33-.25-.63-.57-1.17-1.11-1.7-.53-.54-1.07-.86-1.7-1.11-.61-.24-1.31-.4-2.33-.45-1.03-.05-1.36-.06-3.97-.06Zm0 4.67a4.96 4.96 0 1 0 0 9.92 4.96 4.96 0 0 0 0-9.92Zm0 8.18a3.22 3.22 0 1 1 0-6.44 3.22 3.22 0 0 1 0 6.44Zm6.31-8.38a1.16 1.16 0 1 1-2.32 0 1.16 1.16 0 0 1 2.32 0Z"/></svg>';

const BACK_LABEL = { de: "Zurück zur Übersicht", en: "Back to overview", ru: "Назад к обзору", ua: "Назад до огляду", bg: "Обратно към прегледа", mk: "Назад кон прегледот" };
const CTA_LABEL = { de: "Kostenfreie Ersteinschätzung vereinbaren", en: "Schedule a Free Initial Assessment", ru: "Записаться на бесплатную первичную оценку", ua: "Записатися на безкоштовну первинну оцінку", bg: "Свържете се с нас сега", mk: "Стапете во контакт сега" };

let written = 0, skippedEmpty = 0;

function log(msg) { console.log(msg); }

function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }

function loadDict(lang) {
  if (lang === "de") return {};
  const p = path.join(ROOT, "i18n", lang + ".json");
  const d = readJson(p);
  const out = {};
  Object.keys(d).forEach((k) => { if (k.charAt(0) !== "_") out[k] = d[k]; });
  return out;
}

function loadBase() {
  const d = readJson(path.join(ROOT, "i18n", "de.json"));
  const out = {};
  Object.keys(d).forEach((k) => { if (k.charAt(0) !== "_") out[k] = d[k]; });
  return out;
}

function val(dict, base, key) {
  if (dict && dict[key] != null && dict[key] !== "") return dict[key];
  return base[key] != null ? base[key] : key;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}
function escapeAttr(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* ---------- i18n substitution (mirrors js/i18n.js applyDict, statically) ---------- */
function applyI18nText(html, attrName, dict, base, escapeFn) {
  const re = new RegExp('<([a-zA-Z0-9]+)([^>]*?)\\s' + attrName + '="([^"]+)"([^>]*)>([\\s\\S]*?)</\\1>', "g");
  return html.replace(re, (whole, tag, before, key, after) => {
    const text = escapeFn(val(dict, base, key));
    return "<" + tag + before + " " + attrName + '="' + key + '"' + after + ">" + text + "</" + tag + ">";
  });
}

function applyI18nMeta(html, dict, base) {
  const re = /<meta\b([^>]*?)\sdata-i18n-meta="([^"]+)"([^>]*?)\scontent="([^"]*)"([^>]*)>/g;
  return html.replace(re, (whole, before, key, mid, _old, after) => {
    return "<meta" + before + ' data-i18n-meta="' + key + '"' + mid + ' content="' + escapeAttr(val(dict, base, key)) + '"' + after + ">";
  });
}

function applyI18nAttr(html, dict, base) {
  const tagRe = /<([a-zA-Z0-9]+)\b[^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/g;
  return html.replace(tagRe, (wholeTag, tag, spec) => {
    const pairs = spec.split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
      const i = s.indexOf(":");
      return { attr: s.slice(0, i).trim(), key: s.slice(i + 1).trim() };
    });
    let out = wholeTag;
    pairs.forEach((p) => {
      const attrRe = new RegExp("\\b" + p.attr + '="[^"]*"');
      out = out.replace(attrRe, p.attr + '="' + escapeAttr(val(dict, base, p.key)) + '"');
    });
    return out;
  });
}

function applyI18n(html, dict, base) {
  html = applyI18nText(html, "data-i18n-html", dict, base, (s) => s); // unescaped: trusted own markup (e.g. <em>)
  html = applyI18nText(html, "data-i18n", dict, base, escapeHtml);
  html = applyI18nText(html, "data-i18n-title", dict, base, escapeHtml);
  html = applyI18nMeta(html, dict, base);
  html = applyI18nAttr(html, dict, base);
  return html;
}

/* ---------- SEO tag rewriting (canonical / hreflang / og:url / og:locale / html lang) ---------- */
function pathFor(lang, subPath) {
  const rest = subPath === "/" ? "/" : subPath;
  return lang === "de" ? rest : "/" + lang + rest;
}

function rewriteSeoTags(html, lang, subPath) {
  const url = SITE_ORIGIN + pathFor(lang, subPath);
  html = html.replace(/<html lang="de">/, '<html lang="' + HTML_LANG[lang] + '">');
  html = html.replace(/(<link rel="canonical" id="canonical-link" href=")[^"]*(")/, "$1" + url + "$2");
  html = html.replace(/(<meta property="og:url" id="og-url" content=")[^"]*(")/, "$1" + url + "$2");
  html = html.replace(/(<meta property="og:locale" id="og-locale" content=")[^"]*(")/, "$1" + OG_LOCALE[lang] + "$2");

  const hreflangBlock = ALL_LANGS.map((l) =>
    '    <link rel="alternate" hreflang="' + HREFLANG[l] + '" href="' + SITE_ORIGIN + pathFor(l, subPath) + '" />'
  ).join("\n") + '\n    <link rel="alternate" hreflang="x-default" href="' + SITE_ORIGIN + pathFor("de", subPath) + '" />';
  html = html.replace(/(\s*<link rel="alternate" hreflang="de"[\s\S]*?hreflang="x-default"[^>]*>)/, "\n" + hreflangBlock);
  return html;
}

function rewriteI18nBase(html, base) {
  const json = JSON.stringify(base);
  return html.replace(
    /(<!-- I18N_BASE_START[\s\S]*?<script type="application\/json" id="i18n-base">)[\s\S]*?(<\/script>\s*<!-- I18N_BASE_END -->)/,
    "$1" + json + "$2"
  );
}

function writeFile(relPath, content) {
  const abs = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
  written++;
  log("  wrote " + relPath.replace(/\\/g, "/") + " (" + content.length + " bytes)");
}

/* ---------- Homepage per language ---------- */
function generateLangHomepages(sourceHtml, base) {
  log("\nHomepage language variants:");
  LANGS.forEach((lang) => {
    const dict = loadDict(lang);
    let html = applyI18n(sourceHtml, dict, base);
    html = localizeNewsLinks(html, lang);
    html = rewriteSeoTags(html, lang, "/");
    html = rewriteI18nBase(html, base);
    writeFile(path.join(lang, "index.html"), html);
  });
}

/* ---------- Post pages ---------- */
function pick(field, lang) {
  if (field == null) return "";
  if (typeof field === "string") return field;
  return field[lang] || field.de || field[Object.keys(field)[0]] || "";
}

function paragraphsHtml(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => "<p>" + escapeHtml(p).replace(/\n/g, "<br>") + "</p>")
    .join("\n          ");
}

function fmtDate(iso, htmlLang) {
  const d = new Date(iso);
  if (isNaN(d)) return iso || "";
  try {
    return new Intl.DateTimeFormat(htmlLang, { day: "2-digit", month: "long", year: "numeric" }).format(d);
  } catch (e) { return iso; }
}

function extractShell(sourceHtml) {
  const headMatch = sourceHtml.match(/<head>([\s\S]*?)<\/head>/);
  const preMainMatch = sourceHtml.match(/<body>([\s\S]*?)<main id="main">/);
  const postMainMatch = sourceHtml.match(/<\/main>([\s\S]*?)<\/body>/);
  if (!headMatch || !preMainMatch || !postMainMatch) {
    throw new Error("extractShell: could not locate <head>/<body>/<main id=\"main\"> markers in index.html — has the structure changed?");
  }
  return { head: headMatch[1], preMain: preMainMatch[1], postMain: postMainMatch[1] };
}

// Anchors that only exist on the homepage (not on a standalone post page) —
// header/footer nav must point back at the homepage, not scroll-to-nowhere.
const HOMEPAGE_ONLY_ANCHORS = ["fokus", "leistungen", "foreign-desk", "anwaelte", "bewertungen", "aktuelles", "kontakt", "impressum"];
function fixHomepageAnchors(html, lang) {
  const home = pathFor(lang, "/");
  const re = new RegExp('href="#(' + HOMEPAGE_ONLY_ANCHORS.join("|") + ')"', "g");
  return html.replace(re, 'href="' + home + '#$1"');
}

// The chrome links to the news listing with the root-absolute German URL
// ("/aktuelles/..."); on a language page it must carry the language prefix
// ("/en/aktuelles/..."). Only matches the un-prefixed German form, so it never
// double-prefixes links this generator already localized via pathFor().
function localizeNewsLinks(html, lang) {
  if (lang === "de") return html;
  return html
    .replace(/href="\/aktuelles/g, 'href="/' + lang + '/aktuelles')
    .replace(/href="\/foreign-desk/g, 'href="/' + lang + '/foreign-desk');
}

function catLabelFor(categories, id, lang) {
  for (let i = 0; i < categories.length; i++) {
    if (categories[i].id === id) return pick(categories[i].label, lang);
  }
  return "";
}

function renderPostPage(shell, post, lang, base) {
  const dict = loadDict(lang);
  const htmlLang = HTML_LANG[lang];
  const title = pick(post.title, lang);
  const excerpt = pick(post.excerpt, lang);
  const body = pick(post.body, lang) || excerpt;
  const dateHuman = fmtDate(post.date, htmlLang);
  const subPath = "/aktuelles/" + post.id + "/";
  const url = SITE_ORIGIN + pathFor(lang, subPath);
  const image = post.image ? SITE_ORIGIN + "/" + post.image.replace(/^\/+/, "") : SITE_ORIGIN + "/assets/court-building.jpg";
  const backLabel = BACK_LABEL[lang] || BACK_LABEL.de;
  const ctaLabel = CTA_LABEL[lang] || CTA_LABEL.de;

  // Head: swap title/description/canonical/hreflang/og for this specific post.
  let head = shell.head;
  head = head.replace(/<title[^>]*>[\s\S]*?<\/title>/, "<title>" + escapeHtml(title) + " | Shalumov &amp; Partner</title>");
  head = head.replace(/(<meta name="description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(excerpt) + "$2");
  head = head.replace(/(<meta property="og:title"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(title) + "$2");
  head = head.replace(/(<meta property="og:description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(excerpt) + "$2");
  head = head.replace(/(<meta property="og:type" content=")[^"]*(")/, "$1article$2");
  head = head.replace(/(<meta property="og:image" content=")[^"]*(")/, "$1" + image + "$2");
  head = head.replace(/data-i18n-title="meta.title"/, "");
  head = head.replace(/data-i18n-meta="meta\.(description|title)"/g, "");
  head = rewriteSeoTags("<html lang=\"de\">" + head, lang, subPath).replace(/^<html lang="[a-z]+">/, "");
  head = rewriteI18nBase(head, base);
  // Replace LegalService JSON-LD with a BlogPosting schema for this post.
  head = head.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    "<script type=\"application/ld+json\">" + JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: title,
      description: excerpt,
      image: image,
      datePublished: post.date,
      inLanguage: htmlLang,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      author: { "@type": "Organization", name: "Shalumov & Partner" },
      publisher: {
        "@type": "Organization",
        name: "Shalumov & Partner",
        logo: { "@type": "ImageObject", url: SITE_ORIGIN + "/assets/Dash_Logo.png" },
      },
    }) + "</script>"
  );

  let preMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.preMain, dict, base), lang), lang);
  let postMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.postMain, dict, base), lang), lang);

  // Staggered load-in for the article — same reveal mechanism as the rest of
  // the site (main.js), just applied here since the generator never had it.
  let d = 0;
  const imageStep = post.image
    ? '          <img class="post-hero-img reveal" data-reveal-delay="' + (++d) + '" src="/' + escapeAttr(post.image.replace(/^\/+/, "")) + '" alt="">\n'
    : "";
  const main =
    '<main id="main">\n' +
    '      <span id="top"></span>\n' +
    '      <article class="section post-page">\n' +
    '        <div class="wrap post-page-wrap">\n' +
    '          <p class="eyebrow reveal"><a class="post-back" href="' + pathFor(lang, "/aktuelles/") + '">&larr; ' + escapeHtml(backLabel) + "</a></p>\n" +
    '          <p class="post-date reveal" data-reveal-delay="' + (++d) + '">' + escapeHtml(dateHuman) + "</p>\n" +
    "          <h1 class=\"h-lg reveal\" data-reveal-delay=\"" + (++d) + "\">" + escapeHtml(title) + "</h1>\n" +
    imageStep +
    '          <div class="post-body reveal" data-reveal-delay="' + (++d) + '">\n          ' + paragraphsHtml(body) + "\n          </div>\n" +
    '          <a class="btn btn-primary reveal" data-reveal-delay="' + (++d) + '" href="' + pathFor(lang, "/") + '#kontakt">' + escapeHtml(ctaLabel) + "</a>\n" +
    "        </div>\n" +
    "      </article>\n" +
    "    </main>";

  return (
    "<!doctype html>\n<html lang=\"" + htmlLang + "\">\n  <head>" + head + "</head>\n\n  <body>" +
    preMain + main + postMain + "\n  </body>\n</html>\n"
  );
}

function generatePostPages(shell, base) {
  const postsPath = path.join(ROOT, "content", "posts.json");
  const data = readJson(postsPath);
  const posts = (data && data.posts) || [];
  if (!posts.length) { log("\nNo posts in content/posts.json — skipping post-page generation."); return []; }

  log("\nPost pages (" + posts.length + " post(s) × " + ALL_LANGS.length + " languages):");
  const urls = [];
  posts.forEach((post) => {
    if (!post.id) { log("  ! skipping a post with no id: " + JSON.stringify(post).slice(0, 60)); skippedEmpty++; return; }
    ALL_LANGS.forEach((lang) => {
      const html = renderPostPage(shell, post, lang, base);
      const rel = (lang === "de" ? "" : lang + path.sep) + path.join("aktuelles", post.id, "index.html");
      writeFile(rel, html);
      urls.push({ lang, subPath: "/aktuelles/" + post.id + "/" });
    });
  });
  return urls;
}

/* ---------- News listing page ( /aktuelles/ ) ---------- */
function renderNewsListingPage(shell, lang, base, posts, categories) {
  const dict = loadDict(lang);
  const htmlLang = HTML_LANG[lang];
  const subPath = "/aktuelles/";
  const url = SITE_ORIGIN + pathFor(lang, subPath);
  const pageTitle = val(dict, base, "news.pageTitle");
  const eyebrow = val(dict, base, "news.eyebrow");
  const lead = val(dict, base, "news.lead");
  const allLabel = val(dict, base, "news.all");
  const filterAria = val(dict, base, "news.filterAria");
  const emptyMsg = val(dict, base, "news.empty2");
  const readMore = val(dict, base, "news.readMore");

  // Head: this is a collection page — swap title/description/canonical/hreflang.
  let head = shell.head;
  head = head.replace(/<title[^>]*>[\s\S]*?<\/title>/, "<title>" + escapeHtml(pageTitle) + " | Shalumov &amp; Partner</title>");
  head = head.replace(/(<meta name="description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(lead) + "$2");
  head = head.replace(/(<meta property="og:title"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(pageTitle) + "$2");
  head = head.replace(/(<meta property="og:description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(lead) + "$2");
  // Drop the i18n hooks on title/description so js/i18n.js won't overwrite the
  // baked collection metadata with the homepage's meta.title/meta.description.
  head = head.replace(/data-i18n-title="meta.title"/, "");
  head = head.replace(/data-i18n-meta="meta\.(description|title)"/g, "");
  head = rewriteSeoTags('<html lang="de">' + head, lang, subPath).replace(/^<html lang="[a-z]+">/, "");
  head = rewriteI18nBase(head, base);
  head = head.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    '<script type="application/ld+json">' + JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: pageTitle,
      description: lead,
      url: url,
      inLanguage: htmlLang,
      isPartOf: { "@type": "WebSite", name: "Shalumov & Partner", url: SITE_ORIGIN + "/" },
      hasPart: posts.map((p) => ({
        "@type": "BlogPosting",
        headline: pick(p.title, lang),
        description: pick(p.excerpt, lang),
        datePublished: p.date,
        url: SITE_ORIGIN + pathFor(lang, "/aktuelles/" + p.id + "/"),
      })),
    }) + "</script>"
  );

  const searchLabel = val(dict, base, "news.search");
  const loadMoreLabel = val(dict, base, "news.loadMore");
  const categoryLabel = val(dict, base, "news.category");
  const fromLabel = val(dict, base, "news.from");
  const toLabel = val(dict, base, "news.to");
  const resetLabel = val(dict, base, "news.reset");

  // Category dropdown: "Alle" + one <option> per defined category. Filter +
  // date range + search all run client-side; everything is baked, so it's
  // fully crawlable and works with JS off (unfiltered, all cards shown).
  let catOptions = '<option value="all">' + escapeHtml(allLabel) + "</option>";
  categories.forEach((cat) => {
    catOptions += '<option value="' + escapeAttr(cat.id) + '">' + escapeHtml(pick(cat.label, lang)) + "</option>";
  });

  const catOf = (post) => (post.category ? catLabelFor(categories, post.category, lang) : "");
  const hrefOf = (post) => pathFor(lang, "/aktuelles/" + post.id + "/");
  // Lowercased title+excerpt, baked onto each item so the client search can
  // match without re-reading the DOM text; data-date drives the calendar range.
  const searchAttr = (post) =>
    ' data-search="' + escapeAttr((pick(post.title, lang) + " " + pick(post.excerpt, lang)).toLowerCase()) + '"' +
    ' data-date="' + escapeAttr(post.date || "") + '"';
  // Posts without a photo get a branded category tile instead of an empty box.
  const phMedia = (post, mediaCls) =>
    '<div class="' + mediaCls + " " + mediaCls + '--ph"><span class="news-ph-word" aria-hidden="true">' +
    escapeHtml(catOf(post) || "§") + "</span></div>";

  // The newest post becomes the big featured lead (image/tile beside the text).
  function featuredHtml(post) {
    const media = post.image
      ? '<div class="news-featured-media"><img class="news-featured-img" src="/' + escapeAttr(post.image.replace(/^\/+/, "")) + '" alt="" loading="lazy"></div>'
      : phMedia(post, "news-featured-media");
    const cat = catOf(post);
    return (
      '<article class="news-featured js-filter-item reveal" data-category="' + escapeAttr(post.category || "") + '"' + searchAttr(post) + ">" +
      '<a class="news-featured-link" href="' + escapeAttr(hrefOf(post)) + '">' + media +
      '<div class="news-featured-body">' +
      '<p class="post-meta">' + (cat ? '<span class="post-cat">' + escapeHtml(cat) + "</span>" : "") +
      '<span class="post-date">' + escapeHtml(fmtDate(post.date, htmlLang)) + "</span></p>" +
      '<h2 class="news-featured-title">' + escapeHtml(pick(post.title, lang)) + "</h2>" +
      (pick(post.excerpt, lang) ? '<p class="news-featured-excerpt">' + escapeHtml(pick(post.excerpt, lang)) + "</p>" : "") +
      '<span class="news-card-more">' + escapeHtml(readMore) + " &rarr;</span>" +
      "</div></a></article>"
    );
  }

  // The remaining posts as cards in the magazine grid.
  function cardHtml(post, i) {
    const cat = catOf(post);
    const media = post.image
      ? '<div class="news-card-media"><img class="news-card-img" src="/' + escapeAttr(post.image.replace(/^\/+/, "")) + '" alt="" loading="lazy"></div>'
      : phMedia(post, "news-card-media");
    return (
      '<article class="news-card js-filter-item reveal" data-category="' + escapeAttr(post.category || "") + '"' + searchAttr(post) + ' data-reveal-index="' + (i % 3) + '">' +
      '<a class="news-card-link" href="' + escapeAttr(hrefOf(post)) + '">' + media +
      '<div class="news-card-body">' +
      '<p class="post-meta">' + (cat ? '<span class="post-cat">' + escapeHtml(cat) + "</span>" : "") +
      '<span class="post-date">' + escapeHtml(fmtDate(post.date, htmlLang)) + "</span></p>" +
      '<h3 class="news-card-title">' + escapeHtml(pick(post.title, lang)) + "</h3>" +
      (pick(post.excerpt, lang) ? '<p class="news-card-excerpt">' + escapeHtml(pick(post.excerpt, lang)) + "</p>" : "") +
      '<span class="news-card-more">' + escapeHtml(readMore) + " &rarr;</span>" +
      "</div></a></article>"
    );
  }

  const valid = posts.filter((p) => p.id);
  const featured = valid.length ? featuredHtml(valid[0]) : "";
  const gridCards = valid.slice(1).map((p, i) => "\n            " + cardHtml(p, i)).join("");

  // Constrain the calendar to the actual post range (valid is newest-first).
  const newest = valid.length ? valid[0].date || "" : "";
  const oldest = valid.length ? valid[valid.length - 1].date || "" : "";
  const dateBounds = (oldest ? ' min="' + escapeAttr(oldest) + '"' : "") + (newest ? ' max="' + escapeAttr(newest) + '"' : "");

  const filterButtonLabel = val(dict, base, "news.filter");

  // One "Filter" button; category + calendar range live inside its dropdown
  // panel. A count badge on the trigger shows how many filters are active.
  const filterControls =
    '<div class="news-filterbox" id="news-filterbox">' +
    '<button class="news-filter-trigger" id="news-filter-trigger" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="news-filter-menu">' +
    '<svg class="news-filter-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>' +
    '<span data-i18n="news.filter">' + escapeHtml(filterButtonLabel) + "</span>" +
    '<span class="news-filter-count" id="news-filter-count" hidden aria-hidden="true"></span>' +
    '<span class="news-filter-caret" aria-hidden="true"></span>' +
    "</button>" +
    '<div class="news-filter-menu" id="news-filter-menu" role="group" aria-label="' + escapeAttr(filterAria) + '" data-i18n-attr="aria-label:news.filterAria">' +
    '<div class="news-field"><label class="news-field-label" for="news-cat" data-i18n="news.category">' + escapeHtml(categoryLabel) + "</label>" +
    '<div class="news-select"><select id="news-cat" class="news-select-input">' + catOptions +
    '</select><span class="news-select-caret" aria-hidden="true"></span></div></div>' +
    '<div class="news-dates">' +
    '<div class="news-field"><label class="news-field-label" for="news-from" data-i18n="news.from">' + escapeHtml(fromLabel) + "</label>" +
    '<input type="date" id="news-from" class="news-date"' + dateBounds + "></div>" +
    '<div class="news-field"><label class="news-field-label" for="news-to" data-i18n="news.to">' + escapeHtml(toLabel) + "</label>" +
    '<input type="date" id="news-to" class="news-date"' + dateBounds + "></div>" +
    "</div>" +
    '<button type="button" class="news-reset" id="news-reset" hidden data-i18n="news.reset">' + escapeHtml(resetLabel) + "</button>" +
    "</div></div>";

  const searchBox =
    '<div class="news-search">' +
    '<svg class="news-search-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.5" y2="16.5"></line></svg>' +
    '<input type="search" id="news-search" class="news-search-input" placeholder="' + escapeAttr(searchLabel) +
    '" aria-label="' + escapeAttr(searchLabel) + '" data-i18n-attr="placeholder:news.search;aria-label:news.search">' +
    "</div>";

  const main =
    '<main id="main">\n' +
    '      <span id="top"></span>\n' +
    '      <section class="section news-page">\n' +
    '        <div class="wrap">\n' +
    '          <div class="section-head reveal">\n' +
    '            <p class="eyebrow" data-i18n="news.eyebrow">' + escapeHtml(eyebrow) + "</p>\n" +
    '            <h1 class="h-lg" data-i18n="news.pageTitle">' + escapeHtml(pageTitle) + "</h1>\n" +
    '            <p class="section-sub" data-i18n="news.lead">' + escapeHtml(lead) + "</p>\n" +
    "          </div>\n" +
    '          <div class="news-toolbar reveal">\n' +
    "            " + filterControls + "\n" +
    "            " + searchBox + "\n" +
    "          </div>\n" +
    "          " + featured + "\n" +
    '          <div class="news-grid" id="news-grid">' + gridCards + "\n          </div>\n" +
    '          <p class="news-empty" id="news-empty" hidden data-i18n="news.empty2">' + escapeHtml(emptyMsg) + "</p>\n" +
    '          <div class="news-more-wrap"><button class="news-loadmore" id="news-loadmore" type="button" hidden data-i18n="news.loadMore">' + escapeHtml(loadMoreLabel) + "</button></div>\n" +
    "        </div>\n" +
    "      </section>\n" +
    "    </main>";

  const preMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.preMain, dict, base), lang), lang);
  const postMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.postMain, dict, base), lang), lang);

  return (
    '<!doctype html>\n<html lang="' + htmlLang + '">\n  <head>' + head + "</head>\n\n  <body>" +
    preMain + main + postMain + "\n  </body>\n</html>\n"
  );
}

function generateNewsListingPages(shell, base) {
  const data = readJson(path.join(ROOT, "content", "posts.json"));
  const posts = ((data && data.posts) || [])
    .slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const categories = (data && data.categories) || [];

  log("\nNews listing page (" + ALL_LANGS.length + " languages):");
  ALL_LANGS.forEach((lang) => {
    const html = renderNewsListingPage(shell, lang, base, posts, categories);
    const rel = (lang === "de" ? "" : lang + path.sep) + path.join("aktuelles", "index.html");
    writeFile(rel, html);
  });
}

/* ---------- Foreign Desk page ( /foreign-desk/ ) ---------- */
function renderForeignDeskPage(shell, lang, base, desks, consultationLanguages) {
  const dict = loadDict(lang);
  const htmlLang = HTML_LANG[lang];
  const subPath = "/foreign-desk/";
  const url = SITE_ORIGIN + pathFor(lang, subPath);
  const pageTitle = val(dict, base, "foreign.pageTitle");
  const eyebrow = val(dict, base, "foreign.eyebrow");
  const title = val(dict, base, "foreign.title");
  const lead = val(dict, base, "foreign.lead");
  const languagesLabel = val(dict, base, "foreign.languagesLabel");
  const note = val(dict, base, "foreign.note");
  const teamLabel = val(dict, base, "foreign.teamLabel");
  const langLabel = val(dict, base, "foreign.langLabel");
  const contactCta = val(dict, base, "foreign.contactCta");

  let head = shell.head;
  head = head.replace(/<title[^>]*>[\s\S]*?<\/title>/, "<title>" + escapeHtml(pageTitle) + " | Shalumov &amp; Partner</title>");
  head = head.replace(/(<meta name="description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(lead) + "$2");
  head = head.replace(/(<meta property="og:title"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(pageTitle) + "$2");
  head = head.replace(/(<meta property="og:description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(lead) + "$2");
  head = head.replace(/data-i18n-title="meta.title"/, "");
  head = head.replace(/data-i18n-meta="meta\.(description|title)"/g, "");
  head = rewriteSeoTags('<html lang="de">' + head, lang, subPath).replace(/^<html lang="[a-z]+">/, "");
  head = rewriteI18nBase(head, base);
  head = head.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    '<script type="application/ld+json">' + JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: pageTitle,
      description: lead,
      url: url,
      inLanguage: htmlLang,
      isPartOf: { "@type": "WebSite", name: "Shalumov & Partner", url: SITE_ORIGIN + "/" },
      about: desks.map((d) => ({ "@type": "Person", name: d.name, jobTitle: pick(d.role, lang), knowsLanguage: d.languages || [] })),
    }) + "</script>"
  );

  // Beratungssprachen come from content/foreign-desk.json — these are the
  // languages a lawyer actually advises in, NOT the languages the website UI
  // is translated into (those two were conflated before).
  const langChips = consultationLanguages
    .map((l) => '<span role="listitem">' + escapeHtml(l.label || l) +
      (l.by ? '<em class="lang-by">' + escapeHtml(l.by) + "</em>" : "") + "</span>")
    .join("");

  const deskCards = desks.map((d, i) => {
    const media = d.image
      ? '<figure class="desk-photo"><img src="/' + escapeAttr(String(d.image).replace(/^\/+/, "")) + '" alt="' + escapeAttr(d.name) + '" loading="lazy" decoding="async"></figure>'
      : "";
    const langs = (d.languages || []).map((l) => '<span class="desk-lang">' + escapeHtml(l) + "</span>").join("");
    let links = "";
    if (d.profile) links += '<a class="link-arrow" href="' + escapeAttr(d.profile.charAt(0) === "/" ? pathFor(lang, d.profile.replace(/^\/(?=#)/, "/")) : d.profile) + '" data-i18n="foreign.counselCta">' + escapeHtml(val(dict, base, "foreign.counselCta")) + "</a>";
    // Icon-only social buttons, and only for URLs that actually exist in the
    // data — an empty field simply renders nothing rather than a dead link.
    let social = "";
    if (d.linkedin) social += '<a class="social-link" href="' + escapeAttr(d.linkedin) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeAttr(d.name) + ' — LinkedIn">' + LINKEDIN_ICON + "</a>";
    if (d.instagram) social += '<a class="social-link" href="' + escapeAttr(d.instagram) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeAttr(d.name) + ' — Instagram">' + INSTAGRAM_ICON + "</a>";
    if (social) links += '<span class="social-links">' + social + "</span>";
    return (
      '\n            <article class="desk-card reveal" data-reveal-index="' + (i % 2) + '">' + media +
      '<div class="desk-body">' +
      '<p class="desk-role">' + escapeHtml(pick(d.role, lang)) + "</p>" +
      '<h3 class="desk-name">' + escapeHtml(d.name) + "</h3>" +
      (pick(d.body, lang) ? "<p>" + escapeHtml(pick(d.body, lang)) + "</p>" : "") +
      (langs ? '<p class="desk-lang-label">' + escapeHtml(langLabel) + '</p><div class="desk-langs">' + langs + "</div>" : "") +
      (links ? '<div class="desk-links">' + links + "</div>" : "") +
      "</div></article>"
    );
  }).join("");

  // With no confirmed contact yet, skip the "Ansprechpartner" heading and
  // grid entirely rather than show a heading over empty space.
  const teamBlock = desks.length
    ? '          <h2 class="foreign-team-label reveal" data-i18n="foreign.teamLabel">' + escapeHtml(teamLabel) + "</h2>\n" +
      '          <div class="desk-grid">' + deskCards + "\n          </div>\n"
    : "";

  const main =
    '<main id="main">\n' +
    '      <span id="top"></span>\n' +
    '      <section class="section foreign-page">\n' +
    '        <div class="wrap">\n' +
    '          <div class="section-head reveal">\n' +
    '            <p class="eyebrow" data-i18n="foreign.eyebrow">' + escapeHtml(eyebrow) + "</p>\n" +
    '            <h1 class="h-lg" data-i18n="foreign.title">' + escapeHtml(title) + "</h1>\n" +
    '            <p class="section-sub" data-i18n="foreign.lead">' + escapeHtml(lead) + "</p>\n" +
    "          </div>\n" +
    '          <div class="foreign-languages reveal">\n' +
    '            <p class="foreign-label" data-i18n="foreign.languagesLabel">' + escapeHtml(languagesLabel) + "</p>\n" +
    '            <div class="language-list" role="list">' + langChips + "</div>\n" +
    '            <p class="foreign-note" data-i18n="foreign.note">' + escapeHtml(note) + "</p>\n" +
    "          </div>\n" +
    teamBlock +
    '          <div class="foreign-cta reveal">\n' +
    '            <a class="btn btn-primary" href="' + pathFor(lang, "/") + '#kontakt" data-i18n="foreign.contactCta">' + escapeHtml(contactCta) + "</a>\n" +
    "          </div>\n" +
    "        </div>\n" +
    "      </section>\n" +
    "    </main>";

  const preMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.preMain, dict, base), lang), lang);
  const postMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.postMain, dict, base), lang), lang);

  return (
    '<!doctype html>\n<html lang="' + htmlLang + '">\n  <head>' + head + "</head>\n\n  <body>" +
    preMain + main + postMain + "\n  </body>\n</html>\n"
  );
}

/* ---------- Foreign Desk individual profile page ( /foreign-desk/<id>/ ) ---
   For a desk entry with a `fullProfile` block (currently only needed for
   Andrii Krasovytskyi's legally-reviewed, multi-section profile — a compact
   desk-card cannot hold a jurisdiction-boundary section, a focus-area list
   and a mandate-formation notice without either overflowing or getting cut).
   Everything here is read straight from content/foreign-desk.json — no
   wording is invented here, since this content is legally reviewed text. */
function renderDeskProfilePage(shell, lang, base, desk) {
  const dict = loadDict(lang);
  const htmlLang = HTML_LANG[lang];
  const fp = desk.fullProfile || {};
  const roleTitle = pick(desk.role, lang);
  const subPath = "/foreign-desk/" + desk.id + "/";
  const url = SITE_ORIGIN + pathFor(lang, subPath);
  const headline = pick(fp.headline, lang) || roleTitle;
  const backLabel = BACK_LABEL[lang] || BACK_LABEL.de;

  let head = shell.head;
  head = head.replace(/<title[^>]*>[\s\S]*?<\/title>/, "<title>" + escapeHtml(desk.name) + " — " + escapeHtml(roleTitle) + " | Shalumov &amp; Partner</title>");
  head = head.replace(/(<meta name="description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(headline) + "$2");
  head = head.replace(/(<meta property="og:title"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(desk.name) + "$2");
  head = head.replace(/(<meta property="og:description"[^>]*content=")[^"]*(")/, "$1" + escapeAttr(headline) + "$2");
  head = head.replace(/data-i18n-title="meta.title"/, "");
  head = head.replace(/data-i18n-meta="meta\.(description|title)"/g, "");
  head = rewriteSeoTags('<html lang="de">' + head, lang, subPath).replace(/^<html lang="[a-z]+">/, "");
  head = rewriteI18nBase(head, base);
  const personLd = {
    "@type": "Person",
    name: desk.name,
    jobTitle: roleTitle,
    knowsLanguage: desk.languages || [],
    url: url,
  };
  if (desk.image) personLd.image = SITE_ORIGIN + "/" + String(desk.image).replace(/^\/+/, "");
  head = head.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    '<script type="application/ld+json">' + JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      mainEntity: personLd,
      inLanguage: htmlLang,
      isPartOf: { "@type": "WebSite", name: "Shalumov & Partner", url: SITE_ORIGIN + "/" },
    }) + "</script>"
  );

  const media = desk.image
    ? '<figure class="desk-profile-photo"><img src="/' + escapeAttr(String(desk.image).replace(/^\/+/, "")) +
      '" alt="' + escapeAttr(desk.name) + '" loading="lazy" decoding="async"></figure>'
    : "";
  const langs = (desk.languages || []).map((l) => '<span class="desk-lang">' + escapeHtml(l) + "</span>").join("");
  const focusList = fp.focusItems ? (fp.focusItems[lang] || fp.focusItems.de || []) : [];
  const focusHtml = focusList.map((item) => "<li>" + escapeHtml(item) + "</li>").join("");

  // One heading+body pair, skipped entirely if the data has neither.
  function section(headingField, bodyField, extraClass) {
    const heading = headingField ? pick(headingField, lang) : "";
    const body = bodyField ? pick(bodyField, lang) : "";
    if (!heading && !body) return "";
    return (
      '<div class="desk-profile-section' + (extraClass ? " " + extraClass : "") + '">' +
      (heading ? '<h2 class="desk-profile-heading">' + escapeHtml(heading) + "</h2>" : "") +
      (body ? paragraphsHtml(body) : "") +
      "</div>\n"
    );
  }

  const contactActions =
    (fp.phone ? '<a class="desk-profile-contact-link" href="tel:' + escapeAttr(fp.phone.replace(/\s+/g, "")) + '">' + escapeHtml(fp.phone) + "</a>" : "") +
    (fp.email ? '<a class="desk-profile-contact-link" href="mailto:' + escapeAttr(fp.email) + '">' + escapeHtml(fp.email) + "</a>" : "");
  const contactSection = (fp.contactHeading || fp.contactBody)
    ? '<div class="desk-profile-section">' +
      (fp.contactHeading ? '<h2 class="desk-profile-heading">' + escapeHtml(pick(fp.contactHeading, lang)) + "</h2>" : "") +
      (fp.contactBody ? paragraphsHtml(pick(fp.contactBody, lang)) : "") +
      (fp.mandateNote ? '<p class="desk-profile-mandate-note">' + escapeHtml(pick(fp.mandateNote, lang)) + "</p>" : "") +
      (contactActions ? '<div class="desk-profile-contact-actions">' + contactActions + "</div>" : "") +
      (fp.ctaLabel ? '<a class="btn btn-primary" href="' + pathFor(lang, "/") + '#kontakt">' + escapeHtml(pick(fp.ctaLabel, lang)) + "</a>" : "") +
      "</div>\n"
    : "";

  const impressumLink = fp.impressumLinkLabel
    ? '<p class="desk-profile-impressum-link reveal"><a href="' + pathFor(lang, "/") + "#impressum-" + escapeAttr(desk.id.split("-").pop()) + '">' +
      escapeHtml(pick(fp.impressumLinkLabel, lang)) + " &rarr;</a></p>\n"
    : "";

  const main =
    '<main id="main">\n' +
    '      <span id="top"></span>\n' +
    '      <article class="section desk-profile-page">\n' +
    '        <div class="wrap post-page-wrap">\n' +
    '          <p class="eyebrow reveal"><a class="post-back" href="' + pathFor(lang, "/foreign-desk/") + '">&larr; ' + escapeHtml(backLabel) + "</a></p>\n" +
    '          <div class="desk-profile-header reveal">' + media +
    '<div class="desk-profile-headtext">' +
    '<h1 class="h-lg">' + escapeHtml(desk.name) + "</h1>" +
    '<p class="desk-profile-role">' + escapeHtml(roleTitle) + "</p>" +
    (langs ? '<div class="desk-langs">' + langs + "</div>" : "") +
    "</div></div>\n" +
    (fp.disclaimer ? '<p class="desk-profile-disclaimer reveal">' + escapeHtml(pick(fp.disclaimer, lang)) + "</p>\n" : "") +
    (headline ? '<h2 class="desk-profile-lead reveal">' + escapeHtml(headline) + "</h2>\n" : "") +
    (fp.intro ? '<div class="post-body reveal">' + paragraphsHtml(pick(fp.intro, lang)) + "</div>\n" : "") +
    (fp.focusLabel ? '<h2 class="desk-profile-heading reveal">' + escapeHtml(pick(fp.focusLabel, lang)) + "</h2>\n" : "") +
    (focusHtml ? '<ul class="focus-list reveal">' + focusHtml + "</ul>\n" : "") +
    section(fp.jurisdictionHeading, fp.jurisdictionBody) +
    section(fp.cooperationHeading, fp.cooperationBody) +
    section(fp.languagesHeading, fp.languagesBody) +
    contactSection +
    impressumLink +
    "        </div>\n" +
    "      </article>\n" +
    "    </main>";

  const preMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.preMain, dict, base), lang), lang);
  const postMain = localizeNewsLinks(fixHomepageAnchors(applyI18n(shell.postMain, dict, base), lang), lang);

  return (
    '<!doctype html>\n<html lang="' + htmlLang + '">\n  <head>' + head + "</head>\n\n  <body>" +
    preMain + main + postMain + "\n  </body>\n</html>\n"
  );
}

function generateForeignDeskPages(shell, base) {
  const p = path.join(ROOT, "content", "foreign-desk.json");
  if (!fs.existsSync(p)) { log("\nNo content/foreign-desk.json — skipping Foreign Desk pages."); return { hasForeign: false, deskProfileUrls: [] }; }
  const data = readJson(p);
  const desks = (data && data.desks) || [];
  const consultationLanguages = (data && data.consultationLanguages) || [];
  log("\nForeign Desk page (" + ALL_LANGS.length + " languages, " + desks.length + " contact(s)):");
  ALL_LANGS.forEach((lang) => {
    const html = renderForeignDeskPage(shell, lang, base, desks, consultationLanguages);
    const rel = (lang === "de" ? "" : lang + path.sep) + path.join("foreign-desk", "index.html");
    writeFile(rel, html);
  });

  const deskProfileUrls = [];
  const withProfile = desks.filter((d) => d.fullProfile && d.profile === "/foreign-desk/" + d.id + "/");
  if (withProfile.length) {
    log("Foreign Desk profile pages (" + withProfile.length + " × " + ALL_LANGS.length + " languages):");
    withProfile.forEach((desk) => {
      ALL_LANGS.forEach((lang) => {
        const html = renderDeskProfilePage(shell, lang, base, desk);
        const rel = (lang === "de" ? "" : lang + path.sep) + path.join("foreign-desk", desk.id, "index.html");
        writeFile(rel, html);
      });
      deskProfileUrls.push({ lang: "de", subPath: "/foreign-desk/" + desk.id + "/" });
    });
  }
  return { hasForeign: true, deskProfileUrls };
}

/* ---------- sitemap.xml ---------- */
function generateSitemap(postUrlEntries, hasForeign, deskProfileUrls) {
  const entries = [];
  const seen = new Set();

  // A page that exists in all 6 languages (homepage, post pages).
  function addLocalizedEntry(subPath, priority, changefreq) {
    if (seen.has(subPath)) return;
    seen.add(subPath);
    const alt = ALL_LANGS.map((l) =>
      '    <xhtml:link rel="alternate" hreflang="' + HREFLANG[l] + '" href="' + SITE_ORIGIN + pathFor(l, subPath) + '" />'
    ).join("\n");
    entries.push(
      "  <url>\n" +
      "    <loc>" + SITE_ORIGIN + pathFor("de", subPath) + "</loc>\n" +
      alt + "\n" +
      '    <xhtml:link rel="alternate" hreflang="x-default" href="' + SITE_ORIGIN + pathFor("de", subPath) + '" />\n' +
      "    <changefreq>" + changefreq + "</changefreq>\n" +
      "    <priority>" + priority + "</priority>\n" +
      "  </url>"
    );
  }

  // A page that exists only once, with no per-language variant.
  function addSingleEntry(absoluteUrl, priority, changefreq) {
    if (seen.has(absoluteUrl)) return;
    seen.add(absoluteUrl);
    entries.push(
      "  <url>\n" +
      "    <loc>" + absoluteUrl + "</loc>\n" +
      "    <changefreq>" + changefreq + "</changefreq>\n" +
      "    <priority>" + priority + "</priority>\n" +
      "  </url>"
    );
  }

  addLocalizedEntry("/", "1.0", "monthly");
  if (hasForeign) addLocalizedEntry("/foreign-desk/", "0.8", "monthly");
  (deskProfileUrls || []).forEach((e) => addLocalizedEntry(e.subPath, "0.6", "yearly"));
  addLocalizedEntry("/aktuelles/", "0.8", "weekly");
  postUrlEntries.forEach((e) => addLocalizedEntry(e.subPath, "0.7", "yearly"));
  addSingleEntry(SITE_ORIGIN + "/datenschutz.html", "0.3", "yearly");

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    entries.join("\n") + "\n" +
    "</urlset>\n";
  writeFile("sitemap.xml", xml);
}

/* ---------- Main ---------- */
function main() {
  const sourcePath = path.join(ROOT, "index.html");
  const sourceHtml = fs.readFileSync(sourcePath, "utf8");
  const base = loadBase();

  // Keep index.html's own hreflang cluster + embedded German base in sync —
  // it's the "de" member of the same cluster as the generated language pages.
  let patchedSource = rewriteSeoTags(sourceHtml, "de", "/");
  patchedSource = rewriteI18nBase(patchedSource, base);
  if (patchedSource !== sourceHtml) {
    fs.writeFileSync(sourcePath, patchedSource, "utf8");
    log("Updated index.html (hreflang cluster + embedded #i18n-base)");
  }

  generateLangHomepages(patchedSource, base);

  const shell = extractShell(patchedSource);
  const { hasForeign, deskProfileUrls } = generateForeignDeskPages(shell, base);
  generateNewsListingPages(shell, base);
  const postUrlEntries = generatePostPages(shell, base);
  generateSitemap(postUrlEntries, hasForeign, deskProfileUrls);

  log("\nDone: " + written + " file(s) written" + (skippedEmpty ? ", " + skippedEmpty + " post(s) skipped (missing id)" : "") + ".");
}

main();
