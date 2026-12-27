---
stage: verify
---

# 73: Traces und Fehler eines CI-Laufs für Agenten lesbar

**What to build:** Ein gescheiterter E2E-Fall hinterlässt einen Playwright-Trace, und ein Befehl holt zu einem Pull Request oder Lauf die gescheiterten Fälle mit Meldung, `error-context.md` und Trace auf den Rechner.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 1. `tests/e2e/support/harness.mjs` startet kein `context.tracing`; was ein Agent heute aus einem roten Lauf hat, sind Liste, Protokoll und Bildschirmfoto.

## Abnahmekriterien

- [x] Das Gerüst zeichnet je Fall einen Trace auf und behält ihn nur, wenn der Fall scheitert; der Trace liegt im Diagnose-Artefakt.
  - Prüfung: standard · ein absichtlich roter Fall erzeugt einen Trace, `npx playwright show-trace` öffnet ihn · manual
- [x] Gemessen: Mehrzeit eines grünen Laufs der Stufe `fake` mit Aufzeichnung; mehr als 5 % braucht eine Entscheidung unter `## Comments`.
  - Prüfung: review · Zeiten zweier Läufe · manual
- [x] Ein Befehl (etwa `npm run ci:fehler -- <pr|lauf>`) lädt die Artefakte der roten Jobs und gibt je Fall Datei, Titel, erste Meldung und die Pfade zu Kontext und Trace aus.
  - Prüfung: standard · gegen einen roten Lauf ausgeführt · manual
- [x] `docs/electron-testing.md` („Fehlersuche“) und der Skill `testing` nennen den Befehl.
  - Prüfung: review · manual

## Comments

- 2026-12-18, Umsetzung (Welle 2, PR #108): Trace je Fall in Abschnitten (`tests/e2e/support/trace.mjs`), nur bei rotem Fall behalten, liegt mit `error-context.md` im Diagnose-Artefakt; ohne Film (`MINIMAP_E2E_TRACE=film|0`). `npm run ci:fehler -- <pr|lauf>` (`scripts/dev/ci-fehler.mjs`, `scripts/lib/ci-failures.mjs`) lädt die Artefakte roter Jobs und nennt je Fall Datei, Titel, erste Meldung und Pfade; seit dem Gesamtreview auch fehlende und nicht gelaufene Fälle aus dem Urteil. Doku `docs/electron-testing.md` und Skill `testing`. Seit dem Gesamtreview hat jede Stufe und jeder Teil einen eigenen `outputDir`, damit kein Teil die Traces eines anderen löscht.
  - Mehrzeit nicht sauber gemessen. Beobachtet: Der Trace machte `fremde-inhalte-ansehen` „Endlosschleife“ zum Zeitüberschreiter (Bilder jedes Frames; der Fall beendet die Aufzeichnung jetzt vor der Schleife mit `endCaseTraceBeforeHang`) und unter Last unter Windows zwei Absturzfälle langsam; die CSP sperrt das Abholen von `blob:`-Adressen für die Bilder (die Fehlerregel übergeht diese Meldung). Entscheidung zu Kosten oder Abschalten in der CI steht aus.
- 2026-12-18, abgehakt: Kriterien 1, 3, 4 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
- 2026-12-18, Nutzer: Erst messen (ein Fake-Lauf in der CI mit und ohne Trace), dann entscheiden.
- 2026-12-18, Messung (CI, Linux, Stufe `fake`, je ein grüner Lauf, Eingabe `trace` aus Commit 106353195): mit Trace (50296411133) gegen ohne (50296417463): Fallzeit 578,5 s gegen 516,0 s (+12,1 %), Schritt „Prüfe Electron“ +10,2 %, längster Teil 217 gegen 206 s (+5,3 %). Entscheidung des Nutzers: In der CI läuft der erste Durchgang ohne Trace, ein roter Fall wird einzeln mit Trace wiederholt, nur zur Diagnose (der Lauf bleibt rot); lokal bleibt der Trace an.
- 2026-12-18: Umgesetzt nach der Entscheidung: `MINIMAP_E2E_TRACE=wiederholung` als Vorgabe der CI (`scripts/lib/e2e-repeat.mjs`, `tests/e2e/run.mjs`, Commits 78dda39b7, dc4225599); lokal bewiesen mit einem absichtlich roten Fall (erster Durchgang ohne, Wiederholung mit Trace, Lauf rot). Den roten Pfad unter Linux zeigt erst ein roter CI-Lauf. Alle Kriterien erfüllt, in die Prüfspalte.
