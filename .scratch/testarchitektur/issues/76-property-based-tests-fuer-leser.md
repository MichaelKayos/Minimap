---
description: "Lohnen sich Property-based Tests mit fast-check für die Leser fremder und gespeicherter Daten?"
stage: verify
---

# 76: Property-based Tests für Leser fremder Daten

**What to build:** Für zwei Leser fremder oder gespeicherter Daten ist ausprobiert, ob Property-based Tests mit `fast-check` Fehler finden, die die Beispieltests nicht finden; daraus folgt eine Regel für den Skill `testing` oder die Entscheidung dagegen.

**Type:** research

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), zweite Reihe. Kandidaten: Frontmatter und Tracker-Zeilen der Tickets (`src/shared/workflow/`), Session-JSONL, Quoting für die Shell, Pfade.

## Abnahmekriterien

- [x] Zwei Leser sind mit Eigenschaften geprüft (etwa: Lesen nach Schreiben ergibt dasselbe; fremde Eingaben ergeben einen Wert oder einen `reason`, nie eine Ausnahme).
  - Prüfung: standard · Tests laufen in `npm test` unter 5 s je Datei · manual
- [x] Gefundene Fehler haben ein Ticket oder sind behoben, mit dem gefundenen Gegenbeispiel als Beispieltest.
  - Prüfung: standard · manual
- [x] Empfehlung unter `## Comments`: wo Eigenschaften lohnen, mit Kosten (Laufzeit, Abhängigkeit); bei Ja eine Zeile im Skill `testing`.
  - Prüfung: review · Nutzer entscheidet über die Abhängigkeit · manual

## Comments

- 2026-12-18, Entscheidung des Nutzers: fast-check darf als Entwicklungsabhängigkeit dazukommen.

- 2026-12-18, Ergebnis (Welle 2, PR #108): Eigenschaften für `src/shared/workflow/markdown.ts` (Tickets lesen und schreiben, 300 Läufe) und `src/shared/terminal/shell-quote.ts` (fish, PowerShell, cmd, 400 Läufe) unter `tests/unit/shared/…/*.property.test.ts`. Gefunden und behoben, je mit Beispieltest: U+2028/2029 in JSON-Zeilen (`jsonLine`), Überschrift außerhalb des Ticketteils, cmd verdoppelt den Backslash vor `%` nicht (Fall in `fixtures/shell-quote/cases.json`). Gefunden, mit Ticket: doppelte Frontmatter-Schlüssel und leere Statuszeile (workflow-board/58).
  - Empfehlung: Eigenschaften lohnen für Leser und Schreiber fremder oder gespeicherter Formate mit Umkehrung (Lesen nach Schreiben) und für Quoting; nicht für UI. Kosten: `fast-check` als Entwicklungsabhängigkeit, je Datei unter 2 s mit fester Saat. Die Zeile im Skill `testing` steht.
- 2026-12-18, abgehakt: Kriterien 1, 2, 3 von 3. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Alle Kriterien erfüllt, in die Prüfspalte.
