---
stage: verify
---
# 09: Einstellungen für Ollama

**What to build:** Unter Einstellungen → Anbieter einen Eintrag für Ollama mit Zustand, Version, Port, Standardmodell und Kontextgröße je Modell.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] Zustand als Wort mit Version; Port und Kontextgröße je Modell nur „Für alle Ordner“, das Standardmodell auch „Für diesen Ordner“ (G23).
- [x] Gespeichert nach dem Rezept `docs/howto/gespeicherte-einstellung.md`, ungültige Werte fallen auf Vorgaben zurück.
- [x] Deutsche und englische Texte; Komponententests.

## Comments

- 2026-12-19, Orchestrator: gebaut in Welle 5, Prüfung am Ende. Commits e90cab3cd, 6416bd816, 403461f63, 828060458, 34f8e4a55, Merge 8b7635c54. Neue Einstellungen `ollamaPort`, `ollamaModel`, `ollamaFolderModels`, `ollamaContexts`; Route `ollama.status`. Abweichungen: die Ollama-Felder speichern sofort (wie die MCP-Gruppe), nicht über „Speichern“; der Eintrag prüft Ollama beim Erscheinen (nur `/api/version` und Modellliste); Port 1–65535; ein Kontext außerhalb des Bereichs springt ohne Hinweis zurück. `setupPolicy` und der Router-Hinweis sind unverändert in eigene Dateien gezogen (max-lines).
- 2026-12-19, Orchestrator: nach dem Merge von main (bf24c5784, Einstellungen neu gebaut) liegt der Eintrag als eigener Abschnitt „Anbieter › Ollama“ (`SETTINGS_GROUPS.providers`) in den Zeilen von main; Bereichswörter „Alle Ordner“ und „Dieser Ordner“; ungültige Zahlen werden wie in main markiert und nicht gespeichert (statt zurückzuspringen).
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3 von 3. Alle Kriterien erfüllt, in „Nachprüfen“. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
