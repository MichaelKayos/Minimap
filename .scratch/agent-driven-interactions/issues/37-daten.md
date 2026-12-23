---
stage: verify
---

# 37: Daten, Quellen und Diagramme darstellen

**What to build:** Biete Diagramm, Tabelle und Quellenverweis als Compose-Komponenten an. Nutze lokale Daten und denselben Datensatz in allen Ansichten.

**Type:** task

**Blocked by:** 11

**Status:** needs-triage

Plan: [Q14, E3, Q81](../specs/entscheidungen.md) · [Auftrag 37](../specs/uebergabe.md#auftrag-37) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Diagramm und zugängliche Tabelle zeigen dieselben Werte und Einheiten. Sortierung bewahrt die ausgewählte ID.
- [x] Ein Beleg öffnet die freigegebene Stelle. Fehlende Quellen werden als fehlend angezeigt.
- [x] Fokus und Auswahl lösen keine Übertragung aus. Ein expliziter Kommentar referenziert den gewählten Anker.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `ComposeData.vue` nutzt `NativeBlockData` über denselben Datensatz, `ComposeData.test.ts` (Werte und Einheit in Tabelle und Diagramm, Sortierung behält die Auswahl auch über die erste Seite hinaus); 2 `ComposeDataActions.vue` und `compose-data-view.ts` öffnen die gebundene Zeile, Datei außerhalb der Umgebung öffnet nichts, fehlende Quelle als „Ungeprüft · Quelle fehlt“ (`ComposeData.test.ts`, `tests/unit/shared/interactions/quick/compose-data.test.ts`); Review-Befund A17 behoben (andere Revision öffnet den heutigen Stand ohne alte Zeile, IPC-Fehler zeigt „openFailed“); 3 Fokus, Auswahl und Sortierung übertragen nichts, ein Kommentar trägt den Anker `latency/login` (`ComposeData.test.ts`, `tests/unit/main/interaction-frame/quick-block.test.ts`). Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
