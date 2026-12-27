---
stage: verify
---
# 10: Minimaps eigene MCP-Werkzeuge in der Schleife

**What to build:** Erweiterungswerkzeuge, Studio und Inbox-Mail als Quelle im Werkzeugregister, direkt im Prozess aufgerufen.

**Type:** task

**Blocked by:** 06

**Status:** resolved

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] Die Werkzeuge erscheinen im Register mit ihrer Quelle und werden ohne MCP-Client im Prozess aufgerufen (G12).
- [x] Mail-Werkzeuge laufen über `bindMail`; Freigaben folgen der Art des Werkzeugs.
- [x] Tests gegen den Fake mit einem Werkzeugaufruf je Quelle.
- [x] Ein Werkzeug gibt nie mehr Rechte, als die Session schon hat: wirksam ist die Schnittmenge (G28).

## Comments

- 2026-12-19, Orchestrator: gebaut in Welle 6, Prüfung am Ende. Commits d7863c4d4, 8271c37fc, ff7c34091, 396ad36b9, 286456aff, 9a3b6036c. Quellen `extensions`, `studio`, `mail` im Register, neue Anfrageart `tool` ohne Diff. Zu prüfen: Studio ist verdrahtet, wird aber heute keiner Ollama-Session angeboten (nur Studio-Sessions haben eine Studio-Freigabe); Erweiterungswerkzeuge nur, wenn der Erweiterungsordner im Arbeitsordner liegt (strenger als der MCP-Endpunkt, G4/G28); `minimap_send` fragt je Aufruf zusätzlich zur Mail-Freigabe; noch keine Sitzungsfreigabe je Werkzeug (folgt mit 11).
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3, 4 von 4. Alle Kriterien erfüllt, in „Nachprüfen“. Hinweis: `report_result` erscheint nur mit einer Studio-Freigabe, heute also in keiner Ollama-Session (G28). Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
- 2026-12-19, Orchestrator: PR #126 bereit; volle CI grün auf 5e869a7ab (Lauf 50491535187, https://github.com/MichaelKayos/Minimap/actions/runs/50491535187) mit macOS, Windows, Paket und allen E2E-Stufen. Davor Tests unter macOS und Windows auf aufgelöste Ordner umgestellt (9adc4664a); „ERR_FAILED (-2)“ beim Laden des Fensters ist ein Flake, der auch auf Branches ohne Ollama auftritt.
- 2026-12-19, Review: abnehmen — Erweiterungen, Studio und Mail stehen mit Quelle im Register und laufen im Prozess, Mail über `bindMail` mit Mail-Freigabe, die Schnittmenge wird beim Anbieten und bei jedem Aufruf geprüft, Schreiben und Senden fallen im Nur-Lesen-Profil weg; ein Test je Quelle.
- 2026-12-20, Nutzer: geschlossen. PR #126 in main (eb6fa67d6), CI grün. Offen: `report_result` des Studios ist aus Ollama-Sessions noch nicht erreichbar, weiter in 18 und 19.
