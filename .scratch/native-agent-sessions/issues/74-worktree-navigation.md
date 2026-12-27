---
stage: build
---

# 74: M15 · Worktrees in die Arbeitsstände-Navigation übernehmen

**What to build:** Den bisherigen Ribbon-Eintrag Worktrees durch den gemeinsamen Bereich Arbeitsstände ersetzen. Die vorhandene Worktree-Liste einschließlich Hauptordner und aller Zugänge bleibt erreichbar.

**Type:** task

**Blocked by:** 53

**Status:** ready-for-agent

## Abnahmekriterien

- [x] In beiden Ribbon-Breiten und Sprachen erscheint nur der gemeinsame Einstieg „Arbeitsstände“ beziehungsweise „Work Contexts“. Positionen und Kurzbefehle der übrigen Bereiche bleiben stabil.
- [x] Im gemeinsamen linken Bereich sind Hauptordner und Worktrees auch ohne Arbeitsstände erreichbar. Bestehende Gruppierung, Zustandswörter, Zähler, Fokus, aktive und aktuelle Zeile, Ticketfortschritt und Session-Einstiege erhalten.
- [x] Gespeicherte Wahl `worktrees`, Befehl `go-worktrees`, Suchtreffer, Menü und frühere Direkteinstiege öffnen die Worktree-Gruppe unter Arbeitsstände mit richtigem Fokus. Ein alter gespeicherter Wert führt nicht zu einer leeren Seite. Kein zweiter Ribbon-Eintrag oder doppelter Suchtreffer.
- [ ] Bei leerem Bestand, fehlendem Repository, fehlender Arbeitskopie und schmalem Fenster bleiben lokale Arbeitsstände erreichbar. Such- und Zustandsfilter verlieren keinen Worktree dauerhaft.
- [ ] Bestehende Git-, Session-, Terminal-, Studio- und Workflow-Wege mit den bisherigen Komponenten testen. Der rechte Bereich bleibt gemeinsam und behält seinen vorherigen Inhalt beim Öffnen einer Arbeitskopie.

## Comments

Welle 2 · [D46](../specs/m15-entscheidungen.md) · [Navigation und Migration](../../../docs/adr/0032-arbeitsstaende-und-worktrees.md) · [Weg 02](../prototype/m15/clickdummy.html#2). Vor der Prüfspalte gelten die [gemeinsamen Prüfschritte](../specs/m15-plan.md).

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 5 (76e5171a3, 48cd4e535, 84e8fff8c), Prüfung am Ende. Der Bereich „worktrees“ ist im Ribbon in Arbeitsstände aufgegangen; gespeicherte Werte und `go-worktrees` führen in die Gruppe. Der Arbeitsstandfilter lässt Worktrees unberührt. Höhenbegrenzung und schmale Schublade nur live belegbar.

18.12.2026 · Gesamtprüfung: Nacharbeit: 4d4f7c3ab (Suchtreffer eines Worktrees fokussiert seine Zeile, S-05, `use-environment-search-sources.test.ts`), 3f24f64d6 (Rückweg der Worktree-Ansicht im Bereich Arbeitsstände). Offen: 74.4, schmales Fenster und Höhenbegrenzung ohne Test (nur live). 74.5, Wege Git, Session, Terminal, Studio und Workflow nur über wiederverwendete Komponenten, keine E2E. Von Hand: Job 08 und schmale Schublade. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
