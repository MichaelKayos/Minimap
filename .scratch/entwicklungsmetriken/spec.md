---
title: "Entwicklungsmetriken"
description: "Eine Seite je Projekt mit Durchsatz, Durchlaufzeiten, CI, Ausfällen, Releases, Defekten und Coverage je Woche."
epic: "feature-backlog"
---

# Entwicklungsmetriken

Nutzer sehen für ihr Projekt dieselben Metriken, die `npm run metriken` für Minimap berechnet. Definitionen und Grenzen gelten wie in [docs/metriken.md](../../docs/metriken.md). Vorgeschichte: [infrastructure/29](../infrastructure/issues/29-entwicklungsmetriken-im-produkt.md).

## Entscheidungen des Nutzers (22.12.2026)

1. Die Metriken sind eine eigene Kern-Erweiterung mit eigener Seite, anfangs ausgeschaltet. Sie hängt nicht am Projekt-Dashboard (PR #60).
2. Ohne GitHub zeigt die Seite, was Git und Tickets hergeben. Der Rest steht als „nicht gemessen“ mit Grund da.
3. Minimap schlägt den CI-Workflow mit den meisten Läufen auf dem Hauptbranch vor. Die bestätigte Zuordnung steht in `ENVIRONMENT.md` und gilt fürs Team.
4. Die erste Fassung zeigt alle Metriken des Berichts.

Mit dem Clickdummy abgenommen (22.12.2026, [Runde 1](prototype/seite/README.md)):

5. **Aufbau der Seite** wie im Clickdummy: eine Tabelle mit letzter voller Woche, Vorwoche und Verlauf; eine Zeile öffnet ihren Verlauf; „Nicht gemessen“ sammelt den Rest je Grund.
6. **Abruf nur auf Klick.** Die Seite zeigt den letzten Stand mit Zeitpunkt; „Aktualisieren“ holt neu. Kein Abruf im Hintergrund (`PRODUCT.md`, „Git integration boundary“).
7. **Vergleichswoche ist die letzte volle Woche.** Die laufende steht im Verlauf umrandet als „läuft“.
8. **Keine Bewertung durch Farbe.** Balken sind neutral, Werte haben weder Ampel noch Pfeil (`DESIGN.md`, „The Colour Is State Rule“).
9. **Keine Auswertung je Person.** Auch der gespeicherte Stand enthält keine Namen.

## Festlegungen für den Bau

Aus den Entscheidungen abgeleitet, ohne eigene Rückfrage an den Nutzer:

- **Eine Berechnung.** Seite und `npm run metriken` nutzen dasselbe Modul, damit beide dieselben Zahlen zeigen.
- **Felder in `ENVIRONMENT.md`:** `metrics.workflow` (Dateiname), `metrics.active` und `metrics.waiting` (Labels). Geschrieben wird über den vorhandenen Weg mit Diff und Prüfung des gelesenen Stands (ADR 0038). Ohne Labels ist der Arbeitszeit-Anteil „nicht gemessen“.
- **Hauptbranch** ist der Standardbranch auf GitHub, ohne GitHub der lokale Hauptbranch, den Minimap schon bestimmt.
- **Durchsatz ohne GitHub** zählt Merge-Commits auf der Hauptlinie. Hat der Zeitraum keine (Squash oder Rebase), ist er „nicht gemessen“ statt 0.
- **Coverage** liest das Artefakt `metriken-coverage`; ohne dieses Artefakt „nicht gemessen“.
- **Der Stand** liegt je Projekt im Benutzerdatenordner, nicht im Repository.

## Tickets

| Ticket | Inhalt | Wartet auf |
|---|---|---|
| [01](issues/01-clickdummy-der-seite.md) | Clickdummy, abgenommen | |
| [02](issues/02-gemeinsame-berechnung.md) | Berechnung für App und Skript | |
| [03](issues/03-zuordnung-in-environment-md.md) | Zuordnung in `ENVIRONMENT.md` | |
| [04](issues/04-quellen-lesen.md) | GitHub und Git lesen | 02 |
| [05](issues/05-kern-erweiterung.md) | Kern-Erweiterung mit Abruf und Stand | 03, 04 |
| [06](issues/06-seite.md) | Seite und Dialog | 05 |
| [07](issues/07-journey-und-doku.md) | E2E-Journey und Doku | 06 |

02 und 03 können nebeneinander entstehen.
