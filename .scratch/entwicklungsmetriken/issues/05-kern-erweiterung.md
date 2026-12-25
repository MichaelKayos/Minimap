# 05: Kern-Erweiterung mit Abruf und gespeichertem Stand

**What to build:** Die Erweiterung „Metriken“ ruft auf Klick ab, rechnet und merkt sich den Stand je Projekt; anfangs ist sie aus.

**Plan:** [Spezifikation](../spec.md), Entscheidungen 1, 2, 3 und 6

**Type:** task

**Blocked by:** 03, 04

**Status:** ready-for-agent

Rezept: `docs/howto/neue-kern-erweiterung.md`, Vorbild `system-monitor`. Dort zuerst klären, welche Ereignisse die Erweiterung meldet; naheliegend ist eines nach einem fertigen Abruf.

## Abnahmekriterien

- [ ] Die Erweiterung steht in den drei Listen, hat `defaultSwitch: 'off'` und lässt sich in den Einstellungen einschalten.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Der Vertrag bietet: Stand lesen, Abruf starten, Abruf abbrechen, Workflows auflisten. Ein Abruf startet nur auf diese Anfrage.
  - Prüfung: standard · Test zählt null Aufrufe des Ports beim Öffnen des Projekts · manual
- [ ] Ein zweiter Klick während eines Abrufs startet keinen zweiten.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Der Stand liegt je Projekt im Benutzerdatenordner und übersteht einen Neustart; eine beschädigte Datei zählt als „noch nie abgerufen“.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Scheitert ein Abruf, bleibt der alte Stand mit seinem Zeitpunkt; der Grund kommt dazu.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] `npm run probe:remove -- <id>` ist grün.
  - Prüfung: standard · Befehl endet mit 0 · manual

## Comments
