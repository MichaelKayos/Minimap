---
stage: verify
---

# 16: Grilling mit geprüfter Übernahme abschließen

**What to build:** Spiele den Abschluss mit einem Test-Agenten bis zur Diff-Vorschau und bestätigten Übernahme in eine temporäre spec.md durch. Prüfe Konflikt und erneuten Versand.

**Type:** task

**Blocked by:** 15

**Status:** needs-triage

Plan: [Q45, Q50, E1, Q81](../specs/entscheidungen.md) · [Auftrag 16](../specs/uebergabe.md#auftrag-16) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ein E2E-Test spielt zwei Runden vom Agenten bis zur Zusammenfassung durch.
- [x] Ein Diff zeigt die geplante Änderung der Feature-Spezifikation. Abbruch und zwischenzeitliche Dateiänderung verhindern Schreiben.
- [x] Bestätigen übernimmt die Entscheidung einmal. Wiederholung dupliziert keinen Abschnitt.
- [x] Die Zusammenfassung trennt Annahmen, Abweichungen und offene Punkte. Nur aktive Antworten werden übermittelt. Ein zweiter Test deckt lokale Folgefragen mit nur einer Abschlussübermittlung ab.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. E2E `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/fragerunde-uebernehmen.e2e.mjs:111` spielt zwei Runden bis zur Zusammenfassung, `:210` Diff, Abbrechen, geänderte Datei und Wiederholen ohne Dopplung; im Einzelnen `tests/unit/main/interaction-frame/document-adoption.test.ts:27`, `:52`, `:66`; Zusammenfassung Annahmen/Abweichungen/offen `tests/unit/shared/interactions/quick/grilling-summary.test.ts:16`, nur aktive Antworten `grilling-block.test.ts:102`, lokale Folgefragen mit einer Übermittlung über den echten MCP-Prozess `tests/unit/main/interaction-frame/grilling-agent.test.ts:127`. Gesamtreview B11/B13 behoben: Kommentare und eigener Text gleich einer Options-ID erscheinen richtig (`tests/unit/renderer/src/components/interactions/GrillingAdoption.test.ts:76`). Offen aus I7: die Sperrliste der Übernahmeziele (`src/main/interaction-frame/document-target.ts`) sperrt `.minimap/` nicht ganz, die Liste der Anbieterdateien ist selbst gewählt. Das E2E lief unter Last zweimal rot und einzeln grün. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
