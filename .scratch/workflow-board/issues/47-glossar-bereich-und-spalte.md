# 47: Glossar kennt „Bereich“ und „Spalte“ nicht

**What to build:** `docs/agents/issue-tracker.md` nennt die Ordner unter `.scratch/` „areas“, `GLOSSARY.md` kennt nur „Feature“, und `CLAUDE.md` sagt beides.

**Type:** bug

**Status:** needs-triage

## Was passiert

`docs/agents/issue-tracker.md` nennt die Ordner unter `.scratch/` „areas“, `GLOSSARY.md` kennt nur „Feature“, und `CLAUDE.md` sagt beides. Für die Spalten des Boards, die Prüfspalte und `sessionTarget`, von denen das Schließen der Tickets abhängt, gibt es keinen Eintrag.

## Was passieren sollte

Der Eintrag **Feature** sagt, dass in diesem Repo jedes Feature ein Bereich ist. Ein neuer Eintrag **Spalte** sagt: stabile `id`, die Spalten zwischen `sessionTarget` und der geschlossenen Spalte sind Prüfspalten; _Avoid_: Lane, Stage (im Text).

## Abnahmekriterien

- [ ] Beide Einträge stehen in `GLOSSARY.md`.
- [ ] `CLAUDE.md` und `issue-tracker.md` nutzen die Wörter wie dort.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
