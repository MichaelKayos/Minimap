---
stage: build
---
# 04: Fundament: Anbieter-ID, Verfügbarkeit, Modelle und Fähigkeiten

**What to build:** Den Anbieter `ollama` in Register, Vertrag und Katalog aufnehmen und im Adapter Verfügbarkeit, Version, Modelle und ihre Fähigkeiten ohne Modellanfrage lesen.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [ ] `ollama` steht in `AGENT_PROVIDER_IDS`, mit deutschen und englischen Katalogeinträgen, barrierefreiem Namen und neutralem Symbol (G9).
- [x] Der Adapter unterscheidet „nicht installiert“, „läuft nicht“ und „bereit“ auf macOS, Windows und Linux nach den Befunden aus 01; die Probe lädt kein Modell.
- [x] Modelle mit `tools`, `thinking` und Kontextlänge kommen aus `/api/tags` und `/api/show`, mit Valibot geprüft; unbekannte Werte bleiben gesperrt.
- [x] Konto fest „local“, `unavailable` mit Grund bei unerreichbarem Server; Anmelden und Abmelden liefern nur den Zustand (G11).
- [x] Ollama-Fake unter `tests/fakes/` mit bereinigten Aufzeichnungen unter `fixtures/ollama/` (G24); die Konformitätsprüfung läuft gegen Fake und Adapter.

## Comments

- 2026-12-19, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits fdbec7538, 46d3e0887, 5c3c46904, 2162a8577, Merge ed033c87b. Abweichung vom ersten Kriterium: `ollama` steht nicht in `AGENT_PROVIDER_IDS`, denn diese Liste speist Terminal-Anbieter (Vorgabe-Anbieter, Vorlagen, Autopilot, Startprüfung) und G1 schließt das Terminal aus. Ollama ist wie Codex eine `ProviderInstance` nur mit `native`, Ziel `targets.ollama`; Name „Ollama“ und Symbol ◎ kommen aus dem Katalog. Der allgemeine `providerConformance` folgt mit 06, sobald Start und Stream bestehen. Pfade für macOS und Windows nur aus der Doku (G25, Abnahme in 12).
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 2, 3, 4, 5 von 5. Bleibt in der Baustufe. Offen: Kriterium 1, `ollama` steht bewusst nicht in `AGENT_PROVIDER_IDS` (G1, siehe Kommentar oben); die Abweichung braucht deine Entscheidung. Pfade für macOS und Windows nur aus der Doku, Abnahme in 12. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
