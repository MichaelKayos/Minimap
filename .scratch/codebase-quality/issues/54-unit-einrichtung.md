# 54: Projekt einrichten ohne E2E prüfen

**What to build:** Dialog, Hinweis und Einstellungen von „Projekt einrichten“ haben Komponenten- und Routentests; im E2E bleibt nur der Weg Einrichten → Einrichtungs-Session.

**Type:** task

**Blocked by:** 40

**Status:** needs-triage

## Abnahmekriterien

- [x] `src/main/ipc/routes/setup.test.ts` (neu, Temp-`userData`): `setupOffered`, `setupHintDismissed` und `setupAutoOffer` in `settings.json`; „Hinweis ausblenden“ meldet den neuen Stand (6793, 6841).
- [ ] `components/setup/SetupDialog.test.ts`: Ticket-Ordner `../draußen` gemeldet und „Einrichten“ gesperrt, Planzeilen „wird angelegt“, Ergebnis, „schon eingerichtet“, Abbrechen schreibt nichts, der Fehlertext nennt das schon Angelegte (6793, 6841, 6879).
- [ ] `components/setup/ProjectSetup.test.ts`: Hinweis im Kopf und Auto-Angebot genau einmal (6793).
- [ ] E2E: 6793, 6841, 6879 entfernt; 6909 bleibt als Smoke (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Dateiinhalte und `setup.json` prüfen schon `src/main/setup/setup.test.ts` und `plan.test.ts`. Die Routentests brauchen keine neue Infrastruktur und können vor 40 beginnen.

### Umsetzung Hauptprozess und Entscheidungen (ohne Komponententests)

- Neu: `src/main/ipc/routes/setup.test.ts` (7 Tests, Temp-`userData`, Router und Fenster gefälscht, `setup/setup` gemockt): Angebot je Ordner einmal in `settings.json`, `setupAutoOffer: false` gilt als angeboten, Hinweis ausblenden schreibt `setupHintDismissed`, meldet `statusChanged` an alle offenen Fenster des Ordners (nicht an fremde oder zerstörte), kaputte oder fremdartige `settings.json`.
- Neu: `src/renderer/src/setup-state.ts` mit `setup-state.test.ts` (13 Tests). Aus `SetupDialog.vue` und `ProjectSetup.vue` herausgezogen (Texte und Namen unverändert): Sperre von „Einrichten“, Gruppierung der Planzeilen, Anzeigepfad, Ordner-Eingabe, Fehlerergebnis einer gescheiterten Anfrage, „schon eingerichtet“/„neuer“, Knopfbeschriftung, Start der Einrichtungs-Session, Hinweis sichtbar, Auto-Angebot, Ausblenden.
- Durch Unit-Tests voll gedeckte E2E-Fälle: keiner ganz. Teilweise gedeckt, aber nicht entfernbar, solange Dialog und Hinweis nicht als Komponente laufen: 6793 (Hauptprozess: Angebot einmal in settings.json; Dateiinhalte schon in `src/main/setup/setup.test.ts`; Logik: Sperre bei `../draußen`, Planzeilen „wird angelegt“, Hinweis/Auto-Angebot einmal), 6841 (Hinweis ausblenden meldet neuen Stand, ergänzte CLAUDE.md in `setup.test.ts`; Abbrechen schreibt nichts: Komponente), 6879 (Fehler nennt Angelegtes und Fortsetzen: `setup.test.ts` Test „nennt, was vor einem Fehler schon angelegt wurde“; Dialogtexte im Katalog geprüft; die Darstellung der Liste bleibt offen). 6909 bleibt als Smoke.
- Offen (braucht Ticket 40): `SetupDialog.test.ts` und `ProjectSetup.test.ts` mit Vue Test Utils (Rendern der Zeilen, Abbrechen schreibt nichts, Fehlerblock mit Liste des Angelegten, Hinweis im Kopf, Dialog geht einmal auf), danach E2E 6793, 6841, 6879 entfernen. Der Kriterien `npm run check` ist nicht geprüft; `npm run typecheck` zeigt zurzeit fremde Fehler in `FileExplorer.vue`.
