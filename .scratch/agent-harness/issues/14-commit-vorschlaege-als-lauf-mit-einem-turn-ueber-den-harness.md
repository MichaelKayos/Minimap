# 14: Commit-Vorschläge als Lauf mit einem Turn über den Harness

**What to build:** Der Vorschlag einer Commit-Nachricht läuft nicht mehr direkt über `CliCalls`, sondern als Lauf mit einem Turn über den Harness.

**Type:** task

**Blocked by:** 13

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 72

**Anforderungen:** A6

## Abnahmekriterien

- [ ] Der Vorschlag entsteht über den Harness, steht im Session-Register und hat eine Zeitgrenze.
  - Prüfung: standard · Test mit dem Fake-Anbieter · manual
- [ ] Der Text des Vorschlags und sein Verhalten bei einem Fehler sind unverändert.
  - Prüfung: standard · Bestehende Tests der Commit-Vorschläge laufen · manual
- [ ] Der Lauf erscheint nicht als Zeile in der Session-Liste des Fensters.
  - Prüfung: review · Komponententest der Liste · manual

## Comments
