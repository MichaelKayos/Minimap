# Eventkatalog: Ereignisse nachschlagen wie Operationen

Stand: 30. Dezember 2026 · vom Nutzer bestätigt (im Chat), 79 gebaut.

## Problem

Der Kern hat einen Katalog typisierter Ereignisse ([ADR 0027](../../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md), [ADR 0033](../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md)). Die Tabelle in [ereignisse.md](../../../docs/ereignisse.md) entsteht aus den Definitionen. Agenten finden die Ereignisse aber an drei Stellen, und keine genügt als Referenz:

- `autopilots.events` nennt Satz und Filterfelder, aber weder Schema noch Beispiel, und steht unter „Autopilot“.
- `events.subscribe` nimmt Namen an, erklärt sie aber nicht einzeln.
- `list_events` hat Schema und Beispiel, gehört aber zu den Werkzeugen für die Entwicklung von Erweiterungen.

## Anforderungen

- **A1** · muss · Ein Agent findet jedes Ereignis über `events.list` und liest es mit `events.describe` ganz, wie `catalog.list` und `catalog.describe` bei Operationen · Quelle: Nutzer 30.12.
- **A2** · muss · Der Katalog entsteht aus den Definitionen der Ereignisse; ein neues Ereignis erscheint ohne zweite Liste von Hand, auch das einer aktiven Erweiterung · Quelle: Nutzer 30.12.
- **A3** · muss · Der Katalog ist gegliedert und in allen Ansichten gleich geordnet · Quelle: Nutzer 30.12.
- **A4** · muss · Die Ereignisse für Autopiloten stehen im selben Katalog; `autopilots.events` entfällt nach einem Übergang · Quelle: Nutzer 30.12.
- **A5** · muss · Sehen ist nicht abonnieren: Der Katalog nennt auch Ereignisse, die ein Agent nicht abonnieren darf, und sagt das. Die Freigabe je Art (E257) bleibt · Quelle: Nutzer 30.12.
- **A6** · soll · Eine Operation nennt die Ereignisse, die sie auslöst, und ein Ereignis die Operationen · Quelle: Nutzer 30.12.

## Entscheidungen

Alle vom Nutzer am 30. Dezember 2026 im Chat bestätigt. Am 1. Januar 2027 nachgetragen: `routine.completed`, das später dazukam, gehört in die Gruppe `workflows`.

- **K1** · Der Eventkatalog hat zwei Operationen, `events.list` und `events.describe`, und entsteht aus den Definitionen der Ereignisse.
- **K2** · Er ist in sieben Gruppen gegliedert (siehe „Gliederung“). Kein Ereignis wird dafür umbenannt.
- **K3** · Er nennt auch gesperrte Ereignisse und sagt je Ereignis, wofür ein Agent es verwenden kann. Die Freigabe je Art (E257) bleibt.
- **K4** · `autopilots.events` geht im Katalog auf und entfällt mit der nächsten Hauptnummer der API.
- **K5** · Operationen und Ereignisse verweisen aufeinander, als zweiter Schritt nach dem Katalog.

## Gliederung

Drei Ebenen: Gruppe, Bereich, Ereignis. Der Bereich ist der Teil des Namens vor dem Punkt, die Gruppe steht an der Definition. Kein Ereignis wird dafür umbenannt.

| Gruppe | Bereiche |
| --- | --- |
| `sessions` | `session`, `terminal`, `work-context` |
| `work` | `ticket`, `feature`, `epic`, `inbox`, `canvas` |
| `code` | `git`, `worktrees`, `files`, `pull-requests` |
| `workflows` | `workflow`, `routine` |
| `pages` | `interactions` |
| `app` | `environment`, `app`, `setting`, `extension`, `access`, `mcp-endpoint`, `system-monitor` |
| `extensions` | `ext.<id>`, die eigenen Ereignisse der Nutzer-Erweiterungen |

## Die zwei Operationen

| | `events.list` | `events.describe` |
| --- | --- | --- |
| Eingabe | wahlweise Gruppe, Bereich, Verwendung, Suchwort | der Name eines Ereignisses |
| Antwort | je Ereignis Name, Gruppe, Bereich, Satz, Verwendung | dazu Schema der Nutzlast, Beispiel, Filterfelder mit möglichen Werten, Besitzer |
| Stufe | `view`, wie `catalog.list` | `view`, wie `catalog.describe` |

Die **Verwendung** sagt, was ein Agent mit dem Ereignis tun kann: `subscribe` (Strom), `wake` (den eigenen Chat wecken), `autopilot` (einen Autopiloten starten). Eine leere Liste heißt: nur zum Nachschlagen. Sie wird aus denselben Regeln abgeleitet, die beim Abonnieren, Wecken und Vorschlagen prüfen.

## Übergang für `autopilots.events`

[ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md) verlangt für das Entfernen einer Operation eine neue Hauptnummer der API und eine ADR.

1. `events.list` und `events.describe` kommen dazu (Nebennummer).
2. `autopilots.events` liest nur noch aus dem Eventkatalog und verweist in der Beschreibung auf `events.list`. Alle Texte und Werkzeuge nennen den neuen Weg.
3. Mit der nächsten Hauptnummer entfällt `autopilots.events`.

`list_events` bleibt bei der Entwicklung von Erweiterungen: Es liest dieselben Definitionen und kennt auch Erweiterungen, die noch nicht laufen.

## Tickets

- [79](../issues/79-eventkatalog-events-list-und-events-describe.md): Eventkatalog mit `events.list` und `events.describe`
- [80](../issues/80-autopilots-events-geht-im-eventkatalog-auf.md): `autopilots.events` geht im Eventkatalog auf
- [81](../issues/81-operationen-und-ereignisse-verknuepfen.md): Operationen und Ereignisse verknüpfen
- [84](../issues/84-session-ended-kommt-bei-abonnenten-nie-an.md): `session.ended` kommt bei Abonnenten nie an (Fehler, beim Bau von 79 gefunden)

## Offen

- Wann die nächste Hauptnummer der API kommt. Bis dahin bleibt `autopilots.events` als Verweis.
