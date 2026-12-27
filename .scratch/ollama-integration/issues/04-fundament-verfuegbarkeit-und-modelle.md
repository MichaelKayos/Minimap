---
stage: verify
---
# 04: Fundament: Anbieter-ID, Verfügbarkeit, Modelle und Fähigkeiten

**What to build:** Den Anbieter `ollama` in Register, Vertrag und Katalog aufnehmen und im Adapter Verfügbarkeit, Version, Modelle und ihre Fähigkeiten ohne Modellanfrage lesen.

**Type:** task

**Blocked by:** 01

**Status:** resolved

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] `ollama` ist als Anbieter nur für den Chat registriert (`ProviderInstance` nur mit `native`, Ziel `targets.ollama`, nicht in `AGENT_PROVIDER_IDS`, G29), mit deutschen und englischen Katalogeinträgen, barrierefreiem Namen und neutralem Symbol (G9).
- [x] Der Adapter unterscheidet „nicht installiert“, „läuft nicht“ und „bereit“ auf macOS, Windows und Linux nach den Befunden aus 01; die Probe lädt kein Modell.
- [x] Modelle mit `tools`, `thinking` und Kontextlänge kommen aus `/api/tags` und `/api/show`, mit Valibot geprüft; unbekannte Werte bleiben gesperrt.
- [x] Konto fest „local“, `unavailable` mit Grund bei unerreichbarem Server; Anmelden und Abmelden liefern nur den Zustand (G11).
- [x] Ollama-Fake unter `tests/fakes/` mit bereinigten Aufzeichnungen unter `fixtures/ollama/` (G24); die Konformitätsprüfung läuft gegen Fake und Adapter.

## Comments

- 2026-12-19, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits fdbec7538, 46d3e0887, 5c3c46904, 2162a8577, Merge ed033c87b. Abweichung vom ersten Kriterium: `ollama` steht nicht in `AGENT_PROVIDER_IDS`, denn diese Liste speist Terminal-Anbieter (Vorgabe-Anbieter, Vorlagen, Autopilot, Startprüfung) und G1 schließt das Terminal aus. Ollama ist wie Codex eine `ProviderInstance` nur mit `native`, Ziel `targets.ollama`; Name „Ollama“ und Symbol ◎ kommen aus dem Katalog. Der allgemeine `providerConformance` folgt mit 06, sobald Start und Stream bestehen. Pfade für macOS und Windows nur aus der Doku (G25, Abnahme in 12).
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 2, 3, 4, 5 von 5. Bleibt in der Baustufe. Offen: Kriterium 1, `ollama` steht bewusst nicht in `AGENT_PROVIDER_IDS` (G1, siehe Kommentar oben); die Abweichung braucht deine Entscheidung. Pfade für macOS und Windows nur aus der Doku, Abnahme in 12. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
- 2026-12-19, Orchestrator: Kriterium 1 nach Entscheidung des Nutzers (G29) angepasst und abgehakt, in „Nachprüfen“.
- 2026-12-19, Orchestrator: PR #126 bereit; volle CI grün auf 5e869a7ab (Lauf 50491535187, https://github.com/MichaelKayos/Minimap/actions/runs/50491535187) mit macOS, Windows, Paket und allen E2E-Stufen. Davor Tests unter macOS und Windows auf aufgelöste Ordner umgestellt (9adc4664a); „ERR_FAILED (-2)“ beim Laden des Fensters ist ein Flake, der auch auf Branches ohne Ollama auftritt.
- 2026-12-19, Review: abnehmen — `ollama` ist nach G29 nur als Chat registriert, die Probe nutzt nur `/api/version` und die Installationssuche, Modelle kommen geprüft aus tags und show, Konto fest „local“, Fake und Adapter laufen durch dieselbe Konformität; macOS- und Windows-Pfade nur aus der Doku (Abnahme in 12).
- 2026-12-19, Nacharbeit: Kommentar in `tests/unit/main/providers/conformance.test.ts` nennt, wo die Konformitätsprüfung von Ollama läuft (439abaab8). Nur lokal geprüft, CI steht aus.
- 2026-12-19, Orchestrator: Nacharbeit aus den Reviews und Merge von main (afba17575) volle CI grün auf ab3885d5c (Lauf 50507357497, macOS, Windows, Paket, alle E2E-Stufen).
- 2026-12-20, Nutzer: geschlossen. PR #126 in main (eb6fa67d6), CI grün. Offen: macOS- und Windows-Pfade der Installation nur aus der Doku, Abnahme auf den echten Systemen in 12.
