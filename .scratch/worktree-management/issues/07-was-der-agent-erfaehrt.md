---
stage: build
---

# 07: Was der Agent über seinen Worktree erfährt

**What to build:** Eine Session im Worktree bekommt Umgebungsvariablen (Name, Branch, Basis, Port-Block) und einen kurzen, sichtbaren Absatz am Ende der ersten Nachricht; Vorlagen bekommen die Platzhalter `{{worktree}}`, `{{branch}}`, `{{base}}`.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Vorbereitung“.

## Abnahmekriterien

- [ ] Vorbereitung und `claude`-Prozess bekommen `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE` und `MINIMAP_PORT_BASE`; jeder Worktree hat einen eigenen Block von 10 Ports, der sich nicht mit einem anderen überschneidet.
- [ ] Bei einem Start im Worktree hängt Minimap einen festen Absatz an die erste Nachricht: Worktree, Branch, Basis, „committe auf diesem Branch, merge nicht selbst“, Pfad des Tickets im Worktree. Er steht in der Vorschau und ist dort bearbeitbar.
- [ ] Platzhalter `{{worktree}}`, `{{branch}}`, `{{base}}` in Vorlagen; ohne Worktree werden sie leer.
- [ ] Format der Platzhalter in `docs/agents/issue-tracker.md` ergänzt.
- [ ] Unit-Tests für Absatz, Platzhalter und Vergabe der Port-Blöcke.

## Comments

**2026-12-10:** Gebaut in Welle 2 (Commits `8c477369`..`82a15e11`), Prüfung am Ende. Unbewiesen: ob die Variablen eine mit `claude --bg` gestartete Session erreichen (Hintergrunddienst); Schnellstarts ohne Nachricht bekommen keinen Absatz.
