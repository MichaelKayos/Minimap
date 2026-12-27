---
stage: verify
---

# 09: Fehler von Anfragen: protokolliert, mit Grund als Daten, übersetzt an einer Stelle

**Früher:** `technik/164`

**What to build:** Fehler von Anfragen: protokolliert, mit Grund als Daten, übersetzt an einer Stelle.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.5. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.5 und 5.4. **Was:** Der Router protokolliert Fehler ohne Art. Über IPC geht bei Dateifehlern `{ reason, entry }` statt eines Textes; die Oberfläche übersetzt in einer Tabelle (`saveProblemText` gibt es schon). Für unerwartete Fehler ein allgemeiner Satz, der rohe Text unter „Details“. `failureFrom(error)` in `shared/failure.ts` ersetzt die drei Stellen, die die Art verlieren. Der Abgleich von Fehlermeldungen des Systems per Regex in `shared/explorer-delete.ts` entfällt, soweit der Port den Grund liefert.

## Abnahmekriterien

- [x] Ein Test: Wirft ein Handler einen `Error`, steht er im Protokoll, und die Oberfläche zeigt keinen absoluten Pfad.
- [x] Kein Text der Form `"<grund>: <pfad>"` geht mehr über den Vertrag (Suche im Ticket).
- [x] Ein E2E-Fall prüft, dass eine Art (`FailureKind`) über das echte IPC in der Oberfläche ankommt.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Agent, Branch `pol/technik-164`), Kriterien nicht abgehakt, zur Prüfung:
  - **Router:** `src/main/ipc/router.ts` protokolliert jeden Fehler eines Handlers ohne Art (`unexpected`); ein `Failed` mit Art ist ein Ergebnis und steht nicht im Protokoll. Die Oberfläche zeigt für `unexpected` einen allgemeinen Satz (`failures.common.unexpected`), den rohen Text nur unter „Details“ (`readableError`).
  - **Dateifehler als Daten:** `src/shared/file-problem.ts` (`FILE_REASONS`, `FileReason`, `FileProblem`, `fileProblemText`, die eine Tabelle; Texte `failures.file`). Über den Vertrag gehen `{ kind: 'failed', reason, entry }` (Workflow: Ticket, Anlegen, Feature, Einstellen, Vorlagen, Konfiguration; Canvas), `SeedEntry.problem`, `SetupResult.fileReason` und beim Löschen `{ result: 'failed', reason, leftAs? }`. `reasonText` aus `write-queue.ts` und `delete.ts` ist fort. `no-trash` trägt keinen Text mehr; die Meldung des Papierkorbs steht im Protokoll.
  - **Regex entfällt:** `isBlockedReason` in `shared/explorer-delete.ts` ist weg; nach einem gescheiterten Papierkorb entscheidet `probeMove` des Ports. Der E2E-Fall „… warnt vor .minimap“ hält `.minimap` dazu wirklich fest (POSIX: Ordner darüber ohne Schreibrecht; Windows: offene Datei darin, unter Windows nicht geprüft).
  - **`failureFrom(error, unexpectedText?)`** in `src/shared/failure.ts` (in der Oberfläche `readableFailure`) ersetzt die drei Stellen mit `unexpected(errorText(error))`: `stores/terminals.ts` (Fortsetzen), `stores/new-session.ts` (Start), `components/dialogs/RenameDialog.vue`. Die Art bleibt; `resumeFailures` hält jetzt das ganze `Failure`, das Element trägt `data-failure-kind`.
  - **Abnahme 1:** `tests/unit/main/ipc/router.test.ts` „protokolliert einen Fehler eines Handlers ohne Art, einen mit Art nicht“ (Fehler mit absolutem Pfad steht im Protokoll, kommt als `unexpected` an) und `tests/unit/renderer/src/shell/readable-error.test.ts` „zeigt für den rohen Fehler eines Handlers keinen absoluten Pfad, nur unter Details“ (gleicher Text). Zwei Tests statt einem: Die Grenzen von fallow verbieten einem Test, `src/main` und `src/renderer` zugleich zu importieren.
  - **Abnahme 2, Suche:** `grep -rnE '\$\{[^}]*reason[^}]*\}: \$\{|\breasonText\b|isBlockedReason' src/main src/shared` ergibt nur `src/main/explorer/entries.ts:30` (`throw new Error(\`${found.reason}: ${folder}\`)`): Der Fehler geht nur ins Protokoll (`explorer/watch.ts`, `read()`), nicht über den Vertrag. Verbleibende `message`-Felder im Vertrag: `Failure.message` (Text aus dem Katalog), `preview.save` (in `main` mit `saveProblemText` übersetzt), Hinweise der Fenster, `SetupResult.message` (nur bei einem unerwarteten Fehler).
  - **Abnahme 3:** E2E `tests/e2e/fake/02-umgebung-und-sessions.e2e.mjs` „bringt die Art eines gescheiterten Fortsetzens über das echte IPC in die Oberfläche (09)“: `data-failure-kind="workspace-trust"` und der Text aus dem Katalog, nicht der allgemeine Satz. Läufe: `MINIMAP_E2E_GREP=… npm run test:e2e -- --stage=fake` für diesen Fall, „… warnt vor .minimap“, „löscht über …“, „führt beendete Sessions …“, „liest alte Tickets …“: je 1 bestanden.
  - Läufe: `npm run typecheck`, `npm run lint`, `npm run check:fast` (381 Dateien, 4159 Tests bestanden), `npm run quality:change -- --base feature/fundament` („No introduced issues“). Kein `npm run check` (Speicher, Absprache).
  - Offen zur Prüfung: (a) Unter „Details“ steht der rohe Text weiter, mit absolutem Pfad, wie im Entwurf verlangt; sichtbar ist er erst nach dem Aufklappen. (b) Fehler der Oberfläche selbst (nicht vom Router) zeigen weiter ihren Text. (c) Ein Vorlagen-Aufruf, der selbst scheitert, ergibt `{ reason: 'failed', entry: '' }` (nur der Satz „Das ging nicht.“).
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
