# 46: Abnahme: Minimap in Minimap am Handy weiterentwickeln

**What to build:** Der Nutzer entwickelt Minimap einmal vollständig mit Minimap weiter, mit der Main-Factory auf dem Tablet, zwei Cloud-Factories und dem Handy in der Hand.

**Type:** task

**Blocked by:** 27, 28, 37, 40, 41, 42, 44, 45, 49, remote-control/565, remote-control/566, remote-control/560, workflow-board/101, workflow-board/102

**Status:** needs-triage

Plan: [Vom Konto bis zur laufenden Factory](../specs/work-backlog-factory-reise.md)

**Anforderungen:** A5, A6, A11, A13, A14

**Maßstab,** Nutzer am 01.01.2027: „Ziel muss sein, dass unser aktuelles System vollständig über Minimap bedient, gesteuert, und verwaltet werden kann ohne, dass ich andere Apps oder Webseiten aufrufen muss.“

Nachgebaut wird also das heutige System:

| Teil | Heute |
| --- | --- |
| Repositorys | Hauptprojekt, in das nur mit dem Ja des Nutzers gemergt wird; Fork als Arbeitsort mit den Kanal-Branches |
| Factories | Die Main-Factory plant, Factories in anderen Konten bauen, lokale Sessions führen aus, prüfen und integrieren |
| Abstimmung | Rollen, Auftragsliste, Entscheidungen, Journal, Meldungen |
| Weg nach `main` | Prüfläufe, Review, Merge, Abgleich zwischen Fork und Hauptprojekt |

Ob das ganz erreichbar ist, hängt an einer offenen Frage beim Architekten: Kann Minimap Sessions in einem anderen Cloud-Konto starten, lesen, beantworten und beenden?

Abnahmekriterium des 1. Releases nach dem Auftrag vom 01.01.2027. Hier wird nichts gebaut. Die einzelnen Punkte sind unser Vorschlag und brauchen die Bestätigung des Nutzers.

Der Schwerpunkt dieses Tickets bleibt der Verbund. Die [lokale Gegenprobe](../specs/work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten) aus [49](49-dieselben-uebergaben-lokal-und-zwischen-factories.md) prüft denselben Ablauf. Die mobilen Bezugstickets folgen [PR 43](https://github.com/Luis85/Minimap-Fork/blob/fe52c16a1bee00bd8a5d07f5892477077e4739f6/.scratch/remote-control/specs/factory-am-handy.md).

**Zu entscheiden:** R4.

## Abnahmekriterien

- [ ] Aus zwei echten Ideen für Minimap werden am Handy zwei priorisierte Aufträge mit verknüpften Draft-PRs.
  - Prüfung: critical · Nutzer · manual
- [ ] Jede der beiden Subfactories übernimmt einen Auftrag und liefert den geprüften PR zur Review.
  - Prüfung: critical · Nutzer · manual
- [ ] Mindestens eine echte Rückfrage kommt am Handy an, und die Antwort dort bringt die Arbeit weiter.
  - Prüfung: critical · Nutzer · manual
- [ ] Beide Pull Requests sind abgenommen und in `main`.
  - Prüfung: critical · Nutzer · manual
- [ ] Auf dem Tablet lief dabei kein Worker. Nach dem Einrichten brauchte der Nutzer weder Terminal noch Kanal-Befehl und hat keinen Auftrag von Hand kopiert.
  - Prüfung: critical · Protokoll des Durchlaufs · manual
- [ ] Während des ganzen Durchlaufs hat der Nutzer keine andere App und keine Webseite geöffnet, auch nicht zum Starten der Cloud-Sessions, für Rechte, Review und Merge. Jede Ausnahme ist notiert und gilt als nicht erfüllt.
  - Prüfung: critical · Nutzer, Protokoll des Durchlaufs · manual
- [ ] Fork und Hauptprojekt werden in Minimap abgeglichen, und der Merge ins Hauptprojekt geschieht dort mit dem Ja des Nutzers.
  - Prüfung: critical · Nutzer · manual

## Comments

- 2027-01-01 · Aus dem zweiten Auftrag des Nutzers angelegt.
