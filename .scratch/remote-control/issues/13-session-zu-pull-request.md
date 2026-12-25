---
stage: verify
---

# 13: Session zu einem Pull Request

**What to build:** Ein Pull Request zeigt auf dem Handy seine laufenden Sessions, und von dort beginnt eine neue in seinem Worktree.

**Type:** task

**Blocked by:** 10, 12

**Status:** ready-for-agent

Plan: [Ausbau](../specs/ausbau.md) · Entscheidungen 4, 5

**Anforderungen:** A2, A3

## Hinweise zum Bau

- Zugehörigkeit: ID in `pr.sessions` (auch `replaces`) oder Arbeitsordner im Worktree des Pull Requests.

## Abnahmekriterien

- [x] Laufende Sessions des Pull Requests stehen dort und öffnen sich mit einem Tipp.
  - Prüfung: standard · Test mit verknüpfter Session und Session im Worktree · studio
  - Beleg: test · tests/unit/main/remote-control/pull-sessions.test.ts („sind die verknüpften, auch unter einer früheren ID, und die im Worktree, sonst keine“) · 19248692c
  - Beleg: test · tests/unit/renderer/src/phone/PullSessions.test.ts („stehen mit Status und Ort beim Pull Request; ein Tipp öffnet sie, Zurück führt zu ihm“) · 19248692c
- [x] Eine neue Session startet im Worktree des Pull Requests und ist mit ihm verknüpft.
  - Prüfung: standard · Test · manual
  - Beleg: test · tests/unit/main/remote-control/pull-sessions.test.ts („beginnt im Worktree des Pull Requests und verknüpft die Session mit ihm“) · 19248692c
- [x] Gibt es keinen Worktree, steht das da; das Handy legt für einen fremden Branch keinen an.
  - Prüfung: standard · Test · manual
  - Beleg: test · tests/unit/renderer/src/phone/PullSessions.test.ts („fehlt ohne Worktree, und das steht da“) · 19248692c
  - Beleg: test · tests/unit/main/remote-control/pull-sessions.test.ts („ohne Worktree zu seinem Branch“) · 19248692c

## Comments

- Gebaut in Welle 6 (869a312e0, 1db72822b, 9ae9af78c, 5b7e92d42, 55c60f3a0), Prüfung am Ende. Von Hand offen: ein Start im Worktree eines Pull Requests in der echten App.
- 2026-12-24: Kriterien belegt auf `19248692c`, volle Prüfung grün (Lauf 51623072847). Von Hand offen: ein Start im Worktree eines Pull Requests in der App.
