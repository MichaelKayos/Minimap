---
stage: verify
---
# 74: Unbeaufsichtigter Agentenschritt im Worktree des Pull Requests

**What to build:** Ein eingeschalteter Autopilot startet seine Session ohne Klick im Worktree des Pull Requests, nur mit den freigegebenen Rechten.

**Type:** task

**Blocked by:** 72

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Fehlt der Worktree, legt Minimap ihn vom Branch des Pull Requests an; ein vorhandener mit fremden Änderungen bleibt unberührt.
  - Prüfung: review · Unit-Test · manual
- [x] Je Pull Request arbeitet höchstens ein schreibender Lauf; ein von anderen beanspruchter startet nichts.
  - Prüfung: review · Unit-Test · manual
- [x] Die Session hat nur die beim Einschalten gezeigten Rechte. `gh pr merge` und das Merge-Werkzeug von GitHub sind gesperrt, andere Wege untersagen die Aufträge der Vorlagen.
  - Prüfung: review · Unit-Test · manual
- [x] Ausschalten startet nichts Neues und lässt laufende Sessions bestehen.
  - Prüfung: standard · Unit-Test · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

23.12.2026 · Gebaut, Prüfung am Ende. Ein Lauf durch ein Ereignis arbeitet unbeaufsichtigt im Worktree des Pull Requests; wann ein Ereignis startet, wartet oder verfällt, steht in `docs/workflows.md` („Unbeaufsichtigter Lauf an einem Pull Request“). Belegt durch Unit-Tests mit Ersatz für GitHub und Session, der Worktree mit echtem Git in Wegwerf-Repositories. Offen: die Prüfung an einem echten Pull Request in der laufenden App (`manual` bei jedem Kriterium); ein lokaler Branch kann älter sein als der Pull Request, weil Minimap hier nichts holt; die Verweigerung des Merges ist eine Befehlsliste und kein vollständiger Schutz.

23.12.2026 · Nacharbeit: Vor dem ersten Schritt holt Minimap den Branch des Pull Requests und spult ihn vor, wenn er zurückliegt, nie in einem Worktree des Nutzers; damit ist der offene Punkt „lokaler Branch kann älter sein“ erledigt. Zurück, auseinandergelaufen, nicht zu holen und ein gesperrtes Flag in den eigenen Argumenten haben je einen eigenen Grund. Belegt mit echtem Git und einem lokalen Bare-Repository als `origin`. Offen für 77: Ist der Branch nach dem Merge auf GitHub gelöscht, scheitert das Holen (`fetch-failed`), auch beim Wiederholen.

24.12.2026 · Echter Lauf an Pull Request 349: Ohne Worktree legte Minimap ihn vom geholten Stand des Pull Requests an. Einen vorhandenen, den es nicht selbst angelegt hatte, ließ es unberührt und meldete „Der Branch liegt in deinem Worktree hinter GitHub zurück“.

25.12.2026 · Das Kriterium zum Merge ist mit dem Nutzer eingegrenzt. Vorher hieß es „kann nicht mergen“. Gesperrt sind nur zwei Wege; `gh api` oder ein Push auf den Zielbranch blieben technisch möglich, und weitere Sperren einzelner Befehle ließen sich ebenso umgehen. Den sicheren Schutz geben die Regeln des Zielbranches auf GitHub.

25.12.2026 · Fertig zur Prüfung. Die Einschränkung auf die Vorlagen im Kriterium kam nach der Durchsicht dazu und ist nicht einzeln mit dem Nutzer besprochen: Das Verbot im Auftrag gilt für die drei Vorlagen; ein eigener Autopilot sendet nur den Text des Nutzers. „Höchstens ein schreibender Lauf“ gilt für Starts durch Ereignisse, ein Start von Hand braucht keinen Anspruch. Im Betrieb muss der geöffnete Ordner der Hauptordner des Repos sein; ist er selbst ein Worktree, steht das jetzt als eigener Grund da (`871a779e9`). Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
