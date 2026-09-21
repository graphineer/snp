// Vercel serverless function — GET /api/reviews?lang=de
//
// Live proxy for the "Bewertungen" section: calls Google Places API (New)
// Place Details for this firm's Google Business Profile and reshapes the
// response into exactly the JSON contract js/main.js was already written
// for (see the comment above the reviews loader IIFE there). No credential
// is ever sent to the browser — the API key stays in this function, read
// from the GOOGLE_PLACES_API_KEY environment variable set in the Vercel
// project (never committed to the repo).
//
// anwalt.de has no public API and blocks automated access, so it is not
// covered here — see README.md "Bewertungen pflegen" for how that platform
// is kept current instead (their own embeddable profile widget).
//
// Setup (one-time, in the Vercel dashboard):
//   Project -> Settings -> Environment Variables -> add
//   GOOGLE_PLACES_API_KEY = <a Places API (New) key, billing enabled,
//   ideally restricted to the Places API and to this Place ID>.
// Without that variable this function answers 500 and the site falls back
// to its existing "profiles reachable directly via the cards" message —
// it never breaks the page, it just stops updating live.

const PLACE_ID = "ChIJWWOQxzF1nkcR0bIaFYqdRcc"; // Shalumov & Partner Rechtsanwälte, Görresstraße 24, München
const FIELD_MASK = "rating,userRatingCount,reviews";

// Site language -> Google's BCP-47 code. Mirrors HTML_LANG in
// scripts/generate.js (Ukrainian is "uk" on both Google's and the site's
// side of that table, "ua" is only ever our own URL-path prefix).
const GOOGLE_LANG = { de: "de", en: "en", ru: "ru", ua: "uk", bg: "bg", mk: "mk" };

module.exports = async (req, res) => {
  if (req.method && req.method !== "GET") {
    res.status(405).json({ error: "GET only" });
    return;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "GOOGLE_PLACES_API_KEY is not configured" });
    return;
  }

  const requestedLang = String((req.query && req.query.lang) || "de").toLowerCase();
  const googleLang = GOOGLE_LANG[requestedLang] || "de";
  const limit = Math.max(1, Math.min(5, parseInt((req.query && req.query.limit) || "3", 10) || 3));

  let upstream;
  try {
    upstream = await fetch(
      "https://places.googleapis.com/v1/places/" + PLACE_ID + "?languageCode=" + googleLang,
      { headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELD_MASK } }
    );
  } catch (err) {
    res.status(502).json({ error: "Could not reach Google Places API" });
    return;
  }

  if (!upstream.ok) {
    res.status(502).json({ error: "Google Places API returned " + upstream.status });
    return;
  }

  let place;
  try {
    place = await upstream.json();
  } catch (err) {
    res.status(502).json({ error: "Google Places API returned invalid JSON" });
    return;
  }

  // Only 5-star entries are shown — same rule the site has followed since
  // reviews were first added by hand (content/reviews.json's own notes say
  // the same thing), so a mixed rating doesn't need separate moderation here.
  const reviews = (Array.isArray(place.reviews) ? place.reviews : [])
    .filter((r) => Number(r.rating) === 5)
    .slice(0, limit)
    .map((r) => {
      const originLang = (r.originalText && r.originalText.languageCode) || googleLang;
      const text = (r.text && r.text.text) || (r.originalText && r.originalText.text) || "";
      return {
        author: (r.authorAttribution && r.authorAttribution.displayName) || "",
        source: "Google",
        rating: r.rating,
        text: text,
        // Google already did the translation when originLang !== googleLang —
        // this flag is what tells the page to label it "Übersetzung" instead
        // of quietly presenting a translation as the reviewer's own words.
        translated: originLang !== googleLang,
      };
    })
    .filter((r) => r.text.trim());

  // Reviews don't need hour-fresh data — cache at Vercel's edge for a week
  // and keep serving that cached copy for up to another month while a fresh
  // fetch happens in the background if Google is briefly unreachable. This
  // is what keeps the real API cost near a dollar or two a month instead of
  // one paid call per visitor.
  res.setHeader("Cache-Control", "public, s-maxage=604800, stale-while-revalidate=2592000");
  res.status(200).json({
    platforms: {
      google: {
        score: typeof place.rating === "number" ? place.rating : null,
        count: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
      },
    },
    reviews: reviews,
  });
};
