---
stage: verify
---

# 21: Den bestätigten Baum auch in der Git-Leiste bewahren

**What to build:** Den bestätigten Baum auch in der Git-Leiste bewahren.

**Type:** task

**Blocked by:** 22, 23

**Status:** claimed

P1-B · Freigabeprüfung nach PR #34 und #56 · Ausgangsstand `a59cd3420`

## Befund

Eine nachträglich vorgemerkte Datei B erschien zusammen mit der ursprünglich ausgewählten Datei A im Commit.

## Abnahmekriterien

- [x] Der vorgemerkte Baum, die Arbeitskopie, der Branch und der Elternstand sind gebunden. Späte Vormerkungen gelangen nicht in den Commit.
- [x] Projektvorgaben bleiben wirksam. Nicht unterstützte Vorgänge einschließlich Amend und kombiniertem Commit mit Push sind gesperrt und erklärt.
- [x] Verlorene Antworten erzeugen keine Wiederholung. Echte Git-Proben kontrollieren Referenzen und Index.

## Comments

[Prüfpfad](../../../tests/unit/main/app/git-commit-protection.test.ts). [Verbindlicher Prüfumfang](../specs/freigabe-plan.md).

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
