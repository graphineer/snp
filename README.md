# Shalumov & Partner — Kanzlei-Website

Statische, mehrsprachige Website der Rechtsanwaltskanzlei **Shalumov & Partner** (München).
Ein kleines Build-Skript (Node, ohne Abhängigkeiten) erzeugt aus einer deutschen Vorlage
echte Seiten pro Sprache und pro Beitrag. Veröffentlicht wird über **GitHub Pages**
(Repository `graphineer/shalumov-partners`, Domain `shalumov-partner.de`), mit einer
Vorschau unter **https://shalumov-partner.de/staging/**.

> **Кратко (RU):** немецкий текст — прямо в `index.html`, остальные языки — в `i18n/*.json`,
> статьи — в `content/posts.json`, отзывы — в `content/reviews.json`. После любой правки:
> `npm run build`. Показать новую версию по ссылке: `npm run deploy:staging`
> (→ https://shalumov-partner.de/staging/, закрыто от поисковиков); черновики дизайна —
> `npm run deploy:development` (→ https://shalumov-partner.de/development/). Выпустить на основной сайт:
> `npm run deploy:production -- --confirm`. Подробности ниже.

---

## Gestaltung in Kürze

- **Farben:** Beige `#F3EEE6` (Fläche), Goldbeige `#BFA57A` (Linien, Ziffern), Espresso
  `#2A1F19` (Text, Kontaktbereich), Stingray `#64676B` (Nebentext), Rot `#972E49` aus der
  bisherigen Website (Marker, Schaltfläche). Die Werte stehen oben in `css/styles.css`.
- **Schrift:** nur Inter, selbst gehostet (keine Anfrage an Google).
- **Startseite:** sieben Abschnitte — Bild, Kanzlei, Rechtsgebiete, Anwälte, Bewertungen,
  Aktuelles, Kontakt. Der erste Bildschirm zeigt nur Bild und Leitsatz.
- **Telefon hochkant (und Tablet hochkant):** jeder Abschnitt füllt den Bildschirm, ein Wisch
  führt genau zum nächsten Abschnitt. Rechtsgebiete, Anwälte und Bewertungen lassen sich
  seitlich wischen. Lange Texte der Rechtsgebiete werden gekürzt und öffnen sich über
  „Mehr erfahren".
- **Desktop und Tablet quer:** normales Scrollen, die seitlichen Reihen werden zu Rastern.
- **Künstlerische Ebene (nur Development):** `css/art.css` und `js/art.js`, nach
  `styles.css` und `main.js` geladen. Sie fügen Motive hinzu, ohne Texte, Reihenfolge oder
  das Einpassen der Schrift zu ändern: das §-Zeichen als goldene Linie (Hero und Kontakt),
  römische Ziffern I–V je Abschnitt, Bögen über den Porträts, Lorbeer-Medaillen auf Espresso,
  ein großes Anführungszeichen, Papierstruktur, ein wanderndes Licht im Hero und ein goldener
  Ring am Mauszeiger. Jedes Motiv steht als eigener Block in `css/art.css` und lässt sich
  einzeln nach Staging übernehmen. Ein dunkler Abschnitt kann mit `data-ground="espresso"`
  auf Espresso liegen; Kopfzeile und Browserleiste folgen.

## Struktur

```
index.html                 Quelle: deutsche Startseite (data-i18n-Schlüssel für die anderen Sprachen)
datenschutz.html           Datenschutzerklärung (nur Deutsch)
admin.html                 Redaktionshilfe für Übersetzungen und Beiträge (lokal im Browser, wird nicht veröffentlicht)
scripts/
  generate.js              Build-Skript
  deploy.sh                Veröffentlichen: staging, development oder production
css/  styles.css fonts.css
js/   main.js              Menü, Sprachwahl, Wisch-Reihen, Profil-Fenster, E-Mail, Filter
i18n/ de.json              Nur Vorlage zum Übersetzen
      en/ru/ua/bg/mk.json  Übersetzungen
content/
  posts.json               Beiträge der Rubrik „Aktuelles"
  reviews.json             Bewertungen Google und anwalt.de
assets/                    Logo, Fotos, Schriften

# Vom Build-Skript erzeugt (eingecheckt):
en/ ru/ ua/ bg/ mk/index.html          Startseite je Sprache
aktuelles/ und <lang>/aktuelles/        Übersicht und eine Seite je Beitrag
sitemap.xml
```

## Bauen und lokal ansehen

```bash
npm run build                 # erzeugt die Sprachseiten, Beitragsseiten und sitemap.xml im Repo
python3 -m http.server 8080   # dann http://localhost:8080/
```

Nach jeder Änderung an `index.html`, `i18n/*.json`, `content/posts.json` oder
`content/reviews.json` einmal `npm run build` ausführen und das Ergebnis mit committen.
Änderungen nur an CSS oder JS brauchen keinen Build; dann in allen HTML-Dateien die
Versionsnummer `?v=` von `styles.css` bzw. `main.js` erhöhen (ein Suchen/Ersetzen), damit
Browser die neue Datei laden.

## Veröffentlichen

Beide Wege bauen die Seite, legen sie in eine eigene Arbeitskopie des Pages-Repositorys
(`.build/live`), committen dort und pushen nach `main`. GitHub Pages zeigt den neuen Stand
nach ein bis zwei Minuten. Vorher muss dieses Repository sauber committet sein, damit jede
Veröffentlichung einem Commit entspricht.

**Vorschau (Staging)** — zum Weitergeben von Links:

```bash
npm run deploy:staging
```

Ergebnis: **https://shalumov-partner.de/staging/** (alle Sprachen und Beiträge, Links
bleiben innerhalb von `/staging/`). Jede Seite trägt `noindex`, es gibt dort weder
`sitemap.xml` noch `robots.txt`; die Hauptseite bleibt unberührt.

**Entwürfe (Development)** — für Gestaltungsversuche, die noch nicht nach Staging sollen:

```bash
npm run deploy:development
```

Ergebnis: **https://shalumov-partner.de/development/**, sonst genau wie Staging.

**Hauptseite (Production):**

```bash
npm run deploy:production -- --dry-run     # nur ansehen: git -C .build/live show --stat
npm run deploy:production -- --confirm     # ersetzt die Seite unter https://shalumov-partner.de/
```

Ersetzt alle Dateien des Pages-Repositorys außer `CNAME`, `staging/` und `development/`. Das Skript bricht ab,
wenn `CNAME` nicht `shalumov-partner.de` lautet. Zurück zum vorherigen Stand: der Befehl, den
das Skript am Ende ausgibt (`git revert` des Veröffentlichungs-Commits und Push).

Weitere Optionen: `--branch NAME` pusht auf einen Branch statt auf `main` (zum Prüfen auf
GitHub vor dem Veröffentlichen), `--allow-dirty` erlaubt nicht committete Änderungen.

**Vercel:** Das Repository ist zusätzlich mit Vercel verbunden (`vercel.json`); Vercel baut
jeden Push mit `npm run build`. Für die Vorschau-Links ist Staging auf GitHub Pages gedacht,
weil Vercel-Vorschauen in der Regel eine Anmeldung bei Vercel verlangen.

## Beiträge („Aktuelles")

`content/posts.json`, ein Eintrag je Beitrag:

```json
{
  "id": "selbstanzeige",             // wird zur Adresse /aktuelles/selbstanzeige/
  "date": "2026-06-05",
  "updated": "2026-07-01",            // optional: Datum der letzten inhaltlichen Änderung (lastmod in sitemap.xml)
  "category": "strafrecht",           // eine id aus "categories"
  "author": "RA Daniil Shalumov",     // optional
  "source": "https://www.anwalt.de/…",// optional: Original auf anwalt.de, wird unter dem Beitrag verlinkt
  "placeholder": true,                // nur für Platzhalter: Markierung „Platzhalter", noindex, nicht in sitemap.xml
  "title":   { "de": "…", "ru": "…" },
  "excerpt": { "de": "…" },
  "body":    { "de": "Absatz\n\n## Zwischenüberschrift\n\n- Aufzählung" }
}
```

Fehlt eine Sprache, erscheint der deutsche Text. Im Text: Leerzeile = neuer Absatz,
`## ` = Zwischenüberschrift, `- ` = Aufzählung. **Stand jetzt sind alle acht Beiträge
Platzhalter** und werden durch die echten Artikel von anwalt.de ersetzt.

## Sitemap und robots.txt

`sitemap.xml` entsteht bei jedem Build (`npm run build` und jede Veröffentlichung auf die
Hauptseite) aus den Seiten, die der Build gerade geschrieben hat. Darin steht jede Seite,
die Suchmaschinen finden sollen, in jeder Sprache: Startseiten, „Aktuelles", jeder Beitrag,
Impressum und Datenschutz, mit absoluten Adressen auf https://shalumov-partner.de und den
Sprachversionen als `hreflang`. Nicht hinein kommen Seiten mit `noindex` (`admin.html`,
Platzhalter-Beiträge), Weiterleitungen (`<meta http-equiv="refresh">`) und Seiten, deren
`canonical` auf eine andere Adresse zeigt (Dubletten). Verweise auf Sprachversionen, die es
nicht gibt, lässt der Build weg und meldet sie.

- **Neuer Beitrag:** Eintrag in `content/posts.json`, dann erscheint er nach dem nächsten
  Build in jeder Sprache, in der er einen Titel hat.
- **Neue Seite:** eine HTML-Datei auf oberster Ebene (z. B. `kosten.html`) wird automatisch
  mit veröffentlicht und in die Sitemap aufgenommen; sie braucht ein eigenes
  `<link rel="canonical">` und, wenn sie nicht gefunden werden soll, `noindex`.
- **lastmod:** bei Beiträgen `updated` bzw. `date`, sonst das Datum des letzten Commits, der
  die Quellen der Seite inhaltlich geändert hat (nur `?v=`-Nummern zählen nicht).

`robots.txt` erlaubt alles außer `admin.html` und nennt die Sitemap. Staging und
Development bekommen weder `sitemap.xml` noch `robots.txt`, ihre Seiten tragen `noindex`.
Nach einer Veröffentlichung prüfen: https://shalumov-partner.de/sitemap.xml und
https://shalumov-partner.de/robots.txt; in der Google Search Console einmalig die
Sitemap-Adresse einreichen.

## Bewertungen

`content/reviews.json` enthält je Plattform Name, Gesamtnote, Anzahl, Profil-Link und bis
zu drei freigegebene Bewertungen. Beide Plattformen werden gleich dargestellt, Google links,
anwalt.de rechts; auf dem Telefon je eine Bewertung (auf hohen Bildschirmen zwei). Für anwalt.de lädt, solange keine
Bewertungen eingetragen sind, das offizielle anwalt.de-Widget (`platforms.anwalt.widget`).
Note und Anzahl von Hand aktualisieren und `npm run build` ausführen.

`api/reviews.js` (Google Places über eine Vercel-Funktion) wird von dieser Fassung nicht
aufgerufen: GitHub Pages kann keine Serverfunktionen ausführen. Siehe `INTEGRATIONS.md`.

## Texte direkt ändern

- **Kontakt** (Telefon, E-Mail, Adresse): Abschnitt `id="kontakt"` in `index.html`. Auf
  Telefonen und Tablets ist Kontakt der letzte Bildschirm und trägt die kurze Fußzeile, die
  Seite endet dort (kein weiterer Halt, an dem ein Wisch zurückfedern könnte).
- **Impressum:** eigene Seite `impressum.html` (wie `datenschutz.html`, in allen Sprachen
  Deutsch), verlinkt in der Fußzeile; Andriis Pflichtangaben unter `impressum.html#krasovytskyi`.
  Alte Verweise auf `/#impressum` leitet `main.js` dorthin weiter. Das Impressum ist
  gesetzlich vorgeschrieben (§ 5 DDG) und darf nicht entfallen.
- **E-Mail-Adresse:** steht im HTML nur als „kanzlei (at) shalumov-partner.de“; `main.js` (auf
  den Rechtsseiten ein kleines Skript am Ende) setzt Adresse und `mailto:` erst im Browser
  zusammen. Das hält einfache Adress-Sammler ab, nicht jeden; ein Spamfilter bleibt nötig.
- **Ein Element in einer Sprache weglassen:** in `i18n/<sprache>.json` den Wert `false` eintragen
  (zum Beispiel `"hero.lead": false`: dann steht auf der ersten Seite dieser Sprache nur der
  Leitsatz).
- **Russisch und Ukrainisch** haben im Fokus einen eigenen Text (russischsprachiger Anwalt,
  vom Mandanten freigegeben); alle anderen Texte entsprechen in allen Sprachen dem Deutschen.
- **Silbentrennung:** keine automatische Trennung; Wörter wie „Wirtschaftsstrafrecht“ werden
  nie getrennt. Nur ein weiches Trennzeichen (`&shy;`) im Text kann ein Wort umbrechen.
- **Anwälte:** Karten im Abschnitt `id="anwaelte"`, ausführliche Texte in den
  `<dialog class="sheet">`-Elementen darunter.

## Andrii Krasovytskyi (Of Counsel für ukrainisches Recht)

Im Oktober 2026 vorübergehend entfernt, im Dezember 2026 wieder aufgenommen. Texte:
`foreign.andrii.*` und `ofcounsel.*` in `i18n/*.json` (Deutsch direkt in `index.html`),
freigegeben in `Website_Texte_Andrii_Krasovytskyi_Endfassung.docx`. Bindend: nie
„Rechtsanwalt", „RA", „Fachanwalt" oder „Partner" für ihn; „Of Counsel" nur mit
„für ukrainisches Recht"; der Registrierungshinweis bleibt direkt unter dem Namen sichtbar;
Verweis auf seine Pflichtangaben im Impressum (`impressum.html#krasovytskyi`). Nicht
veröffentlichen: persönliche Steuernummer und Versicherungsscheinnummer.

## Gut zu wissen

- **Datenschutz:** keine externen Schriften. Das anwalt.de-Widget lädt erst im Abschnitt
  „Bewertungen" und ist in Abschnitt 7 von `datenschutz.html` beschrieben. Abschnitt 6
  erwähnt noch `localStorage`, das die Seite nicht mehr verwendet — bitte rechtlich prüfen
  und anpassen.
- **SEO:** eigene URL je Sprache und Beitrag, `hreflang`, `LegalService`- und
  `BlogPosting`-Daten, `sitemap.xml` mit allen Sprachversionen (siehe oben).
- **Alte Adressen** `/foreign-desk/…` leiten nur auf Vercel weiter (`vercel.json`);
  GitHub Pages kennt keine Weiterleitungen.
