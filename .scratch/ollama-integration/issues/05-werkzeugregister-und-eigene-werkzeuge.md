---
stage: verify
---
# 05: Werkzeugregister und eigene Werkzeuge

**What to build:** Ein Werkzeugregister für die eigene Schleife mit geschlossener Menge von Quellen und die Werkzeuge `read_file`, `list_dir`, `search`, `edit_file` und `write_file`, unabhängig von Ollama.

**Type:** task

**Status:** ready-for-agent

[Spec](../spec.md) · [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md)

## Abnahmekriterien

- [x] Das Register nimmt Werkzeuge aus einer geschlossenen Menge von Quellen (eigene, Minimap-MCP, später fremde MCP-Server) und kennzeichnet je Werkzeug, ob es eine Freigabe braucht (G8, G13).
- [x] Die Werkzeuge haben die Formen aus G14; Fehler sind geschlossene Gründe, die als Text ans Modell gehen.
- [x] Jeder Pfad wird vor dem Aufruf aufgelöst; außerhalb des Arbeitsordners, auch über Symlinks, wird abgewiesen (G4).
- [x] Schreiben geht über eine temporäre Datei und ist nie halb fertig (G16); `edit_file` und `write_file` liefern den Diff für die Freigabe.
- [x] Unit-Tests decken Grenzen, Symlinks, mehrdeutiges `old`, vorhandene Datei bei `write_file` und Kürzung der Ausgaben ab.

## Comments
- 2026-12-19: Gebaut in Welle 1 (Commits 20d057600, e3e53c6c5, eb8cf8af8, Merge 160b6a65e), Prüfung am Ende. 50 Unit-Tests grün, `quality:change` ohne Befund. `write_file` legt keine fehlenden Ordner an (Grund `missing`); `search` sucht festen Text ohne Groß-/Kleinschreibung.
- 2026-12-19, Orchestrator: CI grün auf d4e48f047 (Lauf 50478208963, https://github.com/MichaelKayos/Minimap/actions/runs/50478208963), nach einem Wiederholungslauf: Beim ersten Versuch scheiterte `jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs` mit „Fenster laden: ERR_FAILED (-2)“ vor dem Fall, beim zweiten bestand er (Flake, nicht von diesem Branch). Die E2E-Journey `mit-ollama-arbeiten` bestand in CI. `quality:change -- --base origin/main` ohne neuen Befund. Haken gesetzt für 1, 2, 3, 4, 5 von 5. Alle Kriterien erfüllt, in „Nachprüfen“. Von Hand prüfen: Startdialog und Chat mit einem echten Modell gegen den Clickdummy.
