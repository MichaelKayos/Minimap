# 24: Zustände ergänzen, Wortwahl „offene Änderungen“

**What to build:** Der Zustand eines Worktrees sagt auch, ob sein Ticket erledigt ist (Q17) und ob die Basis weitergelaufen ist; „ungespeicherte Änderungen“ heißt „offene Änderungen“; bei „fehlt“ bietet die Ansicht den nächsten Schritt.

**Type:** task

**Blocked by:** 09, 11

**Status:** ready-for-agent

Priorität P2/P3, aus dem UX-Review vom 11. Dezember 2026 (Befunde 9, 10, 17, 21).

## Was passiert

- `WorktreeState` kennt nur clean, dirty, ahead, merged, missing (`src/shared/git/worktrees.ts`); Q17 („Ticket erledigt, Commits nicht zusammengeführt“ als Zustand) ist nicht gebaut. Notiz G08 (Basis weitergelaufen) ebenfalls nicht.
- „ungespeicherte Änderungen“ (`src/shared/i18n/de/environment.ts`, `sessionDialogs.ts`, `GLOSSARY.md`) klingt in einer App mit Dateieditor nach nicht gespeicherten Dateien.
- Bei „fehlt“ sind im Kopf der Ansicht nur gesperrte Knöpfe; „Eintrag entfernen …“ gibt es nur im Menü und nicht bei fremd gesperrten Einträgen.

## Entscheidungen (Interview 2026-12-11)

- Das Wort heißt „offene Änderungen“ (en bleibt “uncommitted changes”), überall: Reiter, Kopf, Dialoge, Glossar.

## Entwurf

- Zustand „Ticket erledigt · 3 Commits voraus“ / “Ticket done · 3 commits ahead”; „Zusammenführen …“ dann hervorgehoben.
- Zustandsteil „Basis 4 neuer“ / “base 4 ahead” neben „n Commits voraus“ (`rev-list --count <branch>..<basis>`, schon erlaubt).
- „Eintrag entfernen …“ im Kopf der Ansicht bei „fehlt“; bei fremder Sperre der Zustand „fehlt · fremd gesperrt“ / “missing · locked elsewhere”.

## Abnahmekriterien

- [ ] Ein Worktree, dessen Ticket im Board geschlossen ist und der Commits voraus hat, zeigt „Ticket erledigt · n Commits voraus“.
- [ ] Ist die Basis seit der Abzweigung weitergelaufen, steht „Basis n neuer“ im Zustand.
- [ ] „ungespeicherte Änderungen“ kommt in Katalog und Glossar nicht mehr vor; überall steht „offene Änderungen“.
- [ ] Bei „fehlt“ bietet der Kopf „Eintrag entfernen …“, bei fremder Sperre steht „fehlt · fremd gesperrt“.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
