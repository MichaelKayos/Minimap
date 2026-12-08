# 54: Projekt einrichten ohne E2E prüfen

**What to build:** Dialog, Hinweis und Einstellungen von „Projekt einrichten“ haben Komponenten- und Routentests; im E2E bleibt nur der Weg Einrichten → Einrichtungs-Session.

**Type:** task

**Blocked by:** 40

**Status:** needs-triage

## Abnahmekriterien

- [ ] `src/main/ipc/routes/setup.test.ts` (neu, Temp-`userData`): `setupOffered`, `setupHintDismissed` und `setupAutoOffer` in `settings.json`; „Hinweis ausblenden“ meldet den neuen Stand (6793, 6841).
- [ ] `components/setup/SetupDialog.test.ts`: Ticket-Ordner `../draußen` gemeldet und „Einrichten“ gesperrt, Planzeilen „wird angelegt“, Ergebnis, „schon eingerichtet“, Abbrechen schreibt nichts, der Fehlertext nennt das schon Angelegte (6793, 6841, 6879).
- [ ] `components/setup/ProjectSetup.test.ts`: Hinweis im Kopf und Auto-Angebot genau einmal (6793).
- [ ] E2E: 6793, 6841, 6879 entfernt; 6909 bleibt als Smoke (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Dateiinhalte und `setup.json` prüfen schon `src/main/setup/setup.test.ts` und `plan.test.ts`. Die Routentests brauchen keine neue Infrastruktur und können vor 40 beginnen.
