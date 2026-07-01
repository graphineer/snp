# Shalumov & Partner — Kanzlei-Website

Statische, mehrsprachige Website für die Rechtsanwaltskanzlei **Shalumov & Partner** (München).
Konzept **„Die Akte"**: Knochen-/Tinten-Palette, harte (eckige) Ecken, ein heller Rot-Akzent,
ausgeprägte, ruhige Animationen. Läuft als reine Statik auf **GitHub Pages** — ohne Backend,
ohne Build-Schritt. Dynamische Teile (Beiträge, Sprachwechsel) laufen clientseitig über JSON.

> **Кратко для разработчика (RU):** статический сайт под GitHub Pages. Немецкий текст — прямо в `index.html`
> (работает без JS, индексируется). Остальные языки — в `i18n/*.json`, посты — в `content/posts.json`.
> Управлять переводами и постами проще всего через `admin.html` (экспорт JSON → заменить файл в репозитории).
> Шрифты — локальные (DSGVO). Для локального просмотра нужен мини-сервер (см. ниже), т.к. браузер
> блокирует `fetch` локальных JSON по `file://`.

---

## Struktur

```
index.html            Hauptseite (DE im HTML, data-i18n-Schlüssel für andere Sprachen)
datenschutz.html      Datenschutzerklärung (Vorlage, bitte prüfen)
admin.html            Redaktion: Übersetzungen & Beiträge bearbeiten (rein im Browser)
css/
  styles.css          Design-System
  fonts.css           Selbst gehostete Schriften (Fraunces, Inter, JetBrains Mono)
js/
  i18n.js             Sprachwechsel (Wörterbuch laden, Texte tauschen, localStorage)
  posts.js            Beiträge aus JSON rendern + Beitrags-Modal
  main.js             Animationen: Curtain, Scroll-Reveals, Sticky-Header, Zähler, Parallax, Menü
i18n/
  de.json             Quellsprache (Referenz/Vorlage — wird zur Laufzeit NICHT geladen)
  en/ru/ua/bg/mk.json  Übersetzungen
content/
  posts.json          Beiträge der Sektion „Aktuelles"
assets/               Logo, Fotos, Schriftdateien (woff2)
robots.txt sitemap.xml .nojekyll
```

## Lokal ansehen

Da der Browser lokale JSON-Dateien (`i18n/`, `content/`) über `file://` blockiert, bitte einen
kleinen lokalen Server starten:

```bash
# eine der beiden Varianten im Projektordner:
npx serve .
# oder
python -m http.server 8080
```

Dann `http://localhost:8080/` öffnen. Deutsch funktioniert auch ohne Server; Sprachwechsel und
Beiträge brauchen den Server (oder einfach online auf GitHub Pages testen).

## Veröffentlichen auf GitHub Pages

1. Repository anlegen und den **gesamten Ordnerinhalt** in den Branch `main` pushen.
2. In GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   Branch `main`, Ordner `/ (root)`, speichern.
3. Nach ein paar Minuten ist die Seite unter `https://<user>.github.io/<repo>/` erreichbar.
4. **Eigene Domain** (z. B. `shalumov-partner.de`): in Settings → Pages „Custom domain" eintragen
   (legt eine Datei `CNAME` an) und beim Domain-Anbieter einen `CNAME`/`A`-Eintrag auf GitHub Pages setzen.

> Die Datei `.nojekyll` ist enthalten, damit GitHub die Dateien unverändert ausliefert.

## Beiträge pflegen (Sektion „Aktuelles")

Am einfachsten über **`admin.html`** (Tab „Beiträge"):

1. `admin.html` öffnen → Tab **Beiträge**.
2. **+ Neuer Beitrag**, Datum und optional einen Bildpfad eintragen (Bild vorher nach `assets/` legen).
3. Oben die **Bearbeitungssprache** wählen und Titel / Kurztext / Text je Sprache eingeben
   (fehlende Sprache → es wird automatisch Deutsch angezeigt).
4. **Als JSON exportieren** → heruntergeladene `posts.json` ersetzt `content/posts.json` im Repo.

Alternativ `content/posts.json` direkt bearbeiten (gleiche Struktur).

## Übersetzungen pflegen

Über **`admin.html`** (Tab „Übersetzungen"):

1. Zielsprache wählen (en/ru/ua/bg/mk).
2. Rechte Spalte ausfüllen. Was leer bleibt, erscheint automatisch auf **Deutsch**.
3. **Als JSON exportieren** → Datei (`en.json` …) ersetzt die entsprechende Datei in `i18n/`.

Deutsch steht fest im HTML und wird nicht über JSON gepflegt.

## Texte direkt ändern (Kontakt, Telefon, Adresse)

Diese stehen als deutscher Quelltext direkt in `index.html` (und werden für andere Sprachen über
`i18n/*.json` übersetzt). Zentrale Stellen:

- **Notruf-Telefon** (Topbar): Suchbegriff `hotline` in `index.html`.
- **Kontaktblock** (Telefon, E-Mail, Adresse): Sektion `id="kontakt"`.
- **Impressum**: im `<footer>`, Block `id="impressum"` — bleibt rechtsverbindlich auf **Deutsch**.

## Gut zu wissen

- **DSGVO:** Schriften sind selbst gehostet — keine Google-Fonts-Anfrage. Hosting-/Datenschutzhinweise
  in `datenschutz.html` bitte final prüfen.
- **Barrierefreiheit:** `prefers-reduced-motion` wird respektiert (Animationen werden reduziert).
- **SEO:** Meta-Tags, Open Graph, `LegalService`-Structured-Data (JSON-LD), `hreflang`, `sitemap.xml`.
- **Impressum & Datenschutz** bleiben in allen Sprachen auf Deutsch (rechtlich bindend).
