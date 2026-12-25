---
stage: verify
---

# 96: E2E: App-Start wiederholen und Folgefehler vermeiden

**What to build:** Läuft der Start der App im E2E in die Frist, versucht ihn das Gerüst einmal neu und hält das im Ergebnis fest. Scheitert ein Fall, stört sein Rest den nächsten nicht.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). In einem Lauf mit 228 Fällen scheiterte einer an der Frist von 30 s in `tests/e2e/support/harness.mjs`; allein lief er danach zweimal durch. In einem späteren Lauf endete die absichtlich abgestürzte App nicht in 20 s (`restartApp`). Ihre Sandbox blieb liegen, und daran scheiterte auch der nächste Fall; der zweite Lauf war grün.

## Abnahmekriterien

- [x] Nur eine Zeitüberschreitung beim Start wird wiederholt, kein anderer Fehler
  - Prüfung: standard · Test mit beiden Fällen · manual
  - Beleg: test · `tests/unit/scripts/e2e-start.test.ts` · e486202ec
- [x] Vor dem zweiten Versuch ist der erste Prozess beendet und das Profil frei
  - Prüfung: standard · kein Prozess bleibt übrig · manual
  - Beleg: test · `tests/unit/scripts/e2e-start.test.ts` und `e2e-profile.test.ts` · e486202ec
- [x] Endet der abgestürzte Prozess nicht in der Frist, beendet ihn das Gerüst, und der nächste Fall beginnt ohne Reste
  - Prüfung: standard · Fall mit hängendem Prozess, danach ein Sandbox-Fall · manual
  - Beleg: befehl · `node tests/e2e/run.mjs` mit Absturz- und Sandbox-Fall: 4 von 4 grün, der hängende Prozess wurde beendet · e859dc0d0
- [x] Der Bericht nennt jede Wiederholung
  - Prüfung: standard · Zeile im Ergebnis · manual
  - Beleg: befehl · derselbe Lauf nennt den Eingriff; im Nachtlauf `nachtlauf-eingriffe.test.ts` · e486202ec

## Comments

**Umgesetzt (23.12.2026):**

- Start: `scripts/lib/e2e-start.mjs` wiederholt genau einmal, nur bei `TimeoutError`, erst wenn der erste Prozess fort und das Profil frei ist. Playwright lehnt bei dieser Zeitüberschreitung weitere Promises unbehandelt ab; ohne `launchWithin` bliebe der Fall trotz des zweiten Versuchs rot.
- Absturz: Endet der Prozess nicht in 20 s, beendet das Gerüst seinen Prozessbaum und wartet auf das freie Profil. Unter Windows überlebte `electron.exe` das `cmd.exe` davor. Wo die App von selbst enden muss (`afterExit`), scheitert der Fall weiter.
- Reste: Nach einem gescheiterten Fall stellt der neue Worker das Testprofil aus der Vorlage her (`scripts/lib/e2e-profile.mjs`), für alle Fälle.
- Bericht: „Eingriff des Gerüsts“ in der Ausgabe, `interventions` im Urteil, Warnung am Job der CI.

Geprüft unter Windows:

- Unit-Tests `e2e-start`, `e2e-profile`, `e2e-expected`; Typprüfung, oxlint, ESLint, Format, `quality:change` ohne Befund.
- E2E `jobs/01-projekt-aufnehmen/sandbox` und `jobs/12-nichts-verlieren/beenden`: 5 von 5 bestanden, ohne Eingriff.
- Mit vorübergehender Änderung (Endlosschleife statt Absturz, Frist von 700 ms für den Prozess und 1 ms für das Fenster): `sandbox-aufraeumen` besteht, die Ausgabe nennt jeden Eingriff.
- Mit absichtlich gescheitertem Fall bei hängender App: zwei Sandboxes lagen vor dem Zurücksetzen da, danach keine; `sandbox-loeschen` bestand.

Von Hand: unter Linux und macOS lief nichts davon; das harte Ende der Prozessgruppe zeigt erst ein CI-Lauf, in dem es eintritt.

**Nach dem Review (23.12.2026):**

- `nach-einem-absturz` startet mit `afterCrash` neu; kein anderer Fall lässt den Hauptprozess abstürzen. Das Gerüst merkt sich dafür den Prozess, denn Playwright gibt ihn nach dem Ende der Verbindung nicht mehr her.
- Vor dem Zurücksetzen des Profils endet, was es noch hält. Gelingt das nicht, bleibt es stehen, und der Bericht nennt es.
- Start und Ende nach einem Absturz bekommen ihre Zeit vorab und geben sie danach zurück (`withExtraTime`). Ein Fall, der schon in seine Frist lief, bekommt keine.
- „Nachtlauf melden“ liest auch grüne Nachtläufe, nennt jeden Eingriff und legt ab zwei gleichen je Lauf und System ein Issue an. Offen: Einzelne Eingriffe über mehrere Nächte zählt nichts zusammen.
- `real/start` ist `serial`: Der ConPTY-Fall und der Fall zum Beenden brauchen die Session aus „Neue Session starten und tippen“.
