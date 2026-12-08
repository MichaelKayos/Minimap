---
stage: verify
---

# 47: Glossar kennt „Bereich“ und „Spalte“ nicht

**What to build:** `docs/agents/issue-tracker.md` nennt die Ordner unter `.scratch/` „areas“, `GLOSSARY.md` kennt nur „Feature“, und `CLAUDE.md` sagt beides.

**Type:** task

**Status:** ready-for-agent

## Hintergrund

`docs/agents/issue-tracker.md` nennt die Ordner unter `.scratch/` „areas“, `GLOSSARY.md` kennt nur „Feature“, und `CLAUDE.md` sagt beides. Für die Spalten des Boards, die Prüfspalte und `sessionTarget`, von denen das Schließen der Tickets abhängt, gibt es keinen Eintrag.

## Ziel

Der Eintrag **Feature** sagt, dass in diesem Repo jedes Feature ein Bereich ist. Ein neuer Eintrag **Spalte** sagt: stabile `id`, die Spalten zwischen `sessionTarget` und der geschlossenen Spalte sind Prüfspalten; _Avoid_: Lane, Stage (im Text).

## Abnahmekriterien

- [x] Beide Einträge stehen in `GLOSSARY.md`.
- [x] `CLAUDE.md` und `issue-tracker.md` nutzen die Wörter wie dort.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: Typ `task` statt `bug` (Doku, kein Verhalten). Beim Angleichen beachten: `CLAUDE.md` nennt „seven product areas“, `issue-tracker.md` sagt aber, die Liste und Zahl der Bereiche nicht anderswo zu wiederholen; die Zahl fällt dabei weg.
- Umgesetzt 2026-12-08: **Feature** sagt jetzt, dass in diesem Repo jedes Feature ein **Bereich** (_English_: area) ist, Pläne unter `specs/` liegen und keine eigenen Features sind; _Avoid_ nennt „Bereich“ in anderem Sinn, wegen *Fenster-Bereich*. Neuer Eintrag **Spalte** nach **Workflow-Board**: stabile `id` als `stage`, `mapping`, Zielspalte (`sessionTarget`, `target`), **Prüfspalte** zwischen Zielspalte und geschlossener Spalte, ohne Prüfspalte schließt die umsetzende Session selbst; _Avoid_: Lane, Stage, Phase; _English_: column, review column.
- `CLAUDE.md` und `issue-tracker.md` bleiben englisch und nennen die Wörter des Glossars an der ersten Stelle (_Bereich_, _Prüfspalte_). Die Zahl der Bereiche stand auf diesem Branch nicht mehr in `CLAUDE.md`; nichts zu entfernen.

