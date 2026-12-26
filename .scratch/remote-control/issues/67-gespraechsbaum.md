---
stage: verify
---

# 67: Der Rechner kennt den Gesprächsbaum

**What to build:** Aus jedem nativen Chat lässt sich abzweigen, beliebig tief und ab einer früheren Antwort. Der neue Chat kennt das Gespräch bis dahin und zeigt es.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 70, 71, 76, 77

**Anforderungen:** A1

Vorlage: [Clickdummy](../prototype/gabeln/README.md)

## Abnahmekriterien

- [x] Ein Zweig bekommt das ganze Gespräch bis zur gewählten Antwort mit, maskiert und als Zitat; wird es zu lang, fehlt der Anfang.
  - Prüfung: standard · Unit-Test · manual
- [x] Während der Agent arbeitet, zweigt der Chat nach dem letzten fertigen Auftrag ab; die laufende Frage geht als Text mit.
  - Prüfung: standard · Unit-Test · manual
- [x] Sein Verlauf beginnt mit dem geerbten Teil; er nennt, wo das Eigene beginnt und wo Aufträge enden.
  - Prüfung: standard · Unit-Test · manual
- [x] Der Vorgänger läuft unverändert weiter.
  - Prüfung: standard · Unit-Test · manual
- [x] Chats eines Baums bleiben nach ihrem Ende und nach einem Neustart in der Liste, bis sie archiviert sind.
  - Prüfung: standard · Unit-Test · manual
- [x] Einen Hauptchat gibt es nicht mehr; der bisherige steht als gewöhnlicher Chat da.
  - Prüfung: standard · Unit-Test · manual
- [x] Ein Zweig übernimmt „Alles erlauben“ nicht.
  - Prüfung: critical · Unit-Test · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)). Solange der Autopilot einen Pull Request hat, beginnt in dessen Ordner auch kein Zweig.
