---
stage: verify
---

# 35: Große Tickets vor dem Bau schneiden

**What to build:** `implement-feature` erkennt beim Planen Tickets, die für einen Schreiber zu groß sind, und teilt sie auf.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Ticket 04 und die Nacharbeiten aus dem Review liefen je viermal in eine Kompaktierung.

## Abnahmekriterien

- [x] Schritt 1 nennt Anzeichen für ein zu großes Ticket und was dann geschieht
  - Prüfung: review · Skill gelesen · manual
  - Beleg: manuell · Schritt 1 gelesen
- [x] Nacharbeiten aus dem Review gehen in Teilen an Schreiber statt als eine Liste an einen
  - Prüfung: review · Skill gelesen · manual
  - Beleg: manuell · Schritt 6 gelesen

## Comments

2026-12-23: In `implement-feature` umgesetzt (Schritt 1 und Schritt 6). Nur Anleitung, kein Test; ob sie trägt, zeigt der nächste Lauf.
