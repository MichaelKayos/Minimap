# 22: Abweichungen vom Clickdummy durchsehen

**What to build:** Die Stellen durchsehen, an denen die gebaute Ansicht vom abgenommenen Clickdummy abweicht, ohne dass es dazu eine Entscheidung gibt, und je Stelle festlegen: so lassen oder angleichen.

Plan: [Releases](../spec.md) · Entscheidungen D24, D29 bis D32

**Anforderungen:** A1, A4, A9

**Type:** review

**Status:** ready-for-human — der Nutzer sieht die Liste durch

Am 2026-12-25 am Code des Clickdummys (`prototype/releases-ansicht/`) und der App geprüft; ohne Entscheidung des Nutzers weicht ab:

- Release Notes: Die Zeile „aus n Tickets · Datei“ über dem Text (`ReleaseSeite.vue` im Clickdummy) fehlt in `ReleaseNotes.vue`.
- Zieldatum: Der Clickdummy nennt „heute“, „morgen“, „in n Tagen“; die App nennt nur ein überschrittenes Datum („überfällig seit n Tagen“).
- Fortschrittsbalken: Der Clickdummy schraffiert den blockierten Anteil; die App nicht.
- Seite: Der Clickdummy überschreibt die Liste mit „Offen im Umfang“, die App mit „Risiken“.
- Diff: Der Clickdummy nennt den Pfad (`.scratch/releases/plan/0.3.0.md`), die App den Dateinamen.

Die Liste ist nicht vollständig; wer das Ticket bearbeitet, legt beide Fassungen nebeneinander.

## Abnahmekriterien

- [ ] Zu jeder Stelle der Liste steht unter `## Comments`, ob sie bleibt oder angeglichen wird.
  - Prüfung: critical · Entscheidung des Nutzers mit Datum · manual
- [ ] Für jede Stelle, die angeglichen wird, gibt es ein Ticket in diesem Bereich.
  - Prüfung: standard · Verweise unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
