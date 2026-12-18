---
stage: verify
---

# 19: Stashes nur mit bestätigter Identität verwenden

**What to build:** Stashes nur mit bestätigter Identität verwenden.

**Type:** task

**Status:** claimed

P0-B · Freigabeprüfung nach PR #34 und #56 · Ausgangsstand `a59cd3420`

## Befund

Ein neuer Eintrag B vor dem ausgewählten A verschiebt dessen Position. Der frühere Drop entfernte B.

## Abnahmekriterien

- [x] Alte IPC-Aufträge zum Entfernen und Pop erreichen Git nicht. Beide Aktionen sind als gesperrt erklärt.
- [x] Vorschau und Apply verwenden das angezeigte Objekt ohne Ersetzungen. Eine verschobene Auswahl wird bei der erneuten Listenprüfung abgewiesen. Auch bei doppelten Einträgen ist keine Entfernung möglich.
- [x] Ein zweiter Git-Prozess und ein weiterer Worktree können keine Anwendung des falschen Inhalts auslösen. Wechsel-Stash und Fehlversuche erhalten die Einträge.

## Comments

[Prüfpfad](../../../tests/unit/main/app/stash-identity.test.ts). [Verbindlicher Prüfumfang](../specs/freigabe-plan.md).

15.12.2026 · Gemeinsame Prüfung, erster Lauf von `npm run check` während paralleler Änderungen, Exit 1 bei `format:check`.

```text
src/main/adapters/git-cli/git-cli.ts
src/main/git/git-actions.ts
src/main/ports/git-cli.ts
tests/unit/main/git/git-actions.test.ts
Format issues found in above 4 files. Run without `--check` to fix.
```

Danach neu formatiert. [Gemeinsames Prüfprotokoll mit Erstläufen und Grenzen](../specs/freigabe-wellen-1-4.md).

15.12.2026 · Zweiter gemeinsamer Lauf von `npm run check` bei ESLint abgebrochen (Exit 1).

```text
src/main/ipc/routes/git-writer.ts:18:18  error  entryPath() und absolutePath() nur an den Rändern  no-restricted-syntax
src/renderer/src/components/frame/EnvironmentView.vue:472:1  error  File has too many lines (402). Maximum allowed is 400  max-lines
```

Zwei während der Nachprüfung überholte Läufe im Lint-Schritt beendet (Exit −1). Auf `96d476a59` bestanden anschließend `npm run check`, alle drei Änderungsvergleiche, beide Browser und die Windows-Electron-Stufen. Zur gemeinsamen Prüfung, keine automatische Schließung. [Befunde, Gegenproben und Grenzen](../specs/freigabe-wellen-1-4.md).
