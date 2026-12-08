# 26: Einrichtung schreibt in der Sprache der App statt des Repos

**What to build:** Die Einrichtung schreibt ihre Dateien in der Sprache der Oberfläche.

**Type:** bug

**Status:** needs-triage

## Was passiert

Die Einrichtung schreibt ihre Dateien in der Sprache der Oberfläche. Im Testlauf war das Englisch (`"language": "en"`), obwohl Doku und Tickets dieses Repos deutsch sind. Die Startvorlagen haben darum englische Namen und Texte, aber deutsche IDs (`feature-klaeren`, `umsetzen`), und schreiben Wörter wie „Comments“, die nicht zu den Tickets passen.

## Was passieren sollte

Offen: Der Dialog bietet die Sprache der Dateien an, vorbelegt mit der Sprache der App (oder geraten aus vorhandenen Dateien).

## Abnahmekriterien

- [ ] Entschieden, woher die Sprache kommt.
- [ ] Ein Test stellt den Fehler nach und besteht nach der Behebung.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
