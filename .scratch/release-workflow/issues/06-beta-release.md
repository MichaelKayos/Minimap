---
stage: verify
---
# 06: Beta-Release

**What to build:** `pakete.yml` bekommt die Art „Beta-Release“: Nach grünen `checks.yml` und `electron-e2e.yml` am Commit baut sie die drei Pakete mit Version `<package.json>-beta.<Lauf>` und legt einen GitHub-Release-Entwurf als Pre-release mit Paketen, Prüfsummen und Herkunftsbescheinigung an.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Bezug: [Spezifikation](../spec.md) Entscheidungen 19 bis 25, dazu 14, 16 und 18; [02](02-test-build-fuer-drei-plattformen.md) (Bau-Jobs), [04](04-release-entwurf.md) (volle Releases später).

## Abnahmekriterien

- [x] Beim Start von `pakete.yml` gibt es die Art `Beta-Release` neben `Test-Build`. Der Workflow bricht ab, wenn der Commit nicht in `main` liegt.
- [x] Bei `Beta-Release` laufen vorher `checks.yml` und `electron-e2e.yml` (alle drei Systeme) am selben Commit über `workflow_call`; die Bau-Jobs starten erst, wenn beide grün sind. `Test-Build` überspringt das wie bisher.
- [x] Die Version ist `<package.json>-beta.<Lauf>`, berechnet von getestetem Code (`ci-version.mjs`); `Test-Build` behält `-ci.<Lauf>`.
- [x] Dateinamen mit Hash wie im Test-Build; `SHA256SUMS.txt` und Herkunftsbescheinigung (`actions/attest-build-provenance`) über alle Pakete.
- [x] Ein letzter Job legt nur nach allen drei grünen Plattformen einen **Entwurf** an: Tag `v<Version>` am Commit (entsteht beim Veröffentlichen), Titel „Minimap <Basis> Beta <Lauf> (<Hash>)“, als Pre-release markiert, alle Dateien angehängt. Gibt es den Tag schon, bricht er ab.
- [x] Der Text des Entwurfs ist englisch und fest: Version, Commit, unsigniert mit Hinweisen zu SmartScreen und Gatekeeper (inklusive `xattr`), Prüfen von Prüfsummen und Herkunft, Hinweis, einen früheren Test-Build vorher zu deinstallieren.
- [x] Nur dieser letzte Job hat `contents: write`, `attestations: write` und `id-token: write`; alle anderen lesen nur. Actions von Fremden auf Commit-SHA festgelegt.
- [x] Die Schritte für eine Beta stehen in `docs/howto/` (Workflow starten, Entwurf prüfen, veröffentlichen).
- [x] Nach dem Merge: eine erste Beta wird als Entwurf angelegt und geprüft (von Hand, Ergebnis unter `## Comments`).

## Comments

- 2026-12-16, angelegt aus Runde 2 des Grillings (R1 bis R5).
- 2026-12-16, umgesetzt in `b577e83fb`, `fd7b5cfc1`, `b09becd43`. `npm run check` grün, `quality:change` ohne Befund, `tests/unit/scripts/pakete-workflow.test.ts` prüft Auslöser, Bedingungen, Rechte und SHA-Pins. Test-Build-Lauf 49773385039: Prüfungen, E2E und Entwurf bei `Test-Build` korrekt übersprungen, Sammeln läuft trotzdem.
- Offen, erst nach dem Merge prüfbar (`workflow_dispatch` nur von `main`): Kriterium „Entwurf anlegen“ und die erste Beta. Unbelegt sind dabei, dass die aufgerufenen `checks.yml` und `electron-e2e.yml` auf allen drei Systemen laufen, dass ihre `concurrency` nicht mit anderen Läufen kollidiert, und `attest-build-provenance` (braucht ein öffentliches Repository oder Enterprise Cloud). Schlägt nur der Job `release` fehl, vor dem Wiederholen einen schon angelegten Entwurf löschen.
- 2026-12-16, nach dem Merge: Pakete-Lauf #9 (49877721290) auf `b5c691583` grün, mit allen Prüfungen. Entwurf `v0.1.0-beta.9` „Minimap 0.1.0 Beta 9 (b5c6915)“, Pre-release, mit `Minimap-Setup-0.1.0-beta.9-b5c6915-x64.exe`, `Minimap-0.1.0-beta.9-b5c6915-arm64-mac.zip`, `Minimap-0.1.0-beta.9-b5c6915-x86_64.AppImage` und `SHA256SUMS.txt`; Herkunftsbescheinigung im Job grün. Noch nicht veröffentlicht; Installieren auf echtem Windows und Mac bleibt Prüfung von Hand.
