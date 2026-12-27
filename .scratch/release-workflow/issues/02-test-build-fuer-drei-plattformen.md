---
stage: verify
---
# 02: Test-Build für drei Plattformen

**What to build:** Ein von Hand gestarteter Workflow `pakete.yml` baut in der Art „Test-Build“ den Windows-Installer (NSIS), die macOS-`.zip` und das Linux-AppImage, installiert bzw. startet jedes Paket auf dem Runner und legt alles mit Prüfsummen als Workflow-Artefakt ab.

**Type:** task

**Status:** ready-for-agent

Bezug: [Spezifikation](../spec.md) Entscheidungen 1 bis 9; [ADR 0020](../../../docs/adr/0020-selbst-aktualisieren-mit-electron-updater.md); `electron-builder.yml`, `package.json` (`build:win`, `build:mac`, `build:linux`, `build:inbox`, `native:job-object`), `scripts/package/`, `.github/workflows/`. Die Paketziele kamen aus [updates/02](../../updates/issues/02-pakete-mit-update-feed.md); dort bleiben Update-Feed und Kennung für den Updater.

## Abnahmekriterien

- [x] `electron-builder.yml` baut unter Windows einen NSIS-Installer x64 (pro Benutzer, One-Click, ohne Administratorrechte, Startmenü-Eintrag, keine Desktop-Verknüpfung, Benutzerdaten bleiben beim Deinstallieren), unter macOS zusätzlich eine `.zip` für arm64 (weiter ad hoc signiert), unter Linux weiter das AppImage. Keine `.dmg`, `.deb`, `.rpm`.
- [ ] Die lokalen `build:*`-Skripte bauen weiter den entpackten Ordner, den `check-*-package.mjs` und `smoke-*-package.mjs` heute prüfen; `npm run check:full` bleibt grün.
- [x] `.github/workflows/pakete.yml` startet nach dem Merge nur über `workflow_dispatch` mit der Auswahl „Test-Build“ (die Art „Release-Entwurf“ folgt in 04 und darf hier fehlen oder abbrechen).
- [x] Drei Bau-Jobs laufen parallel (Windows, macOS, Linux), jeweils mit `npm ci`, `build:inbox`, unter Windows `native:job-object`, und lesen nur (`contents: read`). Actions von Fremden sind auf einen Commit-SHA festgelegt.
- [x] Die Version im Paket ist `<Version aus package.json>-ci.<Laufnummer>`, nur für den Bau gesetzt; `package.json` im Repository bleibt unverändert. Der Updater ist in diesen Paketen aus.
- [x] Windows: Der Installer installiert still (`/S`) auf dem Runner, `check-win-package.mjs` und `smoke-win-package.mjs` laufen gegen die installierte App, inklusive `minimap-inbox.exe` und `job_object.node`. Danach deinstalliert er still, und Programmordner und Eintrag in der Registry sind weg.
- [x] macOS: Die `.zip` wird entpackt (ohne Download-Markierung), `check-mac-package.mjs` und `smoke-mac-package.mjs` laufen gegen die entpackte App.
- [x] Linux: `smoke-linux-package.mjs` startet das AppImage unter `xvfb-run`.
- [x] Jeder Job legt sein Paket als Artefakt ab, der Name nennt Version und kurzen Commit-SHA; dazu eine `SHA256SUMS.txt`.
- [x] Vor dem Merge ist der vorübergehende `push`-Trigger aus `pakete.yml` entfernt und der Satz dazu in `docs/electron-testing.md` angepasst.
- [ ] Einmal von Hand: Der Windows-Installer wird auf einem echten Windows-Rechner heruntergeladen, installiert (SmartScreen-Warnung festhalten), gestartet und deinstalliert; die `.zip` auf einem Mac heruntergeladen und gestartet (Gatekeeper-Meldung und Weg daran vorbei festhalten). Ergebnis unter `## Comments`.

## Comments

- 2026-12-15, angelegt aus dem Grilling [01](01-grilling-release-workflow.md).
- 2026-12-15, Triage: Basis `main` (87c238eef), Ergebnis als eigener PR gegen `main` (Branch `feature/release-workflow-02-test-build`). Weil GitHub einen Workflow nur mit `workflow_dispatch` erst von `main` aus starten lässt, trägt der Branch bis kurz vor dem Merge zusätzlich einen `push`-Trigger nur für diesen Branch; er wird vor dem Merge entfernt (Entscheidung des Nutzers).
- 2026-12-15, umgesetzt auf `feature/release-workflow-02-test-build`.
  - **CI:** Lauf [49617427448](https://github.com/MichaelKayos/Minimap/actions/runs/49617427448) grün auf allen drei Systemen. Windows: Installer gebaut, still installiert, `check-win-package` und `smoke-win-package` gegen die installierte App, still deinstalliert, Ordner, Registry-Eintrag und Startmenü-Eintrag weg, Benutzerdaten blieben. macOS: `.zip` entpackt, geprüft, gestartet. Linux: AppImage geprüft und gestartet. Artefakt `minimap-0.1.0-ci.3-9da0949` mit `SHA256SUMS.txt`.
  - **Lokal:** `npm run check` grün; `npm run quality:change -- --base origin/main`: keine Befunde in 40 Dateien (der lokale `main` war veraltet, daher die Basis `origin/main`). Der einzige gemeldete Doppel-Code (Git-Leiste) stammt aus `main`. `check:full` und E2E nicht gelaufen: Die App selbst ist unverändert, `build:*` und `check:full` sind es auch.
  - **Abweichung:** `publish: null` in `electron-builder.yml`. Ohne diese Zeile leitet electron-builder 27 einen Update-Feed aus dem Git-Remote ab, und der NSIS-Bau bricht ohne Signaturzertifikat ab (Befund in updates/02).
  - **Zwei frühere Läufe gescheitert, beide behoben:** GNU-`tar` aus Git Bash unter Windows (jetzt pwsh, und `inbox-sea.mjs` nimmt System32-`tar`); der fehlende Update-Feed (siehe oben). Einmal bekam macOS keinen Runner (Kapazität bei GitHub, kein Fehler im Code).
  - **Offen:** die Prüfung von Hand auf echtem Windows und Mac (SmartScreen, Gatekeeper) und das Entfernen des `push`-Triggers vor dem Merge.
- 2026-12-15, `push`-Trigger entfernt; `pakete.yml` startet jetzt nur noch über `workflow_dispatch` (erst nach dem Merge möglich). Der letzte Lauf mit Trigger war [49617427448](https://github.com/MichaelKayos/Minimap/actions/runs/49617427448), grün.
