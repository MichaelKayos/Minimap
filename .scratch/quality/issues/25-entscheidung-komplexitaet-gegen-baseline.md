---
stage: verify
---
# 25: Entscheidung: Komplexität und CRAP schon jetzt gegen eine Baseline blockieren?

**Früher:** `codebase-quality/62`

**What to build:** Die Spezifikation legt fest, dass fallow erst blockiert, wenn alle Befunde abgearbeitet sind, ohne Baseline. Heute sind 70 Funktionen über einer Schwelle, und bis die Tickets testarchitektur/26–38 und testing/75 erledigt sind, kann jede Änderung neue hinzufügen. Zu entscheiden ist, ob Komplexität und CRAP schon jetzt gegen den heutigen Stand blockieren.

**Type:** grilling

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- Dafür: Die Zahl kann nur fallen; 54 der 70 Befunde sind fehlende Tests, keine Komplexität, und das Tor steht sonst wochenlang offen.
- Dagegen: Eine Baseline ist eine zweite Liste, die gepflegt werden muss; die Entscheidung vom 7. Dezember war ausdrücklich „keine Baseline“.
- Mittelweg: keine Baseline-Datei, aber `fallow audit --base` als Pflicht je Änderung (Ticket davor). Dann blockiert nur Neues.

## Abnahmekriterien

- [x] Die Entscheidung steht in `.scratch/quality/spec.md` unter „Einführung“.
- [x] Ticket testarchitektur/56 ist an die Entscheidung angepasst.
- [x] Der Deckel für Komplexität und CRAP steht als Zahl in der Konfiguration, mit Datum im Ticket; ein neuer Befund lässt `npm run quality` scheitern (Probe; Plan Politur 4.12).
- [x] `docs/architecture.md` und `CLAUDE.md` nennen die neue Blockade.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- 2026-12-10, entschieden: Ja, nach den Teilungen der Welle 4 (Plan Politur, Paket 4.12, Größe S, Modell `sonnet`, zuletzt in der Welle). `npm run quality` blockiert auch bei Komplexität und CRAP gegen eine Baseline mit dem Deckel als Zahl (Review: 44; am 10. Dezember 40 über der Schwelle, beim Bau nachzählen); die Zahl darf nur fallen. Zusätzliche Kriterien aus dem Plan: Der Deckel steht als Zahl in der Konfiguration, mit Datum im Ticket; ein neuer Befund lässt `npm run quality` scheitern (Probe). `docs/architecture.md` und `CLAUDE.md` nennen die neue Blockade.
- 2026-12-10, umgesetzt (Paket 4.12), Kriterien nicht abgehakt:
  - Änderung: `MAX_HEALTH_FINDINGS = 41` in `scripts/quality/quality.mjs` (Stand 10. Dezember 2026, auf `74be8791`); das Urteil steht rein in `scripts/lib/health-ceiling.mjs` (mit `.d.mts` und `tests/unit/scripts/health-ceiling.test.ts`, 4 Tests). `npm run quality` ruft `fallow health --format json --report-only` und zählt `summary.functions_above_threshold` (Komplexität und CRAP zusammen, Schwellen aus `.fallowrc.jsonc`). Mehr als der Deckel: Exit 1 mit Liste der Befunde. Weniger: Exit 1 mit der Meldung, die Zahl zu senken (wie `tests/lint/ssr-tests-fallen-nur.test.ts`). Gleich: in Ordnung. Keine Baseline-Datei. Duplikate bleiben berichtend.
  - Zahlen: vorher berichtend „41 above threshold, 18940 analyzed“ (mit gemessener Coverage); der Deckel ist 41, das Ticket nannte 44 (Review) und 40 (zu Beginn), nachgezählt 41. Ohne gemessene Coverage zählt fallow 93 (CRAP geschätzt).
  - Ohne Coverage: Fehlt `coverage/coverage-final.json` oder trifft sie keine Funktion (`istanbul_matched` 0), meldet das Skript es und prüft den Deckel nicht (Exit 0 für diesen Schritt), weil die Zahl dann eine andere wäre. `npm run check` führt erst `npm test` aus (schreibt die Coverage), dann `quality`; dort gilt der Deckel immer. Wer `npm run quality` allein ruft, braucht vorher ein `npm test`. Offen: In CI ist das durch die Reihenfolge gedeckt, nicht durch einen Fehler bei fehlender Coverage.
  - Beobachtung: Die Coverage im Worktree stammte mit Pfaden des Hauptbaums (`/home/luis/Minimap/...`) und traf 0 Funktionen; für die Messung habe ich die Pfade in der (nicht versionierten) Datei auf den Worktree umgeschrieben. Danach 7519 Funktionen gemessen. Eine Funktion in `quality.mjs` selbst mit CRAP 56 hob den Zähler auf 42, darum ist das Urteil in `scripts/lib` mit Tests.
  - Probe: eine unbenutzte, verschachtelte Funktion in `src/shared/util/as-object.ts` angehängt: `npm run quality` meldete „42 Funktionen über einer Schwelle, Deckel 41: Es kam etwas hinzu“, Exit 1. Zurückgesetzt: Exit 0, „41 ... in Ordnung“. Ein erster Versuch mit einem neuen Export scheiterte schon an `dead-code` (nicht aussagekräftig, verworfen).
  - Kriterien: Spec „Einführung“ und Ticket 13 angepasst; Deckel steht in `scripts/quality/quality.mjs` (nicht in `.fallowrc.jsonc`, weil das Schema keine eigenen Schlüssel kennt); Probe belegt; `docs/architecture.md` und `CLAUDE.md` angepasst.
  - Nicht geprüft: voller `npm run check` und `npm test` (Regel dieser Welle).
- 2026-12-10, Koordinator nach dem Merge: Unter dem Deckel ist jetzt ein Hinweis mit Exit 0, kein Fehler. Die CI misst die Coverage unter Windows und macOS, wo andere Tests übersprungen werden; eine Ratsche auf Gleichheit würde auf mindestens einem System scheitern. Der Deckel wird von Hand auf das größte Ergebnis der CI gesenkt.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte. Deckel nach der CI auf 40 gesenkt (Windows 37, macOS 40, Linux lokal 40).
