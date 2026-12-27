---
stage: verify
---
# 07: „Für diese Session erlauben“ im gemeinsamen Freigabeweg

**What to build:** Im gemeinsamen Freigabeweg eine Entscheidung „Für diese Session erlauben“ je Werkzeug ergänzen, für alle Anbieter.

**Type:** task

**Status:** resolved

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] `NativeAnswer` und die Ereignisse kennen die neue Entscheidung; der Hauptprozess prüft sie wie die übrigen.
- [x] Die Erlaubnis gilt je Werkzeug bis zum Schließen der Session, wird nie gespeichert und steht in der Session als Wort (G15).
- [x] Codex und Claude bilden die Option ab oder melden sie mit geschlossenem Grund als nicht unterstützt; `NativeDecision.vue` zeigt sie nur, wo sie unterstützt ist.
- [x] Deutsche und englische Texte im Katalog; Unit- und Komponententests.

## Comments
- 2026-12-19: Gebaut in Welle 1 (Commits df2d361b0, 690857000, 871bc3d5c), Prüfung am Ende. Die Erlaubnis hält der Hauptprozess je Session, deshalb gilt sie für jeden Anbieter ohne Protokolländerung; nur für Dateiänderungen, nie für Befehle. Zeile unter dem Eingabefeld: `NativeSessionWords.vue`, Ticket 08 ergänzt sie.
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3, 4 von 4. Alle Kriterien erfüllt, in „Nachprüfen“. Hinweis: Die Dateifreigabe gilt für `edit_file` und `write_file` zusammen. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
- 2026-12-19, Orchestrator: PR #126 bereit; volle CI grün auf 5e869a7ab (Lauf 50491535187, https://github.com/MichaelKayos/Minimap/actions/runs/50491535187) mit macOS, Windows, Paket und allen E2E-Stufen. Davor Tests unter macOS und Windows auf aufgelöste Ordner umgestellt (9adc4664a); „ERR_FAILED (-2)“ beim Laden des Fensters ist ein Flake, der auch auf Branches ohne Ollama auftritt.
- 2026-12-19, Review: abnehmen — `approve-session` wird im Hauptprozess wie `approve` geprüft und beim Anbieter auf `approve` abgebildet, die Erlaubnis lebt nur im Speicher und erlischt mit `closed`, steht als Wort unter dem Eingabefeld, Befehle bleiben ausgenommen; Texte und Tests vollständig.
- 2026-12-19, Nacharbeit: Eine Erlaubnis für die Session übersteht `connection-lost` und das Fortsetzen derselben Session mit Absicht: Sie gilt „bis zum Schließen“ (G15), und erst `closed` beendet sie.
- 2026-12-20, Nutzer: geschlossen. PR #126 in main (eb6fa67d6), CI grün. Offen: Eine Erlaubnis übersteht Verbindungsverlust und Fortsetzen derselben Session, sie endet erst mit dem Schließen (G15).
