---
stage: verify
---

# 33: `main` je Welle holen

**What to build:** `implement-feature` holt `origin/main` nach jeder Welle und noch einmal direkt vor den teuren Prüfungen am Ende.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Nach dem grünen Stand kamen 338 Commits mit sieben Konflikten dazu; die Prüfungen galten nicht mehr. Auf den letzten Metern wiederholte es sich zweimal: erst 43, dann 157 Commits, beide mit Konflikten und einem gerissenen Einstiegsbudget.

## Abnahmekriterien

- [x] Schritt 4 und Schritt 5 nennen den Zeitpunkt und was bei Konflikten geschieht
  - Prüfung: review · Skill gelesen · manual
  - Beleg: manuell · Schritt 4, Punkt 5, und Anfang von Schritt 5 gelesen
- [x] Vor dem Merge steht, was nach einem neuen Stand von `main` noch einmal laufen muss und was nicht
  - Prüfung: review · Skill gelesen · manual
  - Beleg: manuell · Tabelle in Schritt 8 gelesen
- [x] Der Abschlussbericht nennt den Rückstand zu `main`
  - Prüfung: review · Skill gelesen · manual
  - Beleg: manuell · Abschlussbericht in Schritt 8 nennt den Rückstand

## Comments

2026-12-23: In `implement-feature` umgesetzt (Schritt 4, Punkt 4, Anfang von Schritt 5, Tabelle in Schritt 8 und Abschlussbericht). Nur Anleitung, kein Test; ob sie trägt, zeigt der nächste Lauf.
