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

## Vorschläge, mit dem Clickdummy zu bestätigen

- **Abruf nur auf Klick.** Die Seite zeigt den letzten Stand mit Zeitpunkt; „Aktualisieren“ holt neu. Kein Abruf im Hintergrund (`PRODUCT.md`, „Git integration boundary“).
- **Vergleichswoche ist die letzte volle Woche.** Die laufende steht im Verlauf als „läuft“.
- **Keine Bewertung durch Farbe.** Balken sind neutral, Werte haben weder Ampel noch Pfeil (`DESIGN.md`, „The Colour Is State Rule“).
- **Keine Auswertung je Person.**
- **`ENVIRONMENT.md` erst nach Ansicht der Änderung schreiben** (ADR 0038). Entwurf der Felder: `metrics.workflow`, `metrics.active`, `metrics.waiting`.
- **Coverage** liest das Artefakt `metriken-coverage`; ein Projekt ohne dieses Artefakt sieht „nicht gemessen“.

## Tickets

- [01](issues/01-clickdummy-der-seite.md): Clickdummy der Seite. Die Tickets für den Bau folgen nach seiner Abnahme.
