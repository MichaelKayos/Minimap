# 33: Der Link zur Installationshilfe öffnet nichts

**What to build:** Im Dialog „Claude Code wurde nicht gefunden“ öffnet ein Klick auf den Link zur Installationshilfe nichts.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 0.

## Was passiert

Im Dialog „Claude Code wurde nicht gefunden“ öffnet ein Klick auf den Link zur Installationshilfe nichts.

## Was passieren sollte

Der Link öffnet die Hilfeseite im Browser des Systems.

## Schritte zum Nachstellen

1. Minimap ohne installiertes Claude Code starten (oder mit einem `PATH` ohne `claude`).
2. Im Dialog zur Fehlersuche auf den Link zur Installationshilfe klicken.
3. Es passiert nichts.

## Entwurf

- `src/renderer/src/components/ClaudeTroubleshootDialog.vue:64` ist `<a :href="HELP_URL" target="_blank">` ohne Klick-Handler. `setWindowOpenHandler(denyWindowOpen)` (`src/main/windows.ts:137`) öffnet nie ein Fenster. `technik/48` suchte nur nach `window.open`.
- Ein Knopf oder Link, der `api.app.openExternal({ url })` ruft, wie die vier anderen Stellen.
- Lint: `vue/no-restricted-static-attribute` für `target="_blank"` in `src/renderer`, mit Beispiel in `tests/lint/`. Attribute in Templates prüft heute keine Regel.
- Unit-Test und E2E (`minimap.e2e.mjs:272`) prüfen heute nur das `href`.

## Abnahmekriterien

- [ ] Ein Komponententest stellt den Fehler nach (Klick ruft `openExternal` nicht) und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [ ] Die Lint-Regel meldet `target="_blank"` in einer `.vue`-Datei (Test).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.1.
