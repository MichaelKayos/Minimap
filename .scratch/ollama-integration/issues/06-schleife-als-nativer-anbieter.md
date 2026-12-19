---
stage: build
---
# 06: Die Schleife als nativer Anbieter

**What to build:** `NativeAgentProvider` für Ollama: Stream über `/api/chat`, Werkzeugaufrufe über das Register, Freigaben, eigener Kontextspeicher, Systemprompt, Kontextgröße, Denken, Unterbrechen und Fehler.

**Type:** task

**Blocked by:** 04, 05

**Status:** ready-for-agent

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] Start, Fortsetzen nach Neustart, Unterbrechen und Antworten laufen über den nativen Port; ein Schreiber je Session über den vorhandenen Besitzschutz.
- [x] Der volle Kontext liegt je Gespräch unter `ollama/<threadId>.json` in den App-Daten; Löschen der Session löscht die Datei (G10). Das Modell ist je Session fest (G22).
- [x] Systemprompt nach G17 mit `AGENTS.md`; `num_ctx` aus den Einstellungen, Vorgabe 8192; Überlauf endet mit „Kontext voll“ (G7).
- [x] Denken nur bei Modellen mit `thinking` und eingeschaltetem Schalter, als eigene Ereignisse (G20); Modelle ohne Werkzeuge laufen ohne Werkzeuge (G6).
- [x] Unterbrechen nach G16; Absturz des Servers ohne Wiederholung mit dem Grund aus G18; Fehler aus HTTP-Status und Fähigkeiten, nicht aus Texten.
- [ ] Tokens je Lauf und Kontextfüllung werden gemeldet (G21). Tests gegen den Fake decken Abbruch, Absturz, Reload und konkurrierende Fenster ab.
- [x] Nach 25 Werkzeugaufrufen in einem Lauf endet er mit „Schrittgrenze erreicht“ als Wort; eine neue Nachricht setzt fort (G27).

## Comments

- 2026-12-19, Orchestrator: gebaut in Welle 4, Prüfung am Ende. Commits e0cdcc3ab, b14b3c213, eff4dba3d, cfe1c40d9, Merge 9e2d30e77. Abweichungen: der Port bekommt optional `forget` (Löschen erreicht sonst den Adapter nicht, G10 sagt „Port bleibt unverändert“), neue Ereignisse `thinking-delta` und `usage`, neue Gründe `step-limit`, `context-full`, `server-crashed`; die Registertypen liegen jetzt im Port `local-tools.ts`. Denken läuft als Aufwand `high`. Tests kamen nach dem Code, nicht davor. „Kontext voll“ ist nur gegen den Fake geprüft, nicht gegen einen echten Überlauf.
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3, 4, 5, 7 von 7. Bleibt in der Baustufe. Offen: Kriterium 6, ein Test für das Neuladen des Fensters fehlt (Abbruch, Absturz, Fortsetzen nach Neustart und konkurrierende Fenster sind getestet). „Kontext voll“ erkennt eine stille Kürzung durch Ollama nicht. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
