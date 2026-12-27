# 26: WebKit-Ausfall im nativen Git-Dialog eingrenzen

**What to build:** WebKit-Ausfall im nativen Git-Dialog eingrenzen.

**Type:** task

**Status:** claimed

ENG-02 · Freigabeprüfung nach PR #34 und #56 · Ausgangsstand `a59cd3420`

## Befund

Der gehostete Browserlauf wartete in native-git.web.mjs bei 1100 Pixeln auf die Aktion zum Vormerken einer Datei.

## Abnahmekriterien

- [x] Sichtbarkeit und Bedienbarkeit werden explizit geprüft. Der CI-Lauf behält die Spur eines Fehlers bei.
- [x] Beide Breiten in beiden Browsern bestehen ohne abgeschwächte Zusicherungen.
- [ ] Ein vollständiger gehosteter Lauf bestätigt das Ergebnis.

## Comments

[Prüfpfad](../../../tests/web/native-git.web.mjs). [Verbindlicher Prüfumfang](../specs/freigabe-plan.md).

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

Zwei während der Nachprüfung überholte Läufe im Lint-Schritt beendet (Exit −1). Auf `96d476a59` bestanden anschließend `npm run check`, alle drei Änderungsvergleiche, beide Browser und die Windows-Electron-Stufen. Der gehostete WebKit-Nachweis steht aus. Die ursprüngliche Ursache ist lokal nicht eindeutig nachvollziehbar. [Befunde, Gegenproben und Grenzen](../specs/freigabe-wellen-1-4.md).
