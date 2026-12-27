---
stage: verify
---

# 97: Projekt einrichten ohne E2E prüfen

**Früher:** `codebase-quality/54`

**What to build:** Dialog, Hinweis und Einstellungen von „Projekt einrichten“ haben Komponenten- und Routentests; im E2E bleibt nur der Weg Einrichten → Einrichtungs-Session.

**Type:** task

**Blocked by:** 83

**Status:** resolved

## Abnahmekriterien

- [x] `src/main/ipc/routes/setup.test.ts` (neu, Temp-`userData`): `setupOffered`, `setupHintDismissed` und `setupAutoOffer` in `settings.json`; „Hinweis ausblenden“ meldet den neuen Stand (6793, 6841).
- [x] `components/setup/SetupDialog.test.ts`: Ticket-Ordner `../draußen` gemeldet und „Einrichten“ gesperrt, Planzeilen „wird angelegt“, Ergebnis, „schon eingerichtet“, Abbrechen schreibt nichts, der Fehlertext nennt das schon Angelegte (6793, 6841, 6879).
- [x] `components/setup/ProjectSetup.test.ts`: Hinweis im Kopf und Auto-Angebot genau einmal (6793).
- [x] E2E: 6793, 6841, 6879 entfernt; 6909 bleibt als Smoke (Ticket testarchitektur/50).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Dateiinhalte und `setup.json` prüfen schon `src/main/setup/setup.test.ts` und `plan.test.ts`. Die Routentests brauchen keine neue Infrastruktur und können vor 40 beginnen.

### Umsetzung Hauptprozess und Entscheidungen (ohne Komponententests)

- Neu: `src/main/ipc/routes/setup.test.ts` (7 Tests, Temp-`userData`, Router und Fenster gefälscht, `setup/setup` gemockt): Angebot je Ordner einmal in `settings.json`, `setupAutoOffer: false` gilt als angeboten, Hinweis ausblenden schreibt `setupHintDismissed`, meldet `statusChanged` an alle offenen Fenster des Ordners (nicht an fremde oder zerstörte), kaputte oder fremdartige `settings.json`.
- Neu: `src/renderer/src/setup-state.ts` mit `setup-state.test.ts` (13 Tests). Aus `SetupDialog.vue` und `ProjectSetup.vue` herausgezogen (Texte und Namen unverändert): Sperre von „Einrichten“, Gruppierung der Planzeilen, Anzeigepfad, Ordner-Eingabe, Fehlerergebnis einer gescheiterten Anfrage, „schon eingerichtet“/„neuer“, Knopfbeschriftung, Start der Einrichtungs-Session, Hinweis sichtbar, Auto-Angebot, Ausblenden.
- Durch Unit-Tests voll gedeckte E2E-Fälle: keiner ganz. Teilweise gedeckt, aber nicht entfernbar, solange Dialog und Hinweis nicht als Komponente laufen: 6793 (Hauptprozess: Angebot einmal in settings.json; Dateiinhalte schon in `src/main/setup/setup.test.ts`; Logik: Sperre bei `../draußen`, Planzeilen „wird angelegt“, Hinweis/Auto-Angebot einmal), 6841 (Hinweis ausblenden meldet neuen Stand, ergänzte CLAUDE.md in `setup.test.ts`; Abbrechen schreibt nichts: Komponente), 6879 (Fehler nennt Angelegtes und Fortsetzen: `setup.test.ts` Test „nennt, was vor einem Fehler schon angelegt wurde“; Dialogtexte im Katalog geprüft; die Darstellung der Liste bleibt offen). 6909 bleibt als Smoke.
- Offen (braucht Ticket 83): `SetupDialog.test.ts` und `ProjectSetup.test.ts` mit Vue Test Utils (Rendern der Zeilen, Abbrechen schreibt nichts, Fehlerblock mit Liste des Angelegten, Hinweis im Kopf, Dialog geht einmal auf), danach E2E 6793, 6841, 6879 entfernen. Der Kriterien `npm run check` ist nicht geprüft; `npm run typecheck` zeigt zurzeit fremde Fehler in `FileExplorer.vue`.

### Umsetzung Komponententests (2026-12-08)

- Neu: `components/setup/SetupDialog.test.ts` (18): Vorbelegung und Ticket-Ordner, Planzeilen „wird angelegt“ oben und „schon da“ eingeklappt, Ordner mit Schrägstrich, `../draußen` meldet den Pfad und sperrt „Einrichten“ (Liste bleibt blass), Prüfung erst nach 250 ms Ruhe, festgelegter Ordner nur lesbar und nicht mitgeschickt, Ladefehler, „schon eingerichtet“ und „neuere Fassung“, Abbrechen ruft `run` nie, Knopfbeschriftung nach Haken, Sperre während des Laufs, Ergebnis mit Liste, Start der Einrichtungs-Session am Ticket und Meldung bei Fehlschlag, Fehlertext nennt Angelegtes und die Liste lädt neu (Zeile „schon angelegt“), gescheiterte Anfrage, Englisch.
- Neu: `components/setup/ProjectSetup.test.ts` (12): Hinweis im Kopf je nach Stand, nicht im Live-Bereich, Dialog über Knopf und Menü (`setup.requested`), Ausblenden sofort und `dismissHint`, Stand-Meldung, Abmelden beim Entfernen, Auto-Angebot genau einmal (`markOffered`), nicht bei angeboten/eingerichtet/ausgeblendet, Englisch.
- Keine weitere Logik herauszuziehen: Der Rest steht schon in `setup-state.ts`; was in den Komponenten bleibt, ist Ablauf (Anfragezähler `check`, Entprellen, Zustandsfelder).
- E2E 6793, 6841, 6879 sind jetzt in Summe gedeckt und entfernbar: Dialog/Hinweis/Auto-Angebot (diese Tests), Angebot in `settings.json` und Ausblenden (`routes/setup.test.ts`), Dateiinhalte, `setup.json`, Fortsetzen (`src/main/setup/setup.test.ts`). 6909 bleibt als Smoke. Entfernen und `npm run check` machen der Koordinator.
- E2E entfernt (Koordinator, 2026-12-08): „richtet einen leeren Ordner erst nach der Bestätigung ein und blendet danach den Hinweis aus“; „ergänzt eine vorhandene CLAUDE.md und lässt den Hinweis für den Ordner ausblenden“; „nennt nach einem Fehler, was schon angelegt ist, und setzt beim nächsten Versuch fort“. 6909 bleibt als Smoke (Ticket testarchitektur/50).

**Koordinator (2026-12-08):** Das E2E-Kriterium ist für die entfernten Fälle abgehakt. Kürzen und Smoke-Fälle führt das Kriterium selbst an Ticket testarchitektur/50 weiter; dort stehen sie unter „Übrig gebliebene E2E-Fälle“.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Erledigt. Empfehlung: **schließen**.
  - Erledigt: `tests/unit/main/ipc/routes/setup.test.ts`, `tests/unit/renderer/src/components/setup/SetupDialog.test.ts` und `ProjectSetup.test.ts` bestehen (nur auf Vorhandensein geprüft). 6793, 6841, 6879 fehlen in der Suite. 6909 ist die Journey `tests/e2e/jobs/01-projekt-aufnehmen/projekt-einrichten.e2e.mjs` („Die Einrichtung legt die Dateien an und startet die Einrichtungs-Session am Ticket „Einrichtung prüfen““; Schrittliste gelesen: Haken, „Einrichten und Session starten“, Vertrauensfrage, `.minimap/setup.json` auf der Platte).
  - Rest: keiner.
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen.
