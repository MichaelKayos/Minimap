# 62: Entscheidung: Komplexität und CRAP schon jetzt gegen eine Baseline blockieren?

**What to build:** Die Spezifikation legt fest, dass fallow erst blockiert, wenn alle Befunde abgearbeitet sind, ohne Baseline. Heute sind 70 Funktionen über einer Schwelle, und bis die Tickets 18 bis 31 erledigt sind, kann jede Änderung neue hinzufügen. Zu entscheiden ist, ob Komplexität und CRAP schon jetzt gegen den heutigen Stand blockieren.

**Type:** grilling

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- Dafür: Die Zahl kann nur fallen; 54 der 70 Befunde sind fehlende Tests, keine Komplexität, und das Tor steht sonst wochenlang offen.
- Dagegen: Eine Baseline ist eine zweite Liste, die gepflegt werden muss; die Entscheidung vom 7. Dezember war ausdrücklich „keine Baseline“.
- Mittelweg: keine Baseline-Datei, aber `fallow audit --base` als Pflicht je Änderung (Ticket davor). Dann blockiert nur Neues.

## Abnahmekriterien

- [ ] Die Entscheidung steht in `.scratch/codebase-quality/spec.md` unter „Einführung“.
- [ ] Ticket `06` ist an die Entscheidung angepasst.
- [ ] Der Deckel für Komplexität und CRAP steht als Zahl in der Konfiguration, mit Datum im Ticket; ein neuer Befund lässt `npm run quality` scheitern (Probe; Plan Politur 4.12).
- [ ] `docs/architecture.md` und `CLAUDE.md` nennen die neue Blockade.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- 2026-12-10, entschieden: Ja, nach den Teilungen der Welle 4 (Plan Politur, Paket 4.12, Größe S, Modell `sonnet`, zuletzt in der Welle). `npm run quality` blockiert auch bei Komplexität und CRAP gegen eine Baseline mit dem Deckel als Zahl (Review: 44; am 10. Dezember 40 über der Schwelle, beim Bau nachzählen); die Zahl darf nur fallen. Zusätzliche Kriterien aus dem Plan: Der Deckel steht als Zahl in der Konfiguration, mit Datum im Ticket; ein neuer Befund lässt `npm run quality` scheitern (Probe). `docs/architecture.md` und `CLAUDE.md` nennen die neue Blockade.
