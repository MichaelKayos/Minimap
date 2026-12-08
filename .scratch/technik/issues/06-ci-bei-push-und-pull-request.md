# 06: CI bei Push und Pull Request (Arbeitspaket 0.1)

**Früher:** `architektur/02`

**What to build:** Typprüfung und Unit-Tests laufen auf `macos-15` und `windows-2025` bei jedem Push. E2E läuft bei Pull Requests gegen `main` und weiter von Hand. Heute startet CI nur über `workflow_dispatch` (Befund E1 im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.1.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human — Luis: den Besitzer des Repositorys (`MichaelKayos`) bitten, unter Settings → Actions und in seinem Konto nachzusehen, warum keine Läufe starten; danach einen Pull Request mit absichtlichem Typfehler öffnen.

- [ ] Typprüfung und Unit-Tests laufen bei jedem Push auf `macos-15` und `windows-2025`
- [ ] E2E läuft bei Pull Requests gegen `main` und lässt sich weiter von Hand starten
- [ ] Ein Pull Request mit einem Typfehler wird rot

## Comments
- **Umgesetzt (3. Dezember 2026), nicht in GitHub geprüft.** Neuer Workflow `.github/workflows/checks.yml` („Prüfungen“): `npm ci`, `npm run typecheck`, `npm test` auf `macos-15` und `windows-2025` bei jedem Push, jedem Pull Request und von Hand. `electron-e2e.yml` läuft jetzt zusätzlich bei Pull Requests gegen `main`. Beide brechen den Lauf für einen überholten Stand derselben Referenz ab. `docs/electron-testing.md` beschreibt das.
- **Blockiert:** Nach dem Push von `96d43fd` auf `codex/windows-diagnostics` startete GitHub keinen Lauf, und „Prüfungen“ taucht in `gh workflow list` nicht auf. Vier Läufe von „Electron E2E“ hängen seit dem 29. November auf `queued`. Das spricht dafür, dass Actions im Repository `MichaelKayos/Minimap` gesperrt oder blockiert ist (Einstellungen unter Settings → Actions oder Abrechnung des Kontos). Mit Schreibrechten ohne Admin lässt sich das nicht lesen (`actions/permissions` antwortet 403). Der Besitzer des Repositorys muss das prüfen.
- Offen danach: einen Pull Request mit absichtlichem Typfehler öffnen und sehen, dass „Prüfungen“ rot wird. Der E2E-Fall „speichert eine Diagnoseaufzeichnung …“ war lokal unter Windows schon vor den Änderungen dieses Branches rot und könnte Pull Requests rot machen.
- **Erneut geprüft (4. Dezember 2026):** Die Pushes vom 3. und 4. Dezember auf `codex/windows-diagnostics` haben keinen einzigen Lauf erzeugt. Ein neuer `workflow_dispatch` von „Electron E2E“ auf `main` (Lauf 47226262863) wurde angenommen, steht aber auf `queued` ohne einen einzigen Job; nach zwei Minuten waren es immer noch null Jobs. Die vier alten Läufe vom 29. November und der neue lassen sich nicht abbrechen: GitHub antwortet „Cannot cancel a workflow run that is completed“, listet sie aber als `queued`. Der letzte Lauf mit Jobs war am 29. November gegen 15 Uhr (Pull Request, erfolgreich). An den Workflow-Dateien liegt es damit nicht: Ohne angelegte Jobs wertet GitHub die Läufe gar nicht erst aus. Das Repository ist öffentlich, Minuten kosten also nichts. Mit Schreibrecht (`Luis85`, nicht Admin) lässt sich der Grund nicht lesen; der Besitzer `MichaelKayos` muss unter Settings → Actions → General und in seinem Konto (Abrechnung, Sperren) nachsehen.
- **Gegenprobe (4. Dezember 2026):** Ein minimaler Workflow (`ubuntu-latest`, `on: push` und `workflow_dispatch`, nur `echo`) auf `codex/windows-diagnostics` (Commit `e4cb306`) erzeugte in zwei Minuten keinen Lauf; er ist wieder entfernt. Auslöser stehen in `checks.yml` und `electron-e2e.yml` auf diesem Branch schon seit Arbeitspaket 0.1. Am YAML liegt es nicht.
- Feinschliff 23 (4. Dezember 2026): Status auf `ready-for-human`. Am Code ist nichts mehr zu tun, es hängt am Besitzer des Repositorys. Bis dahin ersetzt `npm run check` (lokal) die Prüfungen aus CI, `npm run check:full` dazu E2E, `build:win` und den Start des Pakets (`technik/24`, `technik/29`). Gelaufen ist das nur lokal unter Windows.
- Review 8. Dezember 2026: Am Code stimmt der Stand weiter. `checks.yml` läuft bei `push`, `pull_request` und `workflow_dispatch` auf `macos-15` und `windows-2025`, inzwischen mit `typecheck`, `lint`, `npm test` und `npm run quality` sowie einem zusätzlichen Lauf unter macOS mit Node 26 (`technik/07`). `electron-e2e.yml` läuft bei Pull Requests gegen `main` und von Hand. Die drei Kriterien bleiben offen, weil kein Lauf in GitHub belegt ist (Blockade des Besitzers, siehe oben).
