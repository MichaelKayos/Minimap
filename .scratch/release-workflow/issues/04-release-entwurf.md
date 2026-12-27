# 04: Release-Entwurf

**What to build:** `pakete.yml` bekommt die Art „Release-Entwurf“: Sie prüft Version und Commit, lässt `checks.yml` und `electron-e2e.yml` laufen, baut wie der Test-Build und legt erst nach allen drei Plattformen Tag und GitHub-Release-Entwurf mit Prüfsummen und Herkunftsbescheinigung an.

**Type:** task

**Blocked by:** 02, 03, updates/02

**Status:** needs-triage

Bezug: [Spezifikation](../spec.md) Entscheidungen 10 bis 18; [release/02](../../release/issues/02-pakete-veroeffentlichen.md); [security/05](../../security/issues/05-entscheidung-signieren-vor-veroeffentlichung.md).

## Abnahmekriterien

- [ ] Beim Start werden Commit und Version eingegeben. Der Workflow bricht ab, wenn der Commit nicht in `main` liegt, wenn die Version nicht SemVer ist, wenn sie nicht zu `package.json` am Commit passt oder wenn der Tag `v<Version>` schon existiert.
- [ ] `checks.yml` und `electron-e2e.yml` lassen sich per `workflow_call` aufrufen und laufen am gewählten Commit; erst wenn beide grün sind, starten die Bau-Jobs.
- [ ] Die Bau-Jobs aus 02 bauen mit der eingegebenen Version, mit eingeschaltetem Updater und Update-Feed (`latest*.yml`, Blockmaps aus updates/02), ohne zu veröffentlichen, und prüfen die Pakete wie im Test-Build.
- [ ] Ein letzter Job läuft nur, wenn alle drei Plattformen gelungen sind. Er rechnet `SHA256SUMS.txt`, erzeugt die Herkunftsbescheinigung (`actions/attest-build-provenance`), legt den Tag `v<Version>` am Commit an und erstellt den Entwurf mit allen Dateien. Scheitert eine Plattform, entstehen weder Tag noch Entwurf.
- [ ] Eine Version mit Bindestrich wird als Pre-release markiert, sonst als volles Release.
- [ ] Der Text des Entwurfs ist ein fester englischer Text: Version, Hinweise zu SmartScreen und Gatekeeper, Prüfen von Prüfsummen und Herkunft (`gh attestation verify`), Platz für den Inhalt, den man vor dem Veröffentlichen ergänzt.
- [ ] Nur der letzte Job hat `contents: write`, `attestations: write` und `id-token: write`; alle anderen lesen nur. Actions von Fremden sind auf einen Commit-SHA festgelegt.
- [ ] Die Schritte für ein Release (Release-PR mit Version, Workflow starten, Entwurf ergänzen, veröffentlichen) stehen in `docs/howto/`.
- [ ] Ein Probelauf mit einer Vorabversion legt einen vollständigen Entwurf an; Tag und Entwurf werden danach wieder gelöscht oder als erstes Pre-release behalten (Entscheidung unter `## Comments`).

## Comments

- 2026-12-15, angelegt aus dem Grilling [01](01-grilling-release-workflow.md).
