# 04: PRs an Branch und Worktree finden

**What to build:** Vorhandene und fremde Worktrees über ihren aktuellen Branch zuordnen und fehlende Verknüpfungen reparieren.

**Type:** task

**Blocked by:** 03

**Status:** needs-triage

## Abnahmekriterien

- [ ] Branchwechsel zeigt den passenden PR, ohne den bisherigen umzuhängen. Ein fehlender Branch und ein fehlender Worktree sind unterscheidbar.
- [ ] Ein PR bleibt nach Aufräumen lesbar. Wiederherstellung und erneute Zuordnung erfordern eine eindeutige Auswahl.
- [ ] Ein Worktree ohne Branch erhält einen Hinweis. Das erneute Öffnen eines geschlossenen PRs berücksichtigt aktive Konkurrenten.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).
