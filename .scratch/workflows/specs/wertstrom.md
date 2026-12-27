# Wertstrom

Stand 22.12.2026 · Profil: komplex · Dokumentation: [docs/wertstrom.md](../../../docs/wertstrom.md)

## Problem

Workflows und Skills decken einzelne Abschnitte ab, vor allem Umsetzung und Pull Request. Es fehlen Anforderungen mit Kennung, eine Prüfung vor dem Bau, Release, Betrieb und Wirkung, und ein Weg, der sie verbindet. Quelle: Bestandsaufnahme der 28 Skills und beiden Projekt-Workflows am 22.12.2026.

## Hypothese

Wir glauben, dass ein gemeinsamer Ablauf mit belegten Gates für Teams, die mit Agenten entwickeln, zu weniger Nacharbeit und nachvollziehbaren Entscheidungen führt. Widerlegt ist sie, wenn Teams die Gates überspringen oder den Ablauf nach wenigen Durchgängen umgehen.

## Ziel

Drei Vorhaben unterschiedlicher Art laufen vollständig durch den Wertstrom, jedes mit lückenloser Spur. Ausgangswert: 0. Zeitpunkt: unbekannt, vom Nutzer festzulegen.

## Umfang

Acht Workflows, 15 Skills, Skript für die Spur, Dokumentation, Tickets für Produktlücken. Nicht enthalten: Änderungen an der App.

## Anforderungen

- **A1** · muss · Ein Hauptworkflow verbindet wiederverwendbare Teilworkflows im Format von Minimap · Quelle: Auftrag §5, §14
- **A2** · muss · Jeder Schritt ruft einen Skill, der auch allein läuft und einen Vertrag hat · Quelle: Auftrag §6, §7
- **A3** · muss · Fünf Profile passen Umfang und Einstieg an, jedes Auslassen hat einen Grund · Quelle: Auftrag §8
- **A4** · muss · Elf Gates trennen automatische Kriterien, unabhängige Prüfung und Entscheidung eines Menschen · Quelle: Auftrag §9
- **A5** · muss · Die Spur von der Chance zur Wirkung nutzt vorhandene Dateien und lässt sich prüfen · Quelle: Auftrag §10
- **A6** · muss · Acht Szenarien laufen mit Rücksprüngen durch die echte Ablaufsteuerung · Quelle: Auftrag §13
- **A7** · muss · Fehlende Funktionen der App stehen als Lücke mit Ticket da, ohne Umgehung · Quelle: Auftrag §2, §14

## Entscheidungen

1. Der Hauptlauf fragt nach jeder Phase und wertet keine Rückgaben aus, weil sie einen Neustart nicht überstehen · betrifft A1
2. Der Standardweg nach einer Entscheidung führt zur selben Frage zurück · betrifft A4
3. Parallel wird nur gelesen; parallele Umsetzung bleibt in den Skills · betrifft A1
4. Die Workflows arbeiten im geöffneten Ordner, damit jede Phase die Dateien der vorigen sieht · betrifft A5
5. Vorhandene Skills bleiben unverändert, ihr Vertrag steht im Inventar · betrifft A2

## Gates

Noch nicht entschieden. Die Entscheidung trifft der Nutzer bei der Prüfung von [62](../issues/62-wertstrom.md).
