---
stage: verify
---

# 45: Quellen, Fehler und Übergabe strukturiert erfassen

**What to build:** Registriere sources, bug und handoff über die vorhandenen Auswahl- und Textfelder. Halte die drei Antworten getrennt und übernimm ausschließlich die ausdrücklich geprüften Felder.

**Type:** task

**Blocked by:** 11, 42

**Status:** needs-triage

Plan: [Q17, Q26, Q38, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 45](../specs/uebergabe.md#auftrag-45) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nur die Eingaben, Validierung und v1-Antworten umsetzen. Dateikopien, Agent Inbox und Dokumentübernahme verbleiben in 19, 21 und 38.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs sources`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [x] sources verlangt mindestens eine angebotene, eindeutige ID. Die Rückgabe sourceIds enthält weder Pfade und Inhalte noch die Namen nicht gewählter Quellen. Veraltete und fremde IDs scheitern vor Zustellung.
- [x] bug benötigt eine gültige platformId sowie nichtleere steps, expected und actual. Mehrzeilige Schritte bleiben erhalten. Befehle und HTML in Eingaben werden als Text dargestellt und niemals ausgeführt.
- [x] handoff verlangt result, next und owner. open darf leer sein. Ein eingetragener Name bewirkt keine Empfängerfreigabe. Nur der anfragende Agent erhält den bestätigten Entwurf.
- [x] Komponententests prüfen Vorschau, Ändern, Abbruch, Sessionwechsel und doppelte Bestätigung für die drei Typen. Keine Datei-, Netzwerk- oder Nachrichtenaktion an Dritte.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `quick/sources.ts`, `tests/unit/shared/interactions/quick/context-types.test.ts` (Nutzlast genau `sourceIds`, leere, doppelte, fremde IDs abgewiesen), veraltete IDs nach `update_interaction` ohne Ereignis (`quick-context.test.ts`, `quick-fields.test.ts`); 2 `quick/bug.ts`, mehrzeilige Schritte erhalten (`context-types.test.ts`), Befehle und HTML als Text (`QuickFields.test.ts`, kein `<script>`); 3 `quick/handoff.ts`, owner ohne Empfängerfreigabe (`to` ist `unknown_field`), nur die anfragende Session erhält den Entwurf (`quick-context.test.ts`). Offen: Kriterium 4. `QuickFields.test.ts` prüft Vorschau, Ändern, Abbruch und doppelte Bestätigung für alle drei Typen, der „Sessionwechsel“ ist dort aber nur ein erneutes Einhängen desselben Rahmens, kein Wechsel zwischen Session und Übersicht wie in 43 (`NativeChat.planning.test.ts`). „Keine Datei-, Netzwerk- oder Nachrichtenaktion an Dritte“ ist nur mittelbar belegt (`src/shared` ohne Node-Module, abgewiesene Felder `path`/`to`). Nachziehen: ein Wechseltest wie in 43 für sources, bug und handoff. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
- 2026-12-21, Nachtrag: Kriterium 4 erfüllt (`tests/unit/renderer/src/components/sessions/NativeChat.context.test.ts:188`: je Typ Wechsel Session → Übersicht → Session wie in 43, Entwurf und Nachrichtenentwurf bleiben, bestätigtes Senden auch doppelt geklickt genau einmal; alle aufgerufenen API-Funktionen stehen in einer festen Liste aus Lesen, eigenem Entwurf, Rahmen, Auswahl und Senden, ohne Freigabe, Kopie, Netz, Mail oder Lauf).
