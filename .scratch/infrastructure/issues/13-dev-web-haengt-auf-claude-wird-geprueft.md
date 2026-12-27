---
stage: verify
---

# 13: `dev:web` bleibt bei „Claude Code wird geprüft“ stehen

**Früher:** `technik/100`

**What to build:** Die Beispieldaten für `npm run dev:web` beantworten den Kanal `app.check-claude`, den es im Vertrag seit `468a75e` nicht mehr gibt. `app.claudeStatus()` ergibt dort `undefined`, und jeder Start einer Session bleibt gesperrt.

**Type:** bug

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Was passiert

Die Beispieldaten für `npm run dev:web` beantworten den Kanal `app.check-claude`, den es im Vertrag seit `468a75e` nicht mehr gibt. `app.claudeStatus()` ergibt dort `undefined`, und jeder Start einer Session bleibt gesperrt.

## Was passieren sollte

`dev:web` zeigt Claude Code als bereit, und der Rauchtest prüft das.

## Schritte zum Nachstellen

1. `npm run dev:web` starten.
2. „Neue Session“ bleibt gesperrt.

## Entwurf

- `tests/web/sample-data.ts:107` nennt `'app.check-claude'`; der Vertrag hat `app.claude-status` und `app.recheck-claude` (`src/shared/contract/app.ts:45-47`).
- Beispieldaten berichtigen. `tests/web/smoke.web.mjs` prüft zusätzlich, dass „Neue Session“ bedienbar ist.
- `stores/startup.ts:87,97` schützt einen nicht-nullbaren `ClaudeStatus` mit `if (status)`. Das deckt nur den Fake; mit dem berichtigten Fake entfernen.
- Der typisierte Fake-Transport, der so etwas ausschließt, ist ein eigenes Ticket.

## Abnahmekriterien

- [x] Der Rauchtest `npm run test:web` stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
- 2026-12-08, Umsetzung (Haiku 5.5):
  - Nachgestellt: Der neue Rauchtest „Neue Session ist bedienbar“ (`tests/web/smoke.web.mjs`) schlug vor dem Fix fehl. Der Button „Neue Session Claude Code wird geprüft …“ war `disabled` (`expect(locator).toBeEnabled()`, „unexpected value "disabled"“). Ursache: `tests/web/sample-data.ts` beantwortete `app.check-claude`, den es nicht mehr gibt; `app.claudeStatus()` ergab `undefined`, der Zustand blieb bei „checking“.
  - Behoben: Die Beispieldaten beantworten `app.claude-status` mit `{ state: 'ok' }`. In `src/renderer/src/stores/startup.ts` entfielen die `if (status)`-Schutzabfragen in `follow()` und `recheck()`, wie im Entwurf vorgesehen.
  - Nach dem Fix: „Neue Session ist bedienbar“ ✓ in Chromium und WebKit, ebenso „Startseite ohne Umgebung“ und „Umgebungsansicht mit Sessions und Explorer“.
  - Auf Auftrag des Koordinators nachgezogen: `app.recheck-claude` mit `{ state: 'ok' }` und `clipboard.write-text` mit `{ ok: true }` beantwortet (`tests/web/sample-data.ts`), wie es die Verträge verlangen.
  - „Board mit Tickets“ war vorher rot (Timeout beim Klick auf „Features“): Der Nav-Knopf steckt im Reiter „Sessions“ (`SidePanel.vue`, `above-tree`), der Test startete im Reiter „Explorer“. Der Test klickt jetzt zuerst den Reiter „Sessions“ (nur Test geändert, kein src).
  - Ergebnis `npm run test:web` (Chromium und WebKit, 8 Tests): alle grün, Exit 0.
  - Ergebnis `npm run check`: grün (Exit 0), 413 Dateien und 4371 Tests. Ein erster Lauf wurde gekillt (Exit 137) und ist mit einem zweiten Lauf ersetzt.
  - Nach dem Rebase auf `196e8af` (Commit jetzt `78089f1`): `npm run test:web` wieder 8 von 8 grün. `npm run check` brach zweimal mit Exit 137 ab (Kernel-OOM-Killer, laut `dmesg`); ein Lauf zeigte drei Timing-Fehler der Datei-Wächter-Tests (`canvas-watch`, `templates`, `file-watcher`). Der dritte Lauf ist grün: 414 Dateien, 4375 Tests, Exit 0. Die Watcher-Tests liegen außerhalb dieses Tickets. Fallow meldet 69 health-Befunde und ist laut `scripts/quality.mjs` nur berichtend.
  - `npm run check`: grün (Exit 0). Der Fallow-Schritt meldet 69 Befunde „health“ und ist laut `scripts/quality.mjs` nur berichtend; `stores/startup.ts` steht dort mit 2.8 unter den Zielen, ohne Bezug zur Änderung.
  - Nicht verifiziert: Alles nur unter Linux, headless. Windows und macOS sind nicht geprüft. Die Schritte zum Nachstellen sind über den Rauchtest in Chromium und WebKit geprüft, nicht mit einer echten `claude`-Installation.
- 2026-12-08, Review: alle Kriterien geprüft. `npm run test:web` 8 von 8 grün (Chromium, WebKit), `npm run check` Exit 0. Änderungen nur im Rahmen des Tickets, keine Tests abgeschwächt, keine neuen Unterdrückungen.
