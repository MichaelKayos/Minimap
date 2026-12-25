# 40: Statusleiste aus Beiträgen

**What to build:** Was in der Statusleiste einem Bereich gehört, kommt als Beitrag seiner Erweiterung über `statusItems`; der Rahmen importiert dafür nichts mehr.

**Type:** task

**Blocked by:** 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 4 · Entscheidungen 36, 56

**Anforderungen:** A2, A4, A21

**Geteilte Dateien:** `components/frame/EnvironmentStatusBar.vue`.

## Abnahmekriterien

- [ ] Das Kontingent der Anbieter (`ProviderQuota.vue`, `ProviderQuotaDetails.vue`) ist ein Beitrag der Erweiterung `accounts` und liegt nicht mehr im Ordner des Rahmens.
  - Prüfung: standard · Kein Import von `EnvironmentStatusBar.vue` in einen Bereich · manual
- [ ] Jedes weitere fachliche Element der Statusleiste kommt über `statusItems` seiner Erweiterung; Reihenfolge und Aussehen bleiben.
  - Prüfung: standard · Komponententest der Reihenfolge; Bild aus `npm run live` · test
- [ ] Fällt die Erweiterung eines Beitrags aus, fehlt nur ihr Beitrag; der Status steht weiter als Wort da.
  - Prüfung: standard · Komponententest · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
