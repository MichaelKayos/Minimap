---
stage: verify
---

# 71: Mindmap des Gesprächsbaums

**What to build:** Der Baum als Karte: jeder Knoten ein Chat mit Titel, Kernaussage und Stand; von dort abzweigen und zusammenführen.

**Type:** task

**Blocked by:** 68, 70

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 72, 73

**Anforderungen:** A1

Vorlage: [Clickdummy](../prototype/gabeln/README.md)

## Abnahmekriterien

- [x] Die Karte öffnet beim aktuellen Chat und hebt den Weg dorthin hervor; Antippen öffnet den Chat.
  - Prüfung: standard · Komponententest · manual
- [x] „Zusammenführen“ wählt Zweige aus und beginnt das Konzept.
  - Prüfung: standard · Komponententest · manual
- [x] Ein Knoten mit Pull Request nennt dessen Nummer.
  - Prüfung: standard · Komponententest · manual
- [x] Knoten überdecken sich nicht, Linien laufen nicht hinter fremden Knoten.
  - Prüfung: standard · Unit-Test · manual
- [x] Mit Tastatur und Vorleser bedienbar: Knoten in der Folge des Baums, mit Stand und Auswahl.
  - Prüfung: standard · Komponententest · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)). Tastatur ist im Test geprüft, VoiceOver noch nicht am Gerät.
