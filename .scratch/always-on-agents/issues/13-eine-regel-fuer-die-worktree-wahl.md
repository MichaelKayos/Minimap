---
stage: verify
---

# 13: Eine Regel für die Worktree-Wahl

**What to build:** Dialog „Session starten“ und Autopilot wählen den Worktree eines Tickets nach derselben Regel.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q48.

## Abnahmekriterien

- [x] Eine geteilte reine Funktion: vorhandener Ordner zuerst, dann der neueste.
- [x] `preselectWorktree` und `ticketWorktreeAmong` nutzen sie.
- [x] Unit-Tests.

## Comments

**2026-12-11, gebaut** (parallel mit 12): Commit `219fb82f`. Auf `feature/always-on-agents` nach dem Merge beider: Fake-E2E 184 bestanden; `quality:change -- --base 3a6a769d` ohne neue Befunde; `npm run check` mit 8143 von 8144 Tests grün, ein Timeout in `workflow.test.ts` unter Last (einzeln 60/60 grün), danach Build, Budget und quality (27/27) einzeln grün.
