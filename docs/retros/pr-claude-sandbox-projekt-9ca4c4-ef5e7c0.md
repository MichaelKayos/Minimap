# Retro: Sandbox-Projekt: Wegwerf-Projekt anlegen, löschen und behalten

`pr-claude-sandbox-projekt-9ca4c4-ef5e7c0` · [#278](https://github.com/MichaelKayos/Minimap/pull/278) · 23. Dezember 2026 · Sitzungen 2, Subagenten 19, aktiv rund 6 h

Stand: nach dem Merge am 23. Dezember 2026 (`60bd424b3`). Die Zahlen zu CI und Merges sind neu gezählt, die zu den Sitzungen stammen von vor den letzten Arbeiten. Grundlage sind Sitzungen, CI und Git. Die Befragung des Nutzers steht aus; Gewichtung und Lücken sind darum die Sicht der Sitzung.

## Signale

| Signal | Zahl |
| --- | --- |
| Nachrichten des Nutzers, davon Korrekturen | 11, keine |
| Werkzeugaufrufe, davon Fehler und abgelehnt | 1801, 10 und 2 |
| Abbrüche | keine |
| Kompaktierungen | 21 |
| Langsame Aufrufe | 39 |
| CI-Läufe „Prüfungen“ | 22: 9 grün, 8 rot, 5 abgebrochen |
| Reviews auf GitHub | keine |
| `main` geholt | siebenmal |
| Reverts | keine |

## Was gut lief

- Die Arbeit in Wellen brauchte den Nutzer nur für echte Entscheidungen.
- Reviews am Ende, der Abgleich mit `main` und der Blick in die laufende App fanden Fehler, die kein Test zeigte: Keine Sandbox wäre je als unverändert gegangen, und nach dem Löschen ging der Fokus verloren.
- Die Regeln je Datei der App (`folder-rules.ts`) erzwingen eine Entscheidung. Beim Merge meldete die Typprüfung zwei neue Dateien von `main`.
- Eine Durchsicht des Aufbaus vor dem Merge fand sechs Punkte, darunter einen Datenverlust: Daten der Erweiterungen zählten nicht als Änderung und gingen beim Behalten verloren. Die Durchsicht ist jetzt der Skill `final-check`.

## Reibung

**Rote CI, die lokal aufgefallen wäre** (Prozess, Werkzeug). Fünf von acht roten Läufen: ein fester Text, zwei unbenutzte Typen, zweimal dieselben drei Befunde von oxlint, eine Datei über 400 Zeilen. Ursache: Nach einem Merge oder einer kleinen Nacharbeit ging der Zweig ohne vollständige statische Prüfung hinaus, und das vorige Ergebnis war nicht gelesen. Die übrigen drei waren eine fehlende Zuordnung in der Probe „Entfernen“, ein Test mit einer Frist von 0 ms und zuletzt ein macOS-Job, für den GitHub keinen Runner fand. Zwei weitere Fehler standen in einem abgebrochenen Lauf: das Einstiegsbudget und veraltete Typen des Erweiterungspakets.

**Später Merge mit `main`** (Prozess). Nach dem grünen Stand kamen 338 Commits und sieben Konflikte dazu, darunter eine Lücke in der Prüfung auf laufende Sessions, die erst aus beiden Ständen zusammen entstand. Kurz vor dem Merge kamen noch zweimal Konflikte dazu, nach 43 und nach 157 Commits. Ursache: `main` kam nicht nach jeder Welle herein, und eine volle Prüfung dauert oft länger, als `main` stillsteht.

**ADR-Nummern** (Werkzeug, Doku). Die ADR wechselte zweimal die Nummer. Auf `main` sind zwölf Nummern mehrfach vergeben. Ursache: Zweige vergeben Nummern früh, und nichts prüft sie.

**Große Aufträge** (Prozess). Ticket 04 und die Nacharbeiten aus dem Review liefen je viermal in eine Kompaktierung. Ursache: zu viel Umfang für einen Schreiber.

**Start der App im E2E** (Werkzeug). Einer von 228 Fällen scheiterte unter Last an der Frist beim Start und lief allein zweimal durch. Später zog ein nicht beendeter Prozess auch den nächsten Fall mit.

**Tests unter Last** (Werkzeug). Liefen mehrere schwere Prüfungen zugleich, rissen Fälle mit echten Ordnern ihre Frist und liefen allein durch. Ein einzelner Fehlschlag in `folder-carry.test.ts` ist ungeklärt; er kam nicht wieder.

## Das Gebaute

- Stürzt die App beim Löschen ohne Rückfrage in einem kurzen Augenblick ab, geht der Ordner beim nächsten Start, auch wenn dort zuletzt noch etwas gespeichert wurde.
- „Nicht gelöscht“ nennt an der Karte keinen Grund, obwohl er gespeichert ist.
- Bis zur Rückfrage beim Löschen vergehen gut zwei Sekunden. Mehrfache Abfragen sind beseitigt, die Dauer der einen nicht.
- Mehrere Abläufe sind nur automatisch geprüft, macOS nicht von Hand.
- Das Beispielprojekt (`sandbox-projekt/07`) wartet auf eine Entscheidung zum Inhalt.

## Verbesserungen

| # | Verbesserung | Datei | Art | Wirkung | Aufwand | Ticket |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Nach einem Absturz beim Löschen noch einmal zählen | `src/main/sandbox/remainders.ts` | App | hoch | S–M | [sandbox-projekt/10](../../.scratch/sandbox-projekt/issues/10-absturz-beim-loeschen.md) |
| 2 | Prüfung vor dem Push | scripts/quality/, package.json | Werkzeug | hoch | M | [infrastructure/31](../../.scratch/infrastructure/issues/31-pruefung-vor-dem-push.md) |
| 3 | Welle erst nach grüner Prüfung pushen | `.claude/skills/implement-feature/SKILL.md` | Prozess | hoch | S | [infrastructure/32](../../.scratch/infrastructure/issues/32-welle-erst-nach-gruen-pushen.md) |
| 4 | `main` je Welle holen | `.claude/skills/implement-feature/SKILL.md` | Prozess | hoch | S | [infrastructure/33](../../.scratch/infrastructure/issues/33-main-je-welle-holen.md) |
| 5 | ADR-Nummern eindeutig halten | tests/lint/, docs/agents/domain.md | Werkzeug | mittel | S | [infrastructure/34](../../.scratch/infrastructure/issues/34-adr-nummern-eindeutig.md) |
| 6 | Handproben | `.scratch/sandbox-projekt/` | App | mittel | M | [sandbox-projekt/13](../../.scratch/sandbox-projekt/issues/13-handproben.md) |
| 7 | Grund an der Karte „Nicht gelöscht“ | `src/renderer/src/components/start/OrphanDetails.vue` | App | mittel | S | [sandbox-projekt/11](../../.scratch/sandbox-projekt/issues/11-grund-an-der-karte.md) |
| 8 | Große Tickets schneiden | `.claude/skills/implement-feature/SKILL.md` | Prozess | mittel | S | [infrastructure/35](../../.scratch/infrastructure/issues/35-grosse-tickets-schneiden.md) |
| 9 | Schneller bis zur Rückfrage | `src/main/sandbox/workers.ts` | App | mittel | M | [sandbox-projekt/12](../../.scratch/sandbox-projekt/issues/12-schneller-nachsehen.md) |
| 10 | App-Start im E2E wiederholen, Folgefehler vermeiden | `tests/e2e/support/harness.mjs` | Werkzeug | niedrig | S | [testarchitektur/96](../../.scratch/testarchitektur/issues/96-app-start-einmal-wiederholen.md) |
| 11 | Politur der drei Ansichten | `src/renderer/src/components/start/` | App | niedrig | M | [sandbox-projekt/14](../../.scratch/sandbox-projekt/issues/14-politur.md) |
