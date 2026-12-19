---
stage: build
---
# 08: Oberfläche: Startdialog, Zustände und Chat

**What to build:** Die am Clickdummy abgenommene Oberfläche umsetzen: Ollama im Startdialog mit Modell, „Nur Chat“, Denken und Zuständen als Wort, im Chat Kontextfüllung, Tokens und Werkzeugfreigaben.

**Type:** task

**Blocked by:** 03, 06, 07

**Status:** ready-for-agent

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] Startdialog nach dem Clickdummy; die gemeinsame Auswahl kommt ohne eigene Verzweigung aus.
- [x] Zustände „nicht installiert“, „läuft nicht“, „Keine Modelle“, „Kein Modell mit Werkzeugen“ mit kopierbarem `ollama pull` (G19), jeweils als Wort.
- [x] Im Chat Kontextfüllung, Tokens und „lokal“ statt Kosten (G21), „Nur Chat“ und erteilte Erlaubnisse als Wort.
- [ ] Live-Prüfung mit `npm run live` und E2E-Journey gegen den Fake.

## Comments

- 2026-12-19, Orchestrator: gebaut in Welle 7, Prüfung am Ende. 12 Commits ab 9c8127c16 bis 9621f4120, Merge ef9f690f3. Entwürfe des Clickdummys: `OllamaStartOptions.vue` liegt geteilt als `OllamaStartState.vue` und `OllamaStartOptions.vue` unter `components/dialogs/`, die Wörter der Session in `NativeSessionWords.vue`. Neu: Systemprompt in den Session-Details (Route `ollama.prompt`, G17), „Neue Session“ nach „Kontext voll“. E2E-Journey `jobs/03-mit-einer-session-arbeiten/mit-ollama-arbeiten.e2e.mjs` (Fall 11 in `job.md`); `tests/e2e/build/main.ts` startet den Ollama-Ersatz nur mit `MINIMAP_E2E_OLLAMA=1`, ohne ihn kennt der Fake-Build kein Ollama. Die Journey lief einmal lokal und scheiterte nach „Starten“ (Ordner „Belegt“ durch geimpfte Sessions); behoben in 01bbb8c0c, Lauf steht aus (CI). Live-Prüfung nur des Startdialogs bei 1200 px; dabei fehlte der Grund, wenn der Ordner den Anbieter verweigert, behoben in 9621f4120. Offen: Fußzeile zeigt „Kontingente · ollama · Keine Kontodaten verfügbar“ statt „lokal“; `busy` beim Start nur als allgemeines „konnte nicht gestartet werden“; Tokens in den Summen je Ticket (G21) nicht gebaut.
- 2026-12-19, Orchestrator: Review-Befunde behoben (Commits 482f1b099 bis 1b0d55d7e): Fußzeile zeigt „Kontingente · Ollama · lokal“, Modell nach dem ersten Lauf gesperrt (G22), „Nur Chat“ aus dem Modell der Session. Tokens in den Summen je Ticket (G21) bleiben offen: Die Summen je Ticket gibt es noch für keinen Anbieter, sie kommen mit dem Kostenbuch (Branch `feature/kosten-fix1`, kosten/02–07); dann zählt eine Quelle für Ollama die `usage`-Ereignisse ohne Betrag.
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3 von 4. Bleibt in der Baustufe. Offen: Kriterium 4, die Live-Prüfung zeigte nur den Startdialog bei 1200 px, nicht den Chat (zu wenig Speicher für ein echtes Modell); die E2E-Journey bestand in CI. Tokens in den Summen je Ticket warten auf das Kostenbuch. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
