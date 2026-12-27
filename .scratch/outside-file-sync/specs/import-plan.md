# Umsetzung von Import & Sync

[Produktentscheidungen und Auslegungen](import.md) · [Bereich](../spec.md)

Die Nummern verlinken die einzelnen Board-Tickets. Die Spalte „Nach“ nennt die direkten Voraussetzungen. Jede Stufe baut auf der geprüften Vorgängerstufe auf.

## 1.0 – Import

| Ticket | Nach |
| --- | --- |
| [01 · Externe Quellen freigeben und Ziele begrenzen](../issues/01-zugriff.md) | – |
| [02 · Importdaten lokal und getrennt speichern](../issues/02-speicher.md) | – |
| [03 · Import im Modul und Explorer starten](../issues/03-auswahl.md) | 01 |
| [04 · Ordner schrittweise einlesen und filtern](../issues/04-inventar.md) | 01 |
| [05 · Auswahl und Git-Hinweise in der Vorschau zeigen](../issues/05-vorschau.md) | 03, 04 |
| [06 · Namenskonflikte vor dem Schreiben lösen](../issues/06-konflikte.md) | 05, 02 |
| [07 · Speicherplatz und Sicherungen vorab prüfen](../issues/07-sicherung.md) | 02, 04 |
| [08 · Import im Hintergrund ausführen](../issues/08-kopieren.md) | 06, 07 |
| [09 · Übersicht, Herkunft und Verlauf verbinden](../issues/09-verlauf.md) | 08 |
| [10 · Import fortsetzen oder rückgängig machen](../issues/10-wiederherstellen.md) | 09 |
| [11 · Importprofile speichern und anwenden](../issues/11-profile.md) | 06 |
| [12 · Import und Rücknahme durchgängig prüfen](../issues/12-importreise.md) | 10, 11 |

## 1.1 – Manueller Abgleich

| Ticket | Nach |
| --- | --- |
| [13 · Änderungen auf beiden Seiten erkennen](../issues/13-abgleich.md) | 12 |
| [14 · Lokale und externe Fassung vergleichen](../issues/14-vergleich.md) | 13 |
| [15 · Import manuell aktualisieren](../issues/15-aktualisieren.md) | 14 |

## 2.0 – Ordner verbinden

| Ticket | Nach |
| --- | --- |
| [16 · Verbindungen einrichten und verwalten](../issues/16-verbindungen.md) | 15 |
| [17 · Quellen beobachten und Ausfälle erkennen](../issues/17-beobachten.md) | 16 |
| [18 · Automatisch aktualisieren und Konflikte zurückstellen](../issues/18-automatik.md) | 17 |
| [19 · Spiegelung und Löschgrenzen absichern](../issues/19-spiegeln.md) | 18 |
| [20 · Sync über Ausfälle und Neustart prüfen](../issues/20-syncreise.md) | 19 |

## Gemeinsame Abnahme

Für jedes Ticket gelten die [Projektregeln](../../../AGENTS.md) und die [Übergabe zur Prüfung](../../../docs/agents/issue-tracker.md#closing-implementation-tickets). Fachregeln mit Unit-Tests, Dateizugriffe mit isolierten Verzeichnissen und Adapter mit Vertragstests prüfen. Für Oberflächen beide Sprachen, Status als Wort, Tastatur und schmale Ansicht in der App prüfen. Für Nutzerreisen die [E2E-Strategie](../../../docs/e2e-teststrategie.md) beachten.
