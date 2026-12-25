---
stage: verify
---

# 102: Leichte Prüfung vor dem Push

**What to build:** `npm run check:push` prüft in der Vorgabe nur Format, oxlint, ESLint für Geändertes und die vier Regeltests; `-- --voll` prüft alles wie bisher.

**Type:** task

**Blocked by:** 101

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md) · Entscheidungen 5

**Anforderungen:** A7, A8

Baut auf infrastructure/31 auf (PR 332).

## Abnahmekriterien

- [x] Die Vorgabe startet weder Typprüfung, `quality:static` noch Build
  - Prüfung: standard · Test von `checkPushLanes` · manual
  - Beleg: test · `tests/unit/scripts/check-push.test.ts` · testarchitektur/102
- [x] `-- --voll` startet alle bisherigen Schritte
  - Prüfung: standard · derselbe Test · manual
  - Beleg: test · `tests/unit/scripts/check-push.test.ts`; `npm run check:push -- --voll` · testarchitektur/102
- [x] Der zweite leichte Lauf dauert auf einem Rechner ohne andere Last höchstens 60 s
  - Prüfung: standard · Messung unter Comments · manual
  - Beleg: befehl · `npm run check:push` zweimal: 54,0 s und 52,2 s, bei rund 70 % Last anderer Sessions · testarchitektur/102
- [x] `AGENTS.md` und die Skills verlangen vor dem Push die leichte Prüfung
  - Prüfung: review · keine Stelle verlangt die volle · manual
  - Beleg: review · `git grep "check:push"` über Regeln, Skills und Doku: überall die Vorgabe · testarchitektur/102

## Comments

**Umgesetzt (23.12.2026):** Die Vorgabe fährt Format, oxlint, ESLint für Geändertes und die vier Regeltests, die Regeltests jetzt neben ESLint. In der Warteschlange meldet sie 5 GB und ein Viertel der Kerne an, `--voll` 10 GB und 60 %. Typfehler und Befunde aus `quality:static` fallen damit ohne `--voll` erst im ersten Tor der CI auf, wenn `check:fast` und `quality:change` nicht vorher liefen.
