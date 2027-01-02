# 22: Kanal und Dashboard sagen genauer, was offen ist

**What to build:** Regeln und Dashboard unterscheiden Zwischenstand, Antwort und Frage an den Nutzer eindeutig. Reste aus der Prüfung des Dashboards sind behoben.

**Type:** task

**Blocked by:** 21

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

Herkunft: Befunde von Delivery Manager, Agile Coach und Inbox vom 28.12.2026 zu Ticket 12 und 21. Umsetzen zusammen mit Ticket 13 (Inkrement I), nach dem ersten Release.

## Abnahmekriterien

- [ ] Regel 3 im Kanal sagt: Ein Auftrag endet mit einer Lieferung und `--zu`. Ein Zwischenstand geht als Info mit `--zu`, die Antwort kommt erst, wenn sie da ist.
  - Prüfung: standard · Lesen der erzeugten REGELN.md · manual
- [ ] Regel 3 oder 5 sagt: Muss der Empfänger etwas tun, ist es eine Lieferung oder Frage, nie eine Info. Das gilt auch für einen Stand, der nur in die CI soll.
  - Prüfung: standard · Lesen der erzeugten REGELN.md · manual
- [ ] Eine Nachricht kann sagen, dass der Nutzer gefragt ist. Eine Frage an die Inbox selbst zählt dann nicht mehr als „wartet auf dich“; ältere Nachrichten ohne die Angabe zählen wie bisher.
  - Prüfung: critical · Test · manual
- [ ] Ein Codezaun mit Text auf derselben Zeile verschluckt nichts, und sehr viele Codeblöcke brechen den Bau der Seite nicht ab.
  - Prüfung: standard · Test · manual
- [ ] Eine Frage an den Nutzer ohne gültige Zeit zählt in `fortschritt` und auf der Seite gleich.
  - Prüfung: standard · Test · manual
- [ ] Eine Ruhemarke aus einer früheren Pause entscheidet nicht allein, ob eine Rolle ruht; ein Test belegt es.
  - Prüfung: standard · Test · manual
- [ ] Beantwortet der Nutzer mit eigener Stimme eine Frage, gilt sie für alle als beantwortet, auch wenn sie an die Inbox ging. Antworten er und die Inbox verschieden, gilt sichtbar seine.
  - Prüfung: critical · Test · manual

## Comments
