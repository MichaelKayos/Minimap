---
stage: verify
---

# 68: Zweige zu einem Konzept zusammenführen

**What to build:** Aus ausgewählten Zweigen beginnt eine Idee im eigenen Worktree; daraus entsteht der Draft-PR.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 72, 73

**Anforderungen:** A1

Vorlage: [Clickdummy](../prototype/gabeln/README.md)

## Abnahmekriterien

- [x] Der neue Chat kennt jeden gewählten Zweig samt dem Weg dorthin, gemeinsame Teile nur einmal.
  - Prüfung: standard · Unit-Test · manual
- [x] Er ist eine Idee mit Entwurf und Draft-PR wie bisher und nennt die Zweige, aus denen er entstand.
  - Prüfung: standard · Unit-Test · manual
- [x] Zweige verschiedener Projekte lassen sich nicht zusammenführen.
  - Prüfung: standard · Unit-Test · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)). Beim Zusammenführen bekommt jeder Zweig gleich viel Platz; bei langen Gesprächen fehlt je Zweig der Anfang. Höchstens 20 Zweige.
