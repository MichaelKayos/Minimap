---
stage: verify
---

# 29: Quizversuche kontrolliert teilen

**What to build:** Übermittle nur den explizit bestätigten Ergebnisumfang eines Versuchs. Prüfe die vollständige Nutzlast und sämtliche alternativen Lesepfade mit einem Fake.

**Type:** task

**Blocked by:** 28, 10

**Status:** needs-triage

Plan: [E2, Q38, Q81](../specs/entscheidungen.md) · [Auftrag 29](../specs/uebergabe.md#auftrag-29) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Ohne Freigabe verlassen weder Antworten noch Punkte den lokalen Versuch, auch nicht per Live-Modus oder get_state.
- [x] Ein Test prüft den vollständigen Inhalt für aggregate und selected. Weder Lösungsschlüssel noch nicht gewählte Aufgaben werden mitgesendet.
- [x] Abbruch und Wiederanlauf erzeugen keine zusätzliche Abgabe. Aus einem Punktestand folgt keine Freigabe.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `quiz-shares.ts` erzeugt `quiz_result` erst nach Bestätigung, `live-fields.ts` gibt dem Quiz keine Live-Felder; `tests/unit/main/interaction-frame/quiz-share.test.ts` („weder Antworten noch Punkte … auch nicht über get_state oder nach einem Neustart“) und `quiz-live-state.test.ts`; 2 vollständige Nutzlast für aggregate und selected per `toEqual`, ohne Lösung, Erklärung und nicht gewählte Aufgaben (`quiz-share.test.ts`, auch `tests/unit/shared/interactions/quiz-share.test.ts`); 3 Abbruch, Speicherfehler, doppelte Freigabe und Neustart ohne zweite Abgabe, aus bestandenem Punktestand keine Freigabe (`quiz-share.test.ts`). Review-Befund B10 behoben: der Export ohne `quizKey` lässt Status und Punkte je Aufgabe weg (`export/document.ts`). Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
