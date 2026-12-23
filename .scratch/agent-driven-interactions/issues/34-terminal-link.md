---
stage: verify
---

# 34: Terminal-Link an die richtige Entscheidung binden

**What to build:** Löse interne Terminal-Verweise ausschließlich im zuständigen Sessionfenster auf. Verwende den vorhandenen Linkhandler und Testausgaben für OSC 8 und sichtbaren Text.

**Type:** task

**Blocked by:** 07

**Status:** needs-triage

Plan: [Q7, E5, Q81](../specs/entscheidungen.md) · [Auftrag 34](../specs/uebergabe.md#auftrag-34) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Zwei Links im selben Terminal öffnen bei Klick jeweils ihren eigenen Block. Der Wechsel über den Sessionkopf und zurück erhält den Entwurf.
- [x] Unbekanntes Ziel und fremde Session öffnen weder Dateien noch Browser. Web- und Dateilinks bestehen die bisherigen Tests.
- [x] Ohne anklickbare Ausgabe bleibt der Einstieg im Sessionkopf. Der abgeschlossene Link zeigt die Antwort und löst keine weitere Zustellung aus.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `use-terminal-decisions.ts` mit `terminal-target.ts`, `TerminalDecisionEntry.test.ts`, `internal-links.node.test.ts`, Entwurf über den Sessionkopf in `DecisionsView.terminal.test.ts`; 2 unbekanntes Ziel und fremde Session rufen weder `openExternal` noch `existingFiles` (`TerminalDecisionEntry.test.ts`, `use-session-links.node.test.ts`), die bisherigen Web- und Dateilink-Tests (`terminal-links.node.test.ts`, E2E `links-aus-der-ausgabe-oeffnen.e2e.mjs`) bestehen; 3 Einstieg im Sessionkopf ohne Link (`TerminalDecisionEntry.vue`), abgeschlossener Link zeigt „Zugestellt“ ohne Senden (`DecisionsView.terminal.test.ts`). Review-Befunde I2 (create_interaction liefert den Verweis, `mcp-conformance.test.ts`) und I13 (Kette über `replaces` nach /bg und /clear, `terminal-target.node.test.ts`) behoben. Rest aus A2: das E2E prüft nur, welche Entscheidung öffnet, Rückweg und fremde Session; Entwurf, Version und „keine Antwort“ belegen Komponententests. Q97: die App wechselt nie von selbst zur Seite „Entscheidungen“, nur der Klick auf den Link öffnet. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
