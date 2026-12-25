---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 112: Angebot der Sicherung blitzt bei übernommenem Entwurf

**What to build:** Zieht ein Markdown-Entwurf in einen Tab, der schon sichtbar ist, zeigt die Vorschau kurz das Angebot, die Sicherung wiederherzustellen, bis der Entwurf über `adoptParked` ankommt.

**Type:** bug

**Status:** needs-triage

## Was passiert

Zieht ein Markdown-Entwurf in einen Tab, der schon sichtbar ist, zeigt die Vorschau kurz das Angebot, die Sicherung wiederherzustellen, bis der Entwurf über `adoptParked` ankommt.

## Was passieren sollte

Das Angebot erscheint nicht, wenn ein geparkter Entwurf übernommen wird.

## Ausgangslage

Offener P2 aus der Prüfung (Fix A: `usePreviewFeed` übernimmt den geparkten Entwurf in `start`). Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Ein Test stellt das Aufblitzen nach und ist nach der Behebung grün
  - Prüfung: standard · Komponententest · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
