# 08: TypeScript Codequalitytools

**Früher:** `codebase-quality/01`

**What to build:** We want to add fallow-rs and oxlint to the project to improve the project

**Type:** research

**Status:** resolved

## Abnahmekriterien

## Comments

### Fortschritt

- Ziel geklärt: oxlint neben ESLint (nicht als Ersatz), fallow zusätzlich. Steht in `spec.md` unter „Ziel“.
- Nutzer geklärt: Entwickler (lokal + CI) und KI-Sessions vor Ticketabschluss. fallow zuerst nur berichtend, oxlint blockierend. Steht in `spec.md` unter „Nutzer“ und „Einführung“.
- Umfang fallow: alle Analysen (toter Code, Duplikate, Komplexität). Steht in `spec.md` unter „Umfang“.
- Überschneidung oxlint/ESLint: `eslint-plugin-oxlint` schaltet doppelte Regeln in ESLint ab.
- Grenzen: nur npm-devDependencies, exakt gepinnt, Windows + macOS. Steht in `spec.md` unter „Grenzen“.
- KI-Sessions: Regel in `CLAUDE.md` und `issue-tracker.md`, kein Hook.
- fallow blockierend: erst aufräumen, dann in einem Schritt umschalten (keine Baseline).

## Answer

Ziel, Nutzer, Umfang, Grenzen und Einführung stehen in `../spec.md`. Daraus folgen die Tickets:

- 02: oxlint neben ESLint einführen
- 03: fallow berichtend einführen
- 04: Regel: KI-Sessions führen `npm run check` vor dem Abhaken aus
- 05: fallow-Befunde sichten und in Aufräum-Tickets teilen (blockiert von 03)
- 06: fallow blockierend schalten (blockiert von 05 und den Aufräum-Tickets daraus)
