# 15: Workflow „Factory einrichten“

**What to build:** Ein veröffentlichter Workflow richtet aus einer Teamdatei ein Team ein, startet lokale Sessions und wartet auf die übrigen.

**Type:** task

**Blocked by:** 05, 13

**Status:** needs-triage

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F3, F4

**Anforderungen:** A2, A3, A4, A13

**Ablauf:** Voraussetzungen prüfen, Autopilot beenden lassen und ausschalten, Team anlegen, lokale Rollen starten, Startprompts der übrigen zeigen, auf Anmeldungen warten, ersten Auftrag annehmen und an die Inbox senden.

**Zu klären vor dem Bau:** Reichen die vorhandenen Dienstaufgaben für die Befehle von `product-team`, oder braucht es eine eigene Aktion? Wie kommen die Skripte in Projekte, die den Skill nicht haben (Ticket 10)?

**Grenzen:** Kein Agentenschritt vor dem ersten Auftrag.

## Abnahmekriterien

- [ ] Gleiche Teamdatei, gleiches Ergebnis: Ein zweiter Lauf legt nichts doppelt an und ändert keinen Branch mit Arbeit.
  - Prüfung: critical · Test gegen echtes Git · manual
- [ ] Ein Abbruch an jedem Schritt nennt den Grund und lässt sich dort fortsetzen.
  - Prüfung: critical · Test je Schritt · manual
- [ ] Der Lauf zeigt vor dem Start alle Rechte und alles, was er anlegt.
  - Prüfung: critical · Startplan · manual
- [ ] Eine Rolle ohne lokale Session gilt erst als da, wenn sie sich im Kanal angemeldet hat.
  - Prüfung: standard · Test · manual
- [ ] Der Autopilot ist danach aus; arbeitete er noch, hat der Lauf darauf gewartet.
  - Prüfung: critical · Test · manual

## Comments
