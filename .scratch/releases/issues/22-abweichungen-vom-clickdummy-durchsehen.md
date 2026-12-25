# 22: Abweichungen vom Clickdummy durchsehen

**What to build:** Die Stellen durchsehen, an denen die gebaute Ansicht vom abgenommenen Clickdummy abweicht, ohne dass es dazu eine Entscheidung gibt, und je Stelle festlegen: so lassen oder angleichen.

Plan: [Releases](../spec.md) · Entscheidungen D24, D29 bis D32

**Anforderungen:** A1, A4, A9

**Type:** review

**Status:** ready-for-human — der Nutzer sieht die Liste durch

Ohne Entscheidung des Nutzers weicht ab:

- Release Notes: Die Zeile „Entwurf · aus n erledigten Tickets · Datei“ über dem Text fehlt; ein abgesagtes Release ohne Abschnitt zeigt „Keine Release Notes“.
- Bahn: kein „in 22 Tagen“ neben dem Zieldatum (nur ein überschrittenes Datum steht da), langes Datum statt `15.01.2027`.
- Karten: „3 von 7 Tickets erledigt“ statt „11 offen, davon 2 blockiert“; keine Schraffur für den blockierten Anteil.
- Seite: Name und Zieldatum sind Felder; Risiken stehen mit ihren Tickets statt als „Offen im Umfang“.
- Diff: nennt den Dateinamen statt des Pfads.

## Abnahmekriterien

- [ ] Zu jeder Stelle der Liste steht unter `## Comments`, ob sie bleibt oder angeglichen wird.
  - Prüfung: critical · Entscheidung des Nutzers mit Datum · manual
- [ ] Für jede Stelle, die angeglichen wird, gibt es ein Ticket in diesem Bereich.
  - Prüfung: standard · Verweise unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
