---
stage: verify
---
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

- [x] Ein Worktree, dessen Ticket im Board geschlossen ist und der Commits voraus hat, zeigt „Ticket erledigt · n Commits voraus“.
- [x] Ist die Basis seit der Abzweigung weitergelaufen, steht „Basis n neuer“ im Zustand.
- [x] „ungespeicherte Änderungen“ kommt in Katalog und Glossar nicht mehr vor; überall steht „offene Änderungen“.
- [x] Bei „fehlt“ bietet der Kopf „Eintrag entfernen …“, bei fremder Sperre steht „fehlt · fremd gesperrt“.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
- 2026-12-11, gebaut in Welle 2, Prüfung am Ende. Commits 7f6d01a3, ed6e70d9, 4799246d, 380b8028, 2ba719c3, 2e104c3d, 6f75f57c, f281e1a9. „offene Änderungen“ gilt für die Bedeutung aus Git (Zustand, Warnung im Dialog „Neue Session“, Glossar, Spec); die Texte des Editors (`files.ts`, `dialogs.ts` „Ungespeicherte Änderungen darin gehen beim Schließen verloren“) meinen wirklich nicht gespeicherte Dateien und bleiben, ADR 0016 als Aufzeichnung ebenso. „Basis n neuer“ zählt der Beobachter (`rev-list --count <branch>..<basis>`, gemerkt wie die Zahl voraus), nur bei sauber, offenen Änderungen und Commits voraus. Die Ansicht zeigt darunter weiter „n Commits zurück“ aus Ticket 16. „Zusammenführen …“ ist bei erledigtem Ticket hervorgehoben, aber ohne Primärfläche: In der Tabellenansicht ist „Neue Session“ schon der eine Primärknopf.

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
