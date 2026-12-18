# 27: Den gemeinsamen Kandidaten nach den Korrekturen unabhängig prüfen

**What to build:** Den gemeinsamen Kandidaten nach den Korrekturen unabhängig prüfen.

**Type:** research

**Blocked by:** 04, 19, 20, 21, 22, 23, 24, 25, 26

**Status:** claimed

QA-01 · Freigabeprüfung nach PR #34 und #56 · Ausgangsstand `a59cd3420`

## Befund

Die erste unabhängige Freigabeprüfung nach PR #34 und #56 ergab NO-GO.

## Abnahmekriterien

- [x] Unabhängige Nachprüfung aller Verlust- und Parallelitätsfälle einschließlich Übergängen mit dokumentierter SHA.
- [ ] Vollständige lokale und gehostete Prüfläufe auf dem Kandidaten einschließlich der erforderlichen Plattformen.
- [x] Getrennte Entscheidungen über Integration und Veröffentlichung, einschließlich Nachweisgrenzen.

## Comments

[Prüfpfad](../../../.scratch/integrationsreview/specs/stabilisierung-review.md). [Verbindlicher Prüfumfang](../specs/freigabe-plan.md).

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

Zwei während der Nachprüfung überholte Läufe im Lint-Schritt beendet (Exit −1). Auf `96d476a59` bestanden anschließend `npm run check`, alle drei Änderungsvergleiche, beide Browser und die Windows-Electron-Stufen. NO-GO für eine Veröffentlichung. Gehostete Prüfungen, weitere Betriebssysteme, Paket-, Geräte- und Kontonachweise stehen aus. [Befunde, Gegenproben und Grenzen](../specs/freigabe-wellen-1-4.md).
