# 20: „nicht vorbereitet“ als Zustand; zusammengeführte nicht mehr vorwählen

**What to build:** Ein Worktree, dessen Vorbereitung übersprungen wurde, scheiterte oder abgebrochen wurde, zeigt das als Zustand und lässt sich nachträglich vorbereiten; die Vorauswahl greift keinen zusammengeführten Worktree.

**Type:** task

**Blocked by:** 05, 06

**Status:** ready-for-agent

Priorität P1, aus dem UX-Review vom 11. Dezember 2026 (Befunde 5 und 14).

## Was passiert

- Nach „Abbrechen“, „Ohne Vorbereitung starten“ oder „Trotzdem starten“ bleibt der Worktree. Der nächste Start am selben Ticket wählt ihn vor (`src/shared/git/worktree-preselect.ts`), und ein Start in einem vorhandenen Worktree bereitet nie vor (`src/main/sessions/new-session.ts`). Der Agent arbeitet ohne Abhängigkeiten oder `.env`; weder Reiter noch Kopf noch Dialog zeigen es.
- `newestOf` überspringt nur „fehlt“: Eine Review-Session an einem Ticket landet im schon zusammengeführten Worktree und sperrt danach wieder sein Aufräumen. Ein Worktree vom Autopiloten oder von jemand anderem schaltet den Schalter des Tickets still ein.

## Entwurf

- Im Gedächtnis der Worktrees je Worktree merken, ob die Vorbereitung lief. Zustand „nicht vorbereitet“ / “not prepared” im Reiter und im Kopf der Ansicht.
- Aktion „Vorbereiten“ / “Prepare” im ⋯-Menü und im Kopf: dieselben Schritte wie beim Anlegen, mit der Zustimmung aus Q34.
- Vorauswahl ohne `merged`.
- Der Schalter bzw. das Kästchen nennt bei vorgewähltem Worktree dessen Zustand: „⑂ 07-slug · 2 Commits voraus“ / “⑂ 07-slug · 2 commits ahead”.

## Entscheidungen (Interview 2026-12-11)

- Abgebrochene, übersprungene und gescheiterte Vorbereitung ergeben gleichermaßen „nicht vorbereitet“; „Vorbereiten“ holt sie nach (Ticket 19).

## Abnahmekriterien

- [ ] Ein Worktree ohne gelaufene Vorbereitung zeigt „nicht vorbereitet“ im Reiter und im Kopf.
- [ ] „Vorbereiten“ führt die Vorbereitung nachträglich aus, mit Zustimmung nach Q34; danach verschwindet der Zustand.
- [ ] Ein zusammengeführter Worktree wird nicht vorgewählt.
- [ ] Ein vorgewählter Worktree nennt seinen Zustand am Einstieg.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
