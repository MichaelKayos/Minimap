---
stage: verify
---

# 19: Projektinhalte und Board verknüpfen

**What to build:** Verknüpfe Seiten mit Feature und Ticket und übergib ausgewählte Projektinhalte als Kopie über den geprüften Dateipfad. Schreibaktionen folgen in 38.

**Type:** task

**Blocked by:** 18

**Status:** needs-triage

Plan: [Q44, Q66, E3, Q81](../specs/entscheidungen.md) · [Auftrag 19](../specs/uebergabe.md#auftrag-19) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Automatische und manuelle Verknüpfungen erscheinen an Feature und Ticket.
- [x] Dokumente, Ticket, CSV, JSON, Diff, Bild, Recherche und Agentenantwort gelangen als ausgewählte Kopie in die Seite.
- [x] Die ursprünglichen Dateien bleiben unverändert. Ohne freigegebene Kopie hat der Gast keinen Zugriff.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `tests/unit/renderer/src/interactions/board-links.node.test.ts:60/69` und `InteractionLinks.test.ts:61/71/91` (automatisch über die Session, auch nach `/bg`, und von Hand), Speicher `manual-links.test.ts`; K2 `src/shared/interactions/project-content.ts` mit den acht Arten aus Q66 (`project-content.test.ts:24/62`), in die Seite über `minimap.file` (`file-grants.test.ts:172`); K3 `interaction-file-copies.test.ts:58` (Ticket im Projekt unverändert) und `file-grants.test.ts:219` (ohne, abgelehnt, widerrufen kein Inhalt). Entscheidungen: Diff, Recherche und Agentenantwort müssen als Datei im Arbeitsordner des Laufs vorliegen; die App erzeugt sie nicht. Eine zu große oder nicht lesbare Kopie nennt der Seite ihren Grund statt `not-granted` (B34, bb022af34). Kopien kommen aus dem Arbeitsordner des Laufs (Worktree, `file-grants.test.ts:240`). Endstand siehe unten.

Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
