# 08: Schneiden, Bauen und Belegen mit den Befehlen des Projekts

**What to build:** `slice-tickets`, `implement-ticket` und `prove-pr-done` lesen aus `ENVIRONMENT.md`, womit ein Projekt prüft, statt Befehle von Minimap vorauszusetzen.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D7

**Anlass:** 42 der 60 Skills nennen `npm run`-Befehle oder Pfade unter `src/` (gezählt am 28.12.). In einem anderen Projekt gibt es sie nicht. Diese drei sind der kürzeste Weg vom Plan zum belegten Ergebnis.

**Wie:** `ENVIRONMENT.md` bekommt im Text einen Abschnitt „Prüfen“ mit vier Anlässen: beim Arbeiten, vor dem Push, vor dem Review, Spur des Plans. Je Anlass ein Befehl oder „keiner“. Die Skills nennen den Anlass, der Befehl steht nur noch dort.

**Grenzen:** Für dieses Repository ändert sich keine Prüfung, nur ihr Fundort. Das Anlegen von Worktrees bekommt in den Skills den einfachen Git-Befehl als Weg, wenn das Projekt keinen eigenen hat. Die übrigen Skills folgen erst, wenn sich dieser Weg bewährt.

## Abnahmekriterien

- [ ] `ENVIRONMENT.md` nennt je Anlass genau die Befehle, die heute in den drei Skills stehen; Minimap liest die Datei weiter ohne Meldung.
  - Prüfung: critical · Vergleich vorher und nachher; vorhandene Tests zu ENVIRONMENT.md · manual
- [ ] Die drei Skills enthalten keinen `npm run`-Befehl und keinen Pfad unter `tests/` mehr.
  - Prüfung: standard · Suche in den drei Ordnern · manual
- [ ] Fehlt der Abschnitt „Prüfen“, fragt der Skill einmal nach dem Prüfbefehl und erfindet keinen.
  - Prüfung: review · Lesen der Skills · manual
- [ ] In einem kleinen fremden Projekt ohne Minimap schneidet, baut und belegt ein Agent damit ein Ticket.
  - Prüfung: critical · Protokoll des Laufs mit Projekt, Commit und Ergebnis · manual
- [ ] In diesem Repository läuft ein echtes Ticket mit denselben Prüfungen wie bisher durch.
  - Prüfung: review · Vergleich mit einem früheren Ticket · manual

## Comments
