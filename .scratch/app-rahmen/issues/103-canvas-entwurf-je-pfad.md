---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 103: Canvas-Entwürfe überstehen den Tab-Wechsel

**What to build:** Ein ungespeicherter Canvas-Entwurf wird je Pfad gehalten wie ein Markdown-Entwurf, so dass er den Wechsel zwischen Workspace-Tabs ohne Rückfrage übersteht und auch ein fehlgeschlagenes Speichern beim Wechsel nichts verliert.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offen aus 94 (Kriterium „Entwurf in Datei oder Canvas“). Markdown hält seinen Entwurf je Pfad (`stores/editing.ts`, `adoptParked`), der Canvas nicht. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Ein ungespeicherter Canvas-Entwurf ist nach dem Wechsel in einen anderen Tab und zurück unverändert da, ohne Rückfrage
  - Prüfung: standard · Komponententest · studio
- [ ] Schlägt das Speichern fehl, bleibt der Entwurf erhalten und das Schließen des Tabs fragt
  - Prüfung: standard · Unit-Test mit Fake · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
