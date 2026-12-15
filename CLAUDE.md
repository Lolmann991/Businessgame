# Hinweise für KI-Assistenten

- Lies vor jeder Aufgabe `konzept/01-technik.md` (Technik) und `konzept/02-spielfunktionen.md` (Spielinhalt, Meilensteine in Abschnitt 12).
- Stack: TypeScript (strict), React, Vite, React Three Fiber, Tailwind CSS, Zustand, Vitest, ESLint + Prettier.
- Spiellogik nur in `src/game/` als reines TypeScript mit Tests, keine Spielregeln in React-Komponenten.
- Alle Texte über i18n (`src/i18n/`), Spielsprache Deutsch.
- `docs/` ist der gebaute Stand für GitHub Pages: nie von Hand bearbeiten, nach `npm run build` mit committen.
- Konzeptdokumente gehören nach `konzept/`, nicht nach `docs/`.
- Vor jedem Commit: `npm run lint`, `npm run test`, `npm run build`.
- Geld nur über `book()` / `spend()` aus `src/game/finance.ts` verändern, damit jede Buchung im Monatsbericht landet.
- Neue regelmäßige Monatsposten (Wartung, Tarife, Zinsen …) in `monthlyItems()` in `src/game/tick.ts` ergänzen.
- Spielnachrichten über `addMessage()` mit i18n-Schlüssel unter `messages.` anlegen.
- Im Dev-Server (`npm run dev`) sind die Stores als `window.__stores` erreichbar (für Browser-Tests).
- Netzlogik in `src/game/network/`; statische Städte kommen als `GameWorld`-Parameter (nicht im Spielstand).
- Nach jeder Netzänderung `recomputeNetwork()` aufrufen (Abdeckung, Online-Status, Kapazitäten).
- Vite `base` ist `./` (relativ) – keine absoluten Pfade wie `/bussinessgame/...` im Code verwenden, sondern `import.meta.env.BASE_URL`.
- Tarif- und Kundenlogik in `src/game/mobile/` (Marktwert, Nachfrage, Kunden je Stadt und Tarif); Tarifwerte in `src/game/data/tariffs.ts`.
- Zufriedenheit/Kündigungen für beide Sparten in `src/game/customers/` (`satisfaction.ts`, `flow.ts`), Werte in `src/game/data/customers.ts`; Marktpreise je Land über `GameState.market` (`priceIndexFor`), nicht fest im Code.
- Heiminternet in `src/game/home/` (Tarife, Preise, Nachfrage) und `src/game/network/homeBuild.ts` (Ortsnetz-Ausbau), Werte in `src/game/data/home.ts`.
- Die Rechenzentrum-Kapazität teilen sich Mobilfunk und Heiminternet: `dataCenterShare()` wird einmal täglich in `updateCustomers()` (`src/game/tick.ts`) aus beiden Sparten berechnet.
