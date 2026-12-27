---
stage: verify
---

# 20: Schreiber vor Git-Aktionen an der Arbeitskopie abgleichen

**What to build:** Schreiber vor Git-Aktionen an der Arbeitskopie abgleichen.

**Type:** task

**Blocked by:** 22, 23

**Status:** claimed

P1-A · Freigabeprüfung nach PR #34 und #56 · Ausgangsstand `a59cd3420`

## Befund

Der native Schreiber blockierte einen Workflow. Die Git-Leiste wechselte trotzdem den Branch. Fehlende Auskunft galt als leer.

## Abnahmekriterien

- [x] Die Vorschau unterscheidet unbekannte Belegung und leere Liste. Main prüft die tatsächliche Belegung vor der Wirkung.
- [x] Nur eine teilbare, benannte Belegung erlaubt einmalige Zustimmung. Neue Schreiber, Abbruch und Wiederanlauf entwerten sie.
- [x] Automatik übernimmt keine Ausnahme. Git schützt den Ordner bis zum Ende auch in Gegenrichtung.

## Comments

[Prüfpfad](../../../tests/unit/main/app/git-writer.test.ts). [Verbindlicher Prüfumfang](../specs/freigabe-plan.md).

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
