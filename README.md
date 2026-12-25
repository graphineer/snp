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
- **Gestaltung „Kolonnade" (Entwicklung):** helle Startfläche mit großem Leitsatz; darunter
  steht das Foto des Justizgebäudes in Säulen (Telefon 4, Tablet 5, Desktop 6) auf einer
  goldenen Linie. Die Abschnitte wechseln zwischen Beige, Dunkelrot und Espresso; jedes
  Kapitel trägt eine Marke „§ 1" bis „§ 6" mit einer feinen Linie bis zum Rand. Die
  Kopfzeile übernimmt die Farbe des Abschnitts darunter (auch die Farbe der Browserleiste).
- **Fokus:** eine ruhige Zeile zur Kanzlei, dann die drei Schwerpunkte als große Schrift,
  jeder auf einer Goldlinie mit seiner römischen Ziffer (I, II, III), darunter vier kurze
  Stichworte in einem Raster und die Beratungssprachen. Am Telefon wird die Schrift so groß,
  wie Breite und Höhe es zulassen („Wirtschaftsstrafrecht“ bleibt ab 360 px in einer Zeile);
  am Desktop stehen Leitzeile und Stichworte links, die Schwerpunkte rechts. Russisch und
  Ukrainisch nennen ihre eigenen drei Schwerpunkte (Straf-, Zivil- und Gesellschaftsrecht).
  Passt der Abschnitt auf einem Telefon nur mit deutlich kleinerer Schrift auf den
  Bildschirm, entfällt dort der Hinweis unter den Sprachen.
- **Bewertungen:** jede Plattform als Medaille: die Note in einem Lorbeerkranz aus
  Goldlinie, fünf Sterne im Bogen darüber, der Name darunter wie eine Inschrift. Der Kranz
  wird in `scripts/generate.js` (`MEDAL_SVG`) einmal berechnet und für alle Sprachen
  eingesetzt. Fünf goldene Sterne stehen bei jedem Zitat (am Telefon vor dem Namen, am
  Desktop über dem Zitat); gezeigt werden nur Bewertungen mit fünf Sternen. Wo am Telefon
  der Platz knapp ist, werden nur Medaillen und Zitat kleiner (`--fit-rv`), nicht die ganze
  Seite. Die Medaillen blenden nur ein: Ein SVG zu verschieben oder zu vergrößern,
  während es einblendet, hielt schnelles Wischen auf Telefonen auf.
- **Bewegung (Startseite):** beim ersten Besuch einer Sitzung ein Vorhang mit dem Logo (ein
  Klick, Tippen oder Scrollen beendet ihn sofort; nicht bei Links auf einen Abschnitt wie
  `/#kontakt`). Der Leitsatz steigt Wort für Wort auf, danach wachsen die Säulen
  nacheinander von unten. Desktop: beim Scrollen bleibt der erste Bildschirm kurz stehen,
  die Säulen werden breiter, bis das ganze Foto zu sehen ist, und der Leitsatz weicht nach
  oben. Beim Erscheinen der Abschnitte zeichnen sich die Kapitellinien, Listen und
  Sprachen treten nacheinander ein, Porträts werden von unten aufgedeckt, der Schriftzug
  im Fuß steigt auf. Zwischen den Seiten zieht die neue Seite von unten auf. Alles das
  steht im Teil „Stage" von `css/styles.css` und `js/main.js` und entfällt bei „Bewegung
  reduzieren" im Betriebssystem; der Inhalt ist derselbe.
- **Kopfzeile über dem ersten Bildschirm:** bleibt durchsichtig, auch beim Wischen. Eine
  Kopfzeile, die zu Beginn eines Wischs Farbe und Unschärfe ändert, hält auf Telefonen
  einen kurzen Wisch auf.

## Struktur

```
index.html                 Quelle: deutsche Startseite (data-i18n-Schlüssel für die anderen Sprachen)
datenschutz.html           Datenschutzerklärung (nur Deutsch)
admin.html                 Redaktionshilfe für Übersetzungen und Beiträge (lokal im Browser, wird nicht veröffentlicht)
scripts/
  generate.js              Build-Skript
  deploy.sh                Veröffentlichen: staging, development oder production
css/  styles.css fonts.css
js/   main.js              Menü, Sprachwahl, Wisch-Reihen, Profil-Fenster, Impressum, Filter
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
  "category": "strafrecht",           // eine id aus "categories"
  "author": "RA Daniil Shalumov",     // optional
  "source": "https://www.anwalt.de/…",// optional: Original auf anwalt.de, wird unter dem Beitrag verlinkt
  "placeholder": true,                // nur für Platzhalter: Markierung „Platzhalter", nicht in sitemap.xml
  "title":   { "de": "…", "ru": "…" },
  "excerpt": { "de": "…" },
  "body":    { "de": "Absatz\n\n## Zwischenüberschrift\n\n- Aufzählung" }
}
```

Fehlt eine Sprache, erscheint der deutsche Text. Im Text: Leerzeile = neuer Absatz,
`## ` = Zwischenüberschrift, `- ` = Aufzählung. **Stand jetzt sind alle acht Beiträge
Platzhalter** und werden durch die echten Artikel von anwalt.de ersetzt.

## Bewertungen

`content/reviews.json` enthält je Plattform Name, Gesamtnote, Anzahl, Profil-Link und bis
zu drei freigegebene Bewertungen. Beide Plattformen werden gleich dargestellt, Google links,
anwalt.de rechts; auf dem Telefon je eine Bewertung (auf hohen Bildschirmen zwei). Für anwalt.de lädt, solange keine
Bewertungen eingetragen sind, das offizielle anwalt.de-Widget (`platforms.anwalt.widget`).
Note und Anzahl von Hand aktualisieren und `npm run build` ausführen.

`api/reviews.js` (Google Places über eine Vercel-Funktion) wird von dieser Fassung nicht
aufgerufen: GitHub Pages kann keine Serverfunktionen ausführen. Siehe `INTEGRATIONS.md`.

## Texte direkt ändern

- **Kontakt** (Telefon, E-Mail, Adresse): Abschnitt `id="kontakt"` in `index.html`. Telefon, Mobil
  und E-Mail stehen als drei gleich große Zeilen mit kleinem Etikett (ab 720 px links daneben).
- **Impressum:** `id="impressum"` im Fußbereich, bleibt in allen Sprachen Deutsch.
- **Anwälte:** Karten im Abschnitt `id="anwaelte"`, ausführliche Texte in den
  `<dialog class="sheet">`-Elementen darunter.

## Andrii Krasovytskyi (Of Counsel für ukrainisches Recht)

Im Oktober 2026 vorübergehend entfernt, im Dezember 2026 wieder aufgenommen. Texte:
`foreign.andrii.*` und `ofcounsel.*` in `i18n/*.json` (Deutsch direkt in `index.html`),
freigegeben in `Website_Texte_Andrii_Krasovytskyi_Endfassung.docx`. Bindend: nie
„Rechtsanwalt", „RA", „Fachanwalt" oder „Partner" für ihn; „Of Counsel" nur mit
„für ukrainisches Recht"; der Registrierungshinweis bleibt direkt unter dem Namen sichtbar;
Verweis auf seine Pflichtangaben im Impressum (`#impressum-krasovytskyi`). Nicht
veröffentlichen: persönliche Steuernummer und Versicherungsscheinnummer.

## Gut zu wissen

- **Datenschutz:** keine externen Schriften. Das anwalt.de-Widget lädt erst im Abschnitt
  „Bewertungen" und ist in Abschnitt 7 von `datenschutz.html` beschrieben. Abschnitt 6
  erwähnt noch `localStorage`, das die Seite nicht mehr verwendet — bitte rechtlich prüfen
  und anpassen.
- **SEO:** eigene URL je Sprache und Beitrag, `hreflang`, `LegalService`- und
  `BlogPosting`-Daten, `sitemap.xml` ohne Platzhalter-Beiträge.
- **Alte Adressen** `/foreign-desk/…` leiten nur auf Vercel weiter (`vercel.json`);
  GitHub Pages kennt keine Weiterleitungen.
