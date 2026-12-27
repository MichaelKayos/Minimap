---
stage: verify
---

# 24: Remote-Löschung ohne sichere Zielprüfung verweigern

**What to build:** Remote-Löschung ohne sichere Zielprüfung verweigern.

**Type:** task

**Blocked by:** 22, 23

**Status:** claimed

P1-C · Freigabeprüfung nach PR #34 und #56 · Ausgangsstand `a59cd3420`

## Befund

Fehlendes origin/HEAD ermöglichte einen Löschauftrag für origin/main. Ein Abgleich der Spitzen-ID allein schützt bei gleichzeitigem Wechsel des Standardbranches nicht.

## Abnahmekriterien

- [x] Keine Löschung über Oberfläche oder alten IPC-Auftrag. Auch ein scheinbar bekanntes Ziel erreicht keinen Push zur Löschung.
- [x] Die Einschränkung ist in beiden Sprachen erklärt. Fetch und Auschecken bleiben möglich.

- [x] Kein impliziter Löschauftrag aus der Push-Konfiguration. Der nicht gebundene Force Push bleibt gesperrt.

## Comments

[Prüfpfad](../../../tests/unit/renderer/src/components/git-bar/GitRemoteBranchesPane.test.ts). [Verbindlicher Prüfumfang](../specs/freigabe-plan.md).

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
