# 11: Überschneidungen abbauen

**What to build:** Doppelte oder unbenutzte Skills sind zusammengelegt oder gestrichen, jede Streichung mit Beleg.

**Type:** research

**Status:** needs-info — es fehlt der Beleg, was benutzt wird

Plan: [Delivery System](../spec.md) · Entscheidungen D1, D5

**Bekannt:**

- `factory`, `product-team` und `session-channel` überschneiden sich: drei Wege, mehrere Sessions über einen Git-Branch zu führen. Der Delivery Manager nennt `factory` den Vorgänger der beiden anderen.
- „Delivery Manager“ heißt dreierlei: wer einen Pull Request zum Merge führt (`deliver-pr`), wer Pakete eines Vorhabens steuert (`factory`) und wer ein stehendes Team leitet (`product-team`). `GLOSSARY.md` kennt die dritte Bedeutung nicht.
- Regeln des laufenden Teams stehen an vier Orten: `REGELN.md`, `KOORDINATION.md`, `VERBESSERUNGEN.md` und in den Aufträgen. Sie mussten am 28.12. laut Delivery Manager fünfmal gemeinsam nachgezogen werden.
- Der Kanal und die Agent-Inbox (dazu #388 im Hauptprojekt) lösen womöglich dieselbe Aufgabe zweimal.
- `docs/wertstrom/skills.md` nennt 58 Skills, vorhanden sind 60.

**Fehlt:** Welche Skills in echten Sessions liefen. Eine Quelle könnte Ticket 12 im Pull Request 1 sein. Ohne diesen Beleg wird nichts gestrichen.

## Abnahmekriterien

- [ ] Je Skill steht fest, ob und wie oft er in einem genannten Zeitraum lief, mit Quelle.
  - Prüfung: review · Tabelle mit Quelle · manual
- [ ] Zu jeder Überschneidung gibt es einen Vorschlag: behalten, zusammenlegen oder streichen, mit dem, was dabei verloren ginge.
  - Prüfung: critical · Entscheidung des Nutzers · manual

## Comments
