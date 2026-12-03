# 02: CI bei Push und Pull Request (Arbeitspaket 0.1)

**What to build:** Typprüfung und Unit-Tests laufen auf `macos-15` und `windows-2025` bei jedem Push. E2E läuft bei Pull Requests gegen `main` und weiter von Hand. Heute startet CI nur über `workflow_dispatch` (Befund E1 im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.1.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Typprüfung und Unit-Tests laufen bei jedem Push auf `macos-15` und `windows-2025`
- [ ] E2E läuft bei Pull Requests gegen `main` und lässt sich weiter von Hand starten
- [ ] Ein Pull Request mit einem Typfehler wird rot

## Comments
