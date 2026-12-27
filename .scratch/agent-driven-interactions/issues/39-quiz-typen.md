---
stage: verify
---

# 39: Weitere Quizaufgaben zugänglich machen

**What to build:** Ergänze Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im bestehenden Quiz. Nutze feste lokale Beispieldaten.

**Type:** task

**Blocked by:** 28

**Status:** needs-triage

Plan: [E2, Q81](../specs/entscheidungen.md) · [Auftrag 39](../specs/uebergabe.md#auftrag-39) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Jeder Typ funktioniert ohne Zeigegerät. Markierungen haben eine textliche Alternative.
- [x] Bewertungen bleiben in beiden Modi reproduzierbar. Testfälle prüfen Teilantworten und leere Werte.
- [x] Beim Zurückgehen und Fortsetzen bleiben Eingaben erhalten. Verdeckte Aufgaben zählen nicht.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `QuizMatching.vue` (native Auswahl), `QuizOrdering.vue` (Knöpfe und Alt+Pfeil), `QuizCloze.vue`, `QuizHotspot.vue` (beschriftete Bereiche als Textalternative, Status ohne Bild); `QuizKinds.test.ts` („löst alle Arten mit Tastatur und nativen Feldern“, „ohne Bild über die beschrifteten Bereiche lösbar“), Auswahl- und Kontrollkästchen dort per `setValue`, echte Tastenereignisse nur für Alt+Pfeil; 2 gleiche Punkte in beiden Modi (`quiz-run-kinds.test.ts`, `quiz-kinds.test.ts` „bewertet dieselbe Antwort immer gleich“), Teilantworten und leere Werte in `quiz-kinds.test.ts`; 3 Zurück, Übersicht und gespeicherter Stand behalten Eingaben (`quiz-run-kinds.test.ts`, `QuizKinds.test.ts`), verdeckte Aufgaben zählen weder in Navigation, Pflicht noch Nenner. Der Neustarttest im Hauptprozess (`quiz-runs.test.ts`) nutzt nur die älteren Arten, die neuen sind über den Checkpoint-Rundlauf belegt. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
