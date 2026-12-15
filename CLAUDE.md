# Hinweise für KI-Assistenten

- Lies vor jeder Aufgabe `konzept/01-technik.md` (Technik) und `konzept/02-spielfunktionen.md` (Spielinhalt, Meilensteine in Abschnitt 12).
- Stack: TypeScript (strict), React, Vite, React Three Fiber, Tailwind CSS, Zustand, Vitest, ESLint + Prettier.
- Spiellogik nur in `src/game/` als reines TypeScript mit Tests, keine Spielregeln in React-Komponenten.
- Alle Texte über i18n (`src/i18n/`), Spielsprache Deutsch.
- `docs/` ist der gebaute Stand für GitHub Pages: nie von Hand bearbeiten, nach `npm run build` mit committen.
- Konzeptdokumente gehören nach `konzept/`, nicht nach `docs/`.
- Vor jedem Commit: `npm run lint`, `npm run test`, `npm run build`.
