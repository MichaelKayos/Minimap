# 33: Der Link zur Installationshilfe öffnet nichts

**What to build:** Im Dialog „Claude Code wurde nicht gefunden“ öffnet ein Klick auf den Link zur Installationshilfe nichts.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.1. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Im Dialog „Claude Code wurde nicht gefunden“ öffnet ein Klick auf den Link zur Installationshilfe nichts.

## Was passieren sollte

Der Link öffnet die Hilfeseite im Browser des Systems.

## Schritte zum Nachstellen

1. Minimap ohne installiertes Claude Code starten (oder mit einem `PATH` ohne `claude`).
2. Im Dialog zur Fehlersuche auf den Link zur Installationshilfe klicken.
3. Es passiert nichts.

## Entwurf

- `src/renderer/src/components/ClaudeTroubleshootDialog.vue:64` ist `<a :href="HELP_URL" target="_blank">` ohne Klick-Handler. `setWindowOpenHandler(denyWindowOpen)` (`src/main/windows.ts:137`) öffnet nie ein Fenster. `architecture/16` suchte nur nach `window.open`.
- Ein Knopf oder Link, der `api.app.openExternal({ url })` ruft, wie die vier anderen Stellen.
- Lint: `vue/no-restricted-static-attribute` für `target="_blank"` in `src/renderer`, mit Beispiel in `tests/lint/`. Attribute in Templates prüft heute keine Regel.
- Unit-Test und E2E (`minimap.e2e.mjs:272`) prüfen heute nur das `href`.

## Abnahmekriterien

- [x] Ein Komponententest stellt den Fehler nach (Klick ruft `openExternal` nicht) und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [x] Die Lint-Regel meldet `target="_blank"` in einer `.vue`-Datei (Test).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.1.
- 2026-12-08, umgesetzt (app-rahmen/33): Der Link ruft `api.app.openExternal({ url })` über `@click.prevent="openHelp"`; `target="_blank"` ist weg, `href` bleibt. Lint-Regel `vue/no-restricted-static-attribute` (key `target`, value `_blank`) für `src/renderer/**/*.vue` in `eslint.config.js`, Test in `tests/lint/oberflaeche-links.test.ts`. Der Komponententest (Klick ruft `openExternal`) war vor der Änderung rot und ist danach grün.
- `npm run check` am 2026-12-08 auf Linux grün (414 Testdateien, 4375 Tests, 15 übersprungen; Typprüfung und Lint ohne Befund). Fallow-Gesundheit meldet 69 Ziele über dem Schwellwert; das ist berichtend und lässt den Lauf nicht scheitern.
- Nicht geprüft: Das Kriterium „Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf“ braucht die gestartete App, ohne Claude Code im `PATH`. Nicht gelaufen, darum unticked. Bitte in der Prüfung von Hand nachstellen oder den E2E-Fall laufen lassen.
- Nicht angefasst: `tests/e2e/minimap.e2e.mjs:272` prüft weiter nur das `href`. Der Fall braucht einen Klick-Test, den ich nicht schreiben und nicht laufen lassen konnte (E2E nicht in `npm run check`). Auf Windows und macOS nicht geprüft.
- Abweichung vom Entwurf: Der Entwurf nannte einen Knopf oder Link mit `openExternal`. Gewählt ist der Link mit `href` und Klick-Handler, damit Hover-Adresse und Tastatur wie bisher bleiben.
- 2026-12-08, Review: Geprüft und in Ordnung: Komponententest (Klick ruft `openExternal` mit der Hilfe-URL), Lint-Regel mit Test in `tests/lint/oberflaeche-links.test.ts`, `npm run check` grün (414 Dateien, 4375 Tests; beim ersten Lauf wegen Speicher beendet, zweiter Lauf grün), keine neuen Unterdrückungen, keine Tests abgeschwächt. Offen bleibt das Kriterium „Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf“: Es braucht die gestartete App ohne `claude` im `PATH` (Klick auf den Link muss die Seite im System-Browser öffnen) oder einen E2E-Klick-Test. Deshalb nicht resolved.
