---
stage: verify
---

# 12: Seltener neu lesen

**What to build:** Der Wächter liest nur, wenn er an ist oder ein Dialog offen ist, und nur bei echter Änderung von Liste, Status oder Ort einer Session.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q47.

## Abnahmekriterien

- [x] Ausgeschaltet und ohne offenen Dialog liest der Wächter nicht.
- [x] Ein Transkript-Zuwachs ohne Änderung von Liste, Status oder Ort löst kein Lesen aus.
- [x] Unit-Tests.

## Comments

**2026-12-11, gebaut** (parallel mit 13): Commits `a5ba2b85`, `d51838e5`, `487a05fb`, `a5d8c8e1`, `34f678b2`. Auf `feature/always-on-agents` nach dem Merge beider: Fake-E2E 184 bestanden; `quality:change -- --base 3a6a769d` ohne neue Befunde; `npm run check` mit 8143 von 8144 Tests grün, ein Timeout in `workflow.test.ts` unter Last (einzeln 60/60 grün), danach Build, Budget und quality (27/27) einzeln grün.
