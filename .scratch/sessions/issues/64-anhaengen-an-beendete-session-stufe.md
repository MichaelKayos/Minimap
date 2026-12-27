# 64: Anhängen an eine eben beendete Session ist kein Fehler

**What to build:** `checkBackgroundAttach` (`src/main/ipc/routes/terminal.ts:117`) protokolliert eine behandelte Ablehnung („Keine kurze ID“) als `error`, wenn eine Session zwischen Abfrage und Anhängen endet.

**Type:** task

**Status:** needs-triage

Gefunden mit [testarchitektur/75](../../testarchitektur/issues/75-unerwartete-fehler-lassen-journey-scheitern.md): In der E2E war es ein Artefakt des Gerüsts (behoben), in der App ist es ein Wettlauf, den die Oberfläche schon behandelt. Zu entscheiden: Stufe `warn` oder `info`.

## Abnahmekriterien

- [ ] Entschieden und umgesetzt: Stufe der Meldung; ein Unit-Test prüft sie.
  - Prüfung: standard · manual
- [ ] Die Erlaubnis `allowMainError` in `tests/e2e/jobs/12-nichts-verlieren/beenden-waehrend-sessions-laufen.e2e.mjs` ist entfernt, und die Journey bleibt grün.
  - Prüfung: standard · CI-Lauf der Linux-E2E · manual

## Comments
- 2026-12-18: In der CI hängt sich das Fenster beim Abbau von `beenden-waehrend-sessions-laufen` gelegentlich noch an die eben beendete Session (Lauf auf 159876d2f); die Journey erlaubt die Meldung bis hierher.
