# Shalumov & Partner — Kanzlei-Website

Statische, mehrsprachige Website für die Rechtsanwaltskanzlei **Shalumov & Partner** (München).
Konzept: klares, editoriales Layout, harte (eckige) Ecken, ein heller Rot-Akzent, ruhige
Lade-/Scroll-Animationen. Läuft als reine Statik (aktuell auf **Vercel**), mit einem kleinen
Build-Schritt, der echte, crawlbare Seiten pro Sprache und pro Beitrag erzeugt (siehe unten).

> **Кратко для разработчика (RU):** статический сайт, хостится на Vercel. Немецкий текст — прямо
> в `index.html` (источник правды). Остальные языки — в `i18n/*.json`, посты — в `content/posts.json`.
> **После любого изменения** одного из этих файлов нужно прогнать `npm run build`
> (= `node scripts/generate.js`) — он печёт настоящие статические страницы `/en/`, `/ru/`, `/ua/`,
> `/bg/`, `/mk/` и по одной странице на каждый пост (`/aktuelles/<slug>/` и её языковые копии),
> чтобы Google индексировал каждый язык и каждую статью отдельно, а не только немецкую версию через
> JS. Vercel запускает этот шаг **автоматически** при каждом деплое (см. `vercel.json`) — локально
> нужно прогнать его руками и закоммитить результат, чтобы сайт работал одинаково и без Vercel
> (например, если когда-то переедете на GitHub Pages, где своего build-шага нет).
> Управлять переводами и постами проще всего через `admin.html`.

---

## Struktur

```
index.html                Quelle: deutsche Startseite (Deutsch inline, data-i18n-Schlüssel für andere Sprachen)
datenschutz.html           Datenschutzerklärung (Vorlage, bitte final prüfen) — nur Deutsch
admin.html                 Redaktion: Übersetzungen & Beiträge bearbeiten (rein im Browser)
scripts/
  generate.js               Build-Skript (keine Abhängigkeiten) — siehe "Build-Schritt" unten
package.json / vercel.json  Vercel führt beim Deploy automatisch `npm run build` aus

css/
  styles.css                Design-System
  fonts.css                 Selbst gehostete Schriften (Fraunces, Inter, JetBrains Mono)
js/
  i18n.js                   Sprachrouting (echte URLs pro Sprache), Wörterbuch laden, localStorage
  posts.js                  Beiträge aus JSON rendern + Beitrags-Modal + echte Beitrags-URLs
  main.js                   Animationen: Reveals, Sticky-Header, Zähler, Parallax, Menü
i18n/
  de.json                   Nur Referenz/Vorlage zum Übersetzen — wird zur Laufzeit NICHT geladen
  en/ru/ua/bg/mk.json        Übersetzungen
content/
  posts.json                Beiträge der Sektion „Aktuelles"
  foreign-desk.json         Ansprechpartner des Foreign Desk (Seite /foreign-desk/)
  reviews.json              Freigegebene Bewertungen + Gesamtnoten (Abschnitt „Bewertungen")
assets/                     Logo, Fotos, Schriftdateien (woff2)
robots.txt sitemap.xml .nojekyll

# Vom Build-Skript erzeugt (eingecheckt, damit der Stand immer im Repo sichtbar ist):
en/ ru/ ua/ bg/ mk/ index.html        Startseite je Sprache, mit gebackenem Text (kein JS nötig zum Lesen)
foreign-desk/index.html                Foreign Desk — internationale Mandate (Deutsch)
<lang>/foreign-desk/index.html        ...und je Sprache
aktuelles/index.html                   Übersichtsseite „Aktuelles" mit Kategorie-Filter (Deutsch)
<lang>/aktuelles/index.html            ...und je Sprache
aktuelles/<slug>/index.html            Eigenständige Beitragsseite je Beitrag (Deutsch)
<lang>/aktuelles/<slug>/index.html     ...und je Sprache
```

## Build-Schritt (WICHTIG)

`index.html` (Deutsch) ist die einzige **Quelle**, die man von Hand bearbeitet. Alles unter
`en/ ru/ ua/ bg/ mk/` und `aktuelles/` wird von `scripts/generate.js` daraus **automatisch erzeugt**
(einfaches Suchen/Ersetzen der `data-i18n-*`-Stellen, keine Abhängigkeiten, reines Node).

**Nach jeder Änderung** an `index.html`, `i18n/*.json` oder `content/posts.json`:

```bash
npm run build
```

Das schreibt/aktualisiert:
- `en/index.html`, `ru/index.html`, `ua/index.html`, `bg/index.html`, `mk/index.html` — die Startseite
  komplett in dieser Sprache vorgerendert (Google muss kein JavaScript ausführen, um den Text zu sehen).
- `aktuelles/index.html` + eine Kopie je Sprache — die Übersichtsseite „Aktuelles" mit allen
  Beiträgen und einem Kategorie-Filter (die Kategorien kommen aus `content/posts.json`).
- `aktuelles/<slug>/index.html` + eine Kopie je Sprache — eine echte, verlinkbare Seite pro Beitrag
  (vorher gab es nur ein JS-Modal ohne eigene URL).
- `sitemap.xml` — mit allen echten URLs und hreflang-Verweisen.
- Das versteckte `#i18n-base`-JSON in `index.html` selbst (deutscher Referenztext fürs
  JavaScript-Fallback — nicht von Hand anfassen).

Warum ein Build-Schritt bei einer „statischen" Seite: Vorher gab es nur **eine** HTML-Datei, und
die Sprache wurde nach dem Laden per JavaScript umgeschaltet (`?lang=en`) — Suchmaschinen haben
dadurch praktisch nur die deutsche Version gesehen. Jetzt hat jede Sprache und jeder Beitrag eine
**echte eigene URL**, die von Anfang an den richtigen Text enthält.

Vercel führt `npm run build` bei **jedem** Deploy automatisch aus (siehe `vercel.json`). Lokal bzw.
für andere Hosting-Optionen ohne Build-Schritt (z. B. GitHub Pages) müssen die erzeugten Dateien im
Repo liegen — deshalb sind sie eingecheckt und sollten nach `npm run build` mit committet werden.

## Lokal ansehen

```bash
npm run build     # erzeugt/aktualisiert en/ ru/ ua/ bg/ mk/ aktuelles/ sitemap.xml
npx serve .       # oder: python -m http.server 8080
```

Browser blockiert `fetch()` auf `file://`, daher ist ein kleiner lokaler Server nötig. Danach
`http://localhost:3000/` (bzw. 8080) öffnen — Sprachumschaltung navigiert jetzt auf echte URLs
(`/en/`, `/ru/` …), das funktioniert nur, wenn der Build-Schritt vorher gelaufen ist.

## Deployment (Vercel)

Das Projekt ist mit GitHub verbunden; jeder Push auf `main` löst automatisch ein Deployment aus
(Vercel führt `npm run build` aus, siehe `vercel.json`). Kein manueller Schritt nötig außer commit + push.

**Eigene Domain (`shalumov-partner.de`):** in den Vercel-Projekteinstellungen unter *Domains*
hinzufügen; Vercel zeigt dann die nötigen DNS-Einträge (meist ein `A`- oder `CNAME`-Eintrag) —
die müssen beim aktuellen Domain-Anbieter gesetzt werden. Achtung: Sobald DNS umgestellt ist, ersetzt
diese Seite die aktuell unter der Domain laufende alte Website — das sollte bewusst und abgestimmt
passieren, nicht nebenbei.

**Alternative ohne Vercel (z. B. GitHub Pages):** funktioniert, weil die erzeugten Dateien im Repo
eingecheckt sind — dann aber vor jedem Push manuell `npm run build` ausführen, da kein Server das
für einen übernimmt. `.nojekyll` ist enthalten, damit GitHub die Dateien unverändert ausliefert.

## Beiträge pflegen (Sektion „Aktuelles")

Am einfachsten über **`admin.html`** (Tab „Beiträge"):

1. `admin.html` öffnen → Tab **Beiträge**.
2. **+ Neuer Beitrag**, Datum und optional einen Bildpfad eintragen (Bild vorher nach `assets/` legen).
3. Eine **Kategorie** wählen (steuert den Filter auf `/aktuelles/`; leer lassen = ohne Kategorie).
4. Oben die **Bearbeitungssprache** wählen und Titel / Kurztext / Text je Sprache eingeben
   (fehlende Sprache → es wird automatisch Deutsch angezeigt).
5. **Als JSON exportieren** → heruntergeladene `posts.json` ersetzt `content/posts.json` im Repo.
6. **`npm run build` ausführen** und alles committen/pushen (siehe oben) — sonst gibt es für den
   neuen Beitrag keine eigene Seite und er taucht nicht in `sitemap.xml` auf.

Neue **Kategorien** legt man direkt in `content/posts.json` an (Block `categories`: `id` + `label`
je Sprache); `admin.html` weist Beiträgen dann diese Kategorien zu und exportiert sie mit.

Alternativ `content/posts.json` direkt bearbeiten (gleiche Struktur), dann ebenfalls Build ausführen.

## Übersetzungen pflegen

Über **`admin.html`** (Tab „Übersetzungen"):

1. Zielsprache wählen (en/ru/ua/bg/mk).
2. Rechte Spalte ausfüllen. Was leer bleibt, erscheint automatisch auf **Deutsch**.
3. **Als JSON exportieren** → Datei (`en.json` …) ersetzt die entsprechende Datei in `i18n/`.
4. **`npm run build` ausführen** und committen/pushen, damit die entsprechende `<lang>/index.html`
   (und alle Beitragsseiten dieser Sprache) den neuen Text bekommen.

Deutsch steht fest im HTML und wird nicht über JSON gepflegt.

## Texte direkt ändern (Kontakt, Telefon, Adresse)

Diese stehen als deutscher Quelltext direkt in `index.html`. Zentrale Stellen:

- **Notruf-Telefon** (Topbar): Suchbegriff `hotline` in `index.html`.
- **Kontaktblock** (Telefon, E-Mail, Adresse): Sektion `id="kontakt"`.
- **Impressum**: im `<footer>`, Block `id="impressum"` — bleibt rechtsverbindlich auf **Deutsch**
  in allen Sprachversionen.

Nach jeder Änderung: `npm run build` + committen/pushen, damit alle Sprachvarianten den neuen
Text bekommen.

## Gut zu wissen

- **DSGVO:** Schriften sind selbst gehostet — keine Google-Fonts-Anfrage. Hosting-/Datenschutzhinweise
  in `datenschutz.html` bitte final prüfen.
- **Barrierefreiheit:** Fokus-Handling im Beitrags-Modal, Skip-Link, ARIA-Labels.
- **SEO:** echte URL pro Sprache und pro Beitrag (siehe „Build-Schritt"), Meta-Tags, Open Graph,
  `LegalService`- bzw. `BlogPosting`-Structured-Data (JSON-LD), korrektes `hreflang`, `sitemap.xml`.
- **Impressum & Datenschutz** bleiben in allen Sprachen auf Deutsch (rechtlich bindend).


## Foreign Desk pflegen

Die Seite `/foreign-desk/` wird aus `content/foreign-desk.json` erzeugt (Block `desks`).
Je Eintrag: `name`, `role` (je Sprache), `languages`, `image`, optional `linkedin`,
`instagram` und `profile`. Danach `npm run build` ausführen.

## Social-Icons (LinkedIn / Instagram)

Pro Anwalt steht ein gleich großes Icon-Paar zur Verfügung. LinkedIn ist überall
hinterlegt, **Instagram noch nicht** — die Profil-URLs liegen nicht vor.

- **Startseite** (`index.html`, drei Anwaltskarten): Der Instagram-Button ist bereits
  vorhanden, trägt aber `hidden` und ein leeres `href`. Echte Profil-URL eintragen und
  `hidden` entfernen — fertig.
- **Foreign Desk** (`content/foreign-desk.json`): Feld `instagram` füllen und
  `npm run build` ausführen. Ein leeres Feld rendert gar keinen Button.

Ohne echte URL bleibt der Button aus — bitte keine Profile raten.

> **Offen:** Der angekündigte **ukrainische Of Counsel** ist bewusst noch **nicht**
> hinterlegt — Name, Foto, Sprachen und Kurzprofil liegen noch nicht vor. Eine
> ausfüllbare Vorlage steht im selben File unter `_vorlage`. Bitte keine Angaben
> erfinden: Der Bereich ist öffentlich und berufsrechtlich relevant.

## Bewertungen pflegen

Der Abschnitt „Bewertungen" liest `content/reviews.json`:

- `platforms.google` / `platforms.anwalt`: `score` (Gesamtnote) und `count` (Anzahl).
  Solange beides `null` ist, wird bei den Plattformkarten keine Zahl angezeigt.
- `reviews`: nur **echte**, von den Profilen übernommene 5-Sterne-Bewertungen
  (maximal drei werden angezeigt). `lang` ist die Originalsprache; weitere Sprachen
  im Feld `text` gelten als Übersetzung und werden auf der Website automatisch als
  **„Übersetzung"** gekennzeichnet — Übersetzungen erscheinen nie als Original.

Google und anwalt.de bieten keine frei einbindbare Schnittstelle für Bewertungstexte;
die Auswahl wird deshalb bewusst von Hand gepflegt und verlinkt zusätzlich auf die
Originalprofile.
