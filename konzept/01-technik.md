# Teil 1 – Technisches Konzept

> Ergebnis der Umfrage zu den technischen Aspekten (Stand: 15.12.2026).
> Dieses Dokument ist die verbindliche Grundlage, wenn das Spiel mit KI gebaut wird.
> Die Spielfunktionen stehen in [`02-spielfunktionen.md`](02-spielfunktionen.md).

## 1. Überblick

Ein Browser-Wirtschaftsspiel über ein **Telekommunikationsunternehmen**, spielbar über **GitHub Pages**.
Zentrales Element ist ein **stilisierter 3D-Planet** (Erde) als Spielkarte. Darüber liegt eine
**UI im Mix-Stil aus Tablet und Papier**.

| Bereich      | Entscheidung                                                          |
| ------------ | --------------------------------------------------------------------- |
| Sprache      | **TypeScript** (strict)                                               |
| UI-Framework | **React**                                                             |
| Build-Tool   | **Vite**                                                              |
| 3D           | **React Three Fiber** (Three.js) + `@react-three/drei`                |
| Styling      | **Tailwind CSS**                                                      |
| State        | **Zustand** + Spiellogik als reines TypeScript                        |
| Geodaten     | **Natural Earth** (gemeinfrei), mitgeliefert als TopoJSON/GeoJSON     |
| Speichern    | Lokal im Browser, mehrere Speicherplätze, Export/Import als Datei     |
| Zielgeräte   | **Desktop zuerst** (Maus + Tastatur)                                  |
| Spielsprache | **Deutsch**, über i18n übersetzbar                                    |
| Codequalität | **ESLint + Prettier**, **Vitest** für Unit-Tests                      |
| Assets       | **Icon-Bibliothek** (Lucide) + **per Code erzeugte** Grafiken/Modelle |
| Sound        | vorerst **keiner**                                                    |
| Deployment   | GitHub Pages: **Deploy from a branch → `main` / Ordner `/docs`**      |

## 2. Darstellung

### 2.1 Der Planet (3D-Karte)

- Umsetzung mit **React Three Fiber**: Kugel mit Kamera-Steuerung (Drehen, Zoomen) über `OrbitControls` aus drei.
- **Stilisierter Look**: klare Flächenfarben, keine fotorealistischen Satellitentexturen.
- Eingezeichnet werden:
  - **Kontinente** und **Ländergrenzen**
  - **Bundesländer / Provinzen** (Admin-1-Ebene)
  - **Städte** (mit Einwohnerzahl als Grundlage für Kundenpotenzial)
- **Detailstufen je nach Zoom (LOD)**: Weit weg sind nur Kontinente und Länder zu sehen. Beim Heranzoomen
  kommen Bundesländer, kleinere Städte und Beschriftungen dazu.
- Länder, Regionen und Städte sind **anklickbar** (Raycasting). Ein Klick öffnet die passende Info in der UI.
- Spielobjekte wie Funkmasten, Glasfaserleitungen, Rechenzentren oder Satelliten werden als **einfache, per Code
  erzeugte 3D-Modelle** (Three.js-Geometrien) bzw. Linien/Bögen auf der Kugel dargestellt.

### 2.2 UI-Stil: Mischung aus Tablet und Papier

- **Tablet / Firmen-Gerät** für das Tagesgeschäft, z. B. Netzausbau, Finanzen, Nachrichten/Mails, Statistiken.
  Aufgebaut wie Apps auf einem Tablet.
- **Papier** für „offizielle“ Dinge, z. B. Verträge, Lizenzen, Quartals- und Jahresberichte, Ereignisse.
  Dargestellt als Akten, Notizzettel oder Klemmbretter mit Stempeln.
- Alles wird mit **Tailwind CSS** umgesetzt, Papier- und Tablet-Optik per CSS/SVG (Texturen, Schatten,
  Rahmen, ggf. Handschrift-Font). Es gibt **keine** Bilddateien mit unklarer Lizenz.
- Die UI liegt als HTML-Overlay **über** dem 3D-Canvas, nicht im Canvas selbst.

## 3. Architektur

### 3.1 Trennung von Logik und Darstellung

```
┌──────────────────────────┐
│  React UI (Tablet/Papier)│  ← liest State, löst Aktionen aus
├──────────────────────────┤
│  R3F-Szene (Planet)      │  ← liest State, löst Aktionen aus
├──────────────────────────┤
│  Zustand-Store           │  ← hält den Spielzustand, ruft die Logik auf
├──────────────────────────┤
│  Spiellogik (reines TS)  │  ← ohne React und ohne DOM, voll testbar
└──────────────────────────┘
```

- **Spiellogik** (`src/game/`) besteht aus **reinen Funktionen**, z. B. `tick(state, dt) → state`.
  Sie hat keinen Zugriff auf React, DOM, `Math.random()` direkt oder `Date.now()`.
- **Zufall** läuft über einen **seedbaren Zufallsgenerator**, damit Spielverläufe reproduzierbar und testbar sind.
- **Spieldaten / Balancing** (Preise, Kosten, Technologien, Ereignisse) liegen in eigenen Datendateien
  (`src/game/data/`) und **nicht** verstreut im Code.
- Der **Zustand-Store** (`src/store/`) verbindet Logik und UI. Komponenten lesen über Selektoren,
  damit nicht unnötig neu gerendert wird.

### 3.2 Vorgeschlagene Ordnerstruktur

```
bussinessgame/
├── konzept/            # Konzeptdokumente (diese Datei, Spielfunktionen …)
├── docs/               # ⚠ GEBAUTES SPIEL für GitHub Pages – nicht von Hand bearbeiten
├── public/             # statische Dateien (Geodaten, Fonts, .nojekyll)
│   └── geo/            # aufbereitete Natural-Earth-Daten (TopoJSON)
├── scripts/            # Hilfsskripte, z. B. Geodaten herunterladen und vereinfachen
├── src/
│   ├── game/           # reine Spiellogik (TS, ohne React)
│   │   ├── data/       # Balancing- und Inhaltsdaten
│   │   └── __tests__/  # Vitest-Tests
│   ├── store/          # Zustand-Stores
│   ├── globe/          # R3F-Komponenten für den Planeten
│   ├── ui/
│   │   ├── tablet/     # Tablet-Oberfläche und „Apps“
│   │   ├── paper/      # Papier-Elemente (Verträge, Berichte)
│   │   └── common/     # gemeinsame Komponenten
│   ├── i18n/           # Übersetzungen (de.json, später en.json …)
│   ├── save/           # Speichern, Laden, Export/Import
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── vite.config.ts
├── tailwind / eslint / prettier / tsconfig-Konfiguration
└── package.json
```

## 4. Geodaten (Natural Earth)

- Quelle: [Natural Earth](https://www.naturalearthdata.com/), **gemeinfrei (Public Domain)**.
- Benötigte Datensätze:
  - `admin_0_countries`: Länder (und daraus abgeleitet die Kontinente)
  - `admin_1_states_provinces`: Bundesländer und Provinzen
  - `populated_places`: große Städte (nur als grobe Weltübersicht)
- **Ergänzung GeoNames für Städte:** Das Spiel nutzt **alle Städte ab ca. 10.000 Einwohnern**
  (siehe Spielfunktionen). Natural Earth enthält davon nur einen Teil. Deshalb kommen die Städte aus
  [GeoNames](https://www.geonames.org/) (`cities15000` bzw. `cities5000`, gefiltert auf ≥ 10.000 EW).
  Lizenz: **CC BY 4.0**, die Quelle muss im Spiel genannt werden (z. B. unter „Credits“).
  Die Städte werden **pro Region** in eigene Dateien aufgeteilt und erst bei Freischaltung geladen.
- Das Skript `scripts/build-geo.mjs` (`npm run geo`) lädt die Daten herunter, **vereinfacht** sie mit `mapshaper`
  und speichert sie in `public/geo/`:
  - `world.json`: Länder (TopoJSON, Natural Earth 1:50m), ca. 250 KB
  - `de-states.json`: Bundesländer (TopoJSON, Natural Earth 1:10m), ca. 20 KB
  - `cities-de.json`: Städte in Deutschland ab 10.000 EW (GeoNames), ca. 140 KB
  - Natural Earth wird über das offizielle GitHub-Repo `nvkelso/natural-earth-vector` geladen, GeoNames über
    das npm-Paket `all-the-cities`. Die Rohdaten liegen zwischengespeichert in `scripts/.cache/` (nicht im Repo).
- **Dateigröße im Blick behalten.** Admin-1-Daten in voller Auflösung sind sehr groß. Ziel: Geodaten
  insgesamt möglichst **unter ca. 5 MB**. Länder können grob bleiben, Bundesländer werden stark vereinfacht und
  **erst beim Heranzoomen nachgeladen** (Lazy Loading).
- Umrechnung Längen-/Breitengrad → 3D-Kugelkoordinaten erfolgt zentral in `src/globe/coords.ts`.

### 4.1 Umsetzung des Globus (Stand Meilenstein 2)

- **Welt-Textur** (4096×2048) wird zur Laufzeit per Canvas und `d3-geo` aus den Länderdaten gezeichnet,
  Länder sind nach Kontinent eingefärbt.
- **Detail-Textur für Deutschland** (2048 px breit) liegt als Kugel-Ausschnitt knapp über dem Planeten.
  So sind die Bundesländer auch nah herangezoomt scharf. Weitere Regionen bekommen später eigene Ausschnitte.
- **Grenzen** (Küsten, Länder, Bundesländer) sind echte 3D-Linien und deshalb in jeder Zoomstufe scharf.
- **Städte** sind Instanzen einer Kugel (ein Draw-Call). Ihre Größe passt sich der Zoomstufe an, und sie sind anklickbar.
- **Beschriftungen** sind DOM-Elemente über dem Canvas (`GlobeLabels`). Sie werden in jedem Frame projiziert und
  ausgeblendet, wenn sie hinter dem Horizont liegen, sich überlappen oder nicht zur Zoomstufe passen.
- **Detailstufen** stehen in `src/globe/globeView.ts` (`LOD`).
- Der Globus wird als eigener Chunk nachgeladen (`React.lazy`), weil Three.js groß ist.

### 4.2 Netz-Simulation (Stand Meilenstein 4)

- Logik in `src/game/network/` (rein, getestet), Werte in `src/game/data/network.ts`.
- **Statische Weltdaten** (Städte) kommen als `GameWorld`-Parameter in die Logik und werden **nicht** gespeichert.
- **Einwohner einer Stadt** sind gleichmäßig auf eine Kreisfläche verteilt (Radius ≈ 0,011 · √Einwohner km).
  Die Abdeckung wird mit 61 festen Stichprobenpunkten je Stadt berechnet. Überlappende Funkkreise werden dabei nicht doppelt gezählt.
- **Online** ist ein Mast nur mit vollständiger Kette Mast → Kabel → Umleitknoten → Kabel → Rechenzentrum.
  `linkStatus()` nennt das erste fehlende Glied, damit das Info-Panel den Grund anzeigen kann.
- **Kunden je Stadt** wachsen täglich in Richtung Ziel = erreichbare Einwohner × Nachfrage. Begrenzt wird das Ziel
  durch die Mast-Kapazität, die anteilig auf die abgedeckten Städte verteilt wird, und die Kapazität der Rechenzentren.
- **Abgeleitete Werte** (`network.derived`) werden nur nach Netzänderungen neu berechnet (`recomputeNetwork`).
- Ländliche Bevölkerung zwischen den Städten ist noch nicht modelliert (folgt später, z. B. für Satelliten).

### 4.3 Mobilfunktarife und Nachfrage (Stand Meilenstein 5)

- Logik in `src/game/mobile/` (rein, getestet): `pricing.ts` (Marktwert, Attraktivität, Nachfrage), `demand.ts`
  (Kundenentwicklung), `satisfaction.ts` (Zufriedenheit). Werte in `src/game/data/tariffs.ts`. Spielstand: `GameState.mobile`
  (Tarife sowie Kunden je Stadt und Tarif).
- **Marktwert** eines Tarifs: Grundwert plus logarithmischer Wert für Minuten, SMS und Daten. Daten zählen nur so viel,
  wie die nutzbare Netzgeneration hergibt: das Minimum aus Tarif-Grenze und Netz der Stadt (2G nur 10 %).
- **Attraktivität** = exp(−3 · (Preis/Marktwert − 1)) × Prepaid-Bonus × Laufzeit-Abschlag. Die Konkurrenz hat
  Attraktivität 1.
- **Nachfrage** (Logit): eigene Attraktivität = bester Tarif + 25 % der übrigen. Der Marktanteil ist
  0,6 · eigen / (eigen + 1). Die Kunden verteilen sich im Verhältnis der Attraktivität auf die Tarife.
- **Kunden je Stadt und Tarif** bewegen sich täglich zum Ziel (Details in 4.4). Eingestellte Tarife werben keine
  Neukunden mehr; ihre Kunden wechseln zu eigenen Tarifen mit Bedarf.
- **Einnahmen** = Kundentage × Preis / Tage im Monat; Prepaid bringt 75 % des Preises.

### 4.4 Kunden und Zufriedenheit (Stand Meilenstein 6)

- **Marktpreis:** `GameState.market.priceIndex` je Land (Deutschland = 1) skaliert den Marktwert aller Tarife.
  Ereignisse können ihn später ändern. Werte: `src/game/data/market.ts`.
- **Ziel je Stadt** = Einwohner × Abdeckung × Nachfrage × Image-Faktor, begrenzt auf 105 % der Kapazität von Masten
  (Stadtanteil) und Rechenzentren. Kunden nähern sich dem Ziel mit 4 % der Lücke pro Tag.
- **Zufriedenheit je Stadt und Tarif** (0–1) = 45 % Preisnote + 40 % Netznote + 15 % Image:
  - Preisnote aus Preis / Marktpreis (1 bis 70 %, darunter linear).
  - Netznote = Technik × Auslastung. Technik: Datenhunger des Tarifs gegen die Netzgeneration. Auslastung: ab 95 %
    sinkt die Note, bei 125 % ist sie 0.
  - Die Stadtnote ist nach Kunden gewichtet und wird täglich in `mobile.cities` gespeichert (mit Auslastung).
- **Kündigungen** pro Tag = Kunden × (0,03 % + 1,2 % × (1 − Zufriedenheit)²) × Laufzeit-Faktor, dazu Abwanderung,
  wenn ein Tarif mehr Kunden hat als sein Ziel. Wer einen eigenen Tarif verlässt, wechselt zuerst in eigene Tarife
  mit Bedarf. Diese Wechsel zählen nicht als Kündigung.
- **Monatsstatistik** (`mobile.month`): Neukunden, Kündigungen je Grund (nach Fehlbetrag der Teilnoten verteilt),
  Wechsel. Sie geht in den Monatsbericht (`report.customers`) und wird danach zurückgesetzt.
- **Image** (`GameState.image`, Start 0,5) nähert sich monatlich um 20 % der Zufriedenheit an. Es beeinflusst Neukunden
  (Faktor 0,75–1,25) und die Zufriedenheit. Marketing (Meilenstein 12) hebt es an.
- **Warnungen zum Monatsende:** überlastete Städte (Auslastung > 100 %) und Zufriedenheit unter 50 %.
- **Kunden werden als Kommazahl geführt** (gleichmäßige Raten); die Anzeige rundet. Unter 0,5 Kunden fällt ein
  schrumpfender Tarif in einer Stadt weg.

## 5. Speichern & Laden

- **Automatisches Speichern** im Browser. Spielstände kommen in **IndexedDB** (z. B. über `idb-keyval`),
  Einstellungen in `localStorage`.
- **Mehrere Speicherplätze** mit Name, Datum, Spielzeit und Firmenname.
- **Export/Import** eines Spielstands als `.json`-Datei, z. B. für den Wechsel auf ein anderes Gerät.
- Jeder Spielstand hat eine **Versionsnummer** (`saveVersion`). Bei Änderungen am Datenformat gibt es
  **Migrationsfunktionen**, damit alte Spielstände nicht kaputtgehen.
- Es gibt keinen Server, keine Accounts und keine Online-Speicherung.

## 6. Plattform & Sprache

- **Desktop zuerst**: Bedienung mit Maus und Tastatur. Die Mindestauflösung wird noch festgelegt, Vorschlag ab ca. 1280×720.
  Auf Tablets soll das Spiel grob funktionieren, Handys werden nicht unterstützt.
- **Deutsch** als Spielsprache, alle Texte über **i18n** (z. B. `react-i18next`) mit Schlüsseln statt fester
  Texte im Code. So lässt sich später leicht Englisch ergänzen.
- Zahlen, Währungen und Datumsangaben werden über `Intl.NumberFormat` / `Intl.DateTimeFormat` formatiert.

## 7. Codequalität

- **TypeScript im Strict-Modus**, `any` wird vermieden.
- **ESLint** (inkl. React- und Hooks-Regeln) + **Prettier** für einheitliches Format.
- **Vitest** für Unit-Tests der Spiellogik (`src/game/`). Jede neue Spielmechanik bekommt Tests.
- npm-Skripte:
  - `npm run dev`: Entwicklungsserver
  - `npm run build`: Typprüfung + Build nach `docs/`
  - `npm run lint`, `npm run format`, `npm run test`

## 8. Assets

- **Icons:** [Lucide](https://lucide.dev/) (`lucide-react`, ISC-Lizenz).
- **Grafiken:** Papier-Texturen, Tablet-Rahmen, Stempel usw. werden per **CSS/SVG** gebaut.
- **3D-Modelle:** Funkmasten, Satelliten, Rechenzentren usw. werden per **Three.js-Geometrie** im Code gebaut.
- **Schriften:** nur frei lizenzierte Fonts (z. B. von Google Fonts), lokal in `public/` abgelegt.
- **Sound:** vorerst keiner. Die Architektur soll es aber erlauben, ihn später zu ergänzen.

## 9. Deployment (GitHub Pages)

- In den GitHub-Einstellungen: **Settings → Pages → Build and deployment → „Deploy from a branch“ →
  Branch `main`, Ordner `/docs`**.
- `npm run build` baut das Spiel nach **`docs/`**. Dieser Ordner **wird mit committet**.
- In `vite.config.ts`:
  - `base: './'` (relative Pfade), damit der Build unter `/bussinessgame/` **und** `/bussinessgame/docs/` läuft
  - Falls Pages versehentlich auf `/ (root)` steht, leitet ein kleines Skript in der Quell-`index.html` zu `docs/` weiter
  - `build.outDir: 'docs'`
- In `public/` liegt eine leere **`.nojekyll`**-Datei, damit GitHub Pages Dateien mit `_` nicht ignoriert.
- **Arbeitsablauf:** Code ändern → `npm run build` → Quellcode **und** `docs/` committen → pushen.
  Danach ist die neue Version nach kurzer Zeit online.
- ⚠ `docs/` wird bei jedem Build komplett überschrieben. **Konzeptdokumente liegen deshalb in
  `konzept/` und nicht in `docs/`.**

## 10. Hinweise für die Arbeit mit KI

- Vor jeder größeren Aufgabe dieses Dokument und `konzept/02-spielfunktionen.md` lesen.
- In **kleinen, testbaren Schritten** bauen, z. B. erst den Globus, dann Klicks, dann die erste Spielmechanik.
- Vor jedem Commit `npm run lint`, `npm run test` und `npm run build` ausführen.
- Spiellogik **immer** in `src/game/` mit Tests. React-Komponenten enthalten **keine** Spielregeln.
- Neue Texte **immer** in die i18n-Dateien, nie fest in Komponenten.
- Keine externen APIs, keine API-Keys und keine Tracking-Dienste, denn das Spiel läuft rein statisch.

## 11. Offene technische Punkte

- Diagramm-Bibliothek für Statistiken im Tablet (Vorschlag: **Recharts**)
- Mindestauflösung und Performance-Ziel (Vorschlag: 60 FPS auf durchschnittlichem Laptop)
- Genaue Detailstufen (ab welchem Zoom Bundesländer und welche Städte erscheinen)
- Lizenz für das Spiel selbst (z. B. MIT)
