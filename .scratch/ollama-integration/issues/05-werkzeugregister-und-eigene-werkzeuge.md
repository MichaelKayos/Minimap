---
stage: verify
---
# 05: Werkzeugregister und eigene Werkzeuge

**What to build:** Ein Werkzeugregister für die eigene Schleife mit geschlossener Menge von Quellen und die Werkzeuge `read_file`, `list_dir`, `search`, `edit_file` und `write_file`, unabhängig von Ollama.

**Type:** task

**Status:** resolved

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
- 2026-12-19, Orchestrator: PR #126 bereit; volle CI grün auf 5e869a7ab (Lauf 50491535187, https://github.com/MichaelKayos/Minimap/actions/runs/50491535187) mit macOS, Windows, Paket und allen E2E-Stufen. Davor Tests unter macOS und Windows auf aufgelöste Ordner umgestellt (9adc4664a); „ERR_FAILED (-2)“ beim Laden des Fensters ist ein Flake, der auch auf Branches ohne Ollama auftritt.
- 2026-12-19, Review: abnehmen — Register mit geschlossener Quellenmenge, `foreign-mcp` immer mit Freigabe, Eingaben mit Valibot, Fehler als geschlossene Gründe, Pfade über den Datei-Port mit Grenze, Schreiben erst in `apply` mit Diff; Tests decken Grenzen, Verweise, mehrdeutiges `old`, vorhandene Datei und Kürzungen.
- 2026-12-19, Nacharbeit: Absolute Pfade unter Windows ohne Groß und klein (3bf0a4fa7, Regeln aus der Form des Arbeitsordners 1e8f28123); `search` mit `path` folgt einem Verweis im Arbeitsordner, sucht nur dort (Port `TextSearch` mit `scope`) und in einem ausdrücklich genannten `node_modules`, draußen bleibt `outside` (7f4a973df); `read_file` liest Ausschnitte über die neue Port-Methode `readLines` auch aus Dateien über 1 MB (bis 256 MiB, ab 1 MB ohne Gesamtzahl der Zeilen), `edit_file` bis 10 MiB (`EDIT_MAX_BYTES`, c4048459b). Nur lokal geprüft (Unit, Typecheck, Lint, `quality:change`), E2E und CI stehen aus.
- 2026-12-19, Nacharbeit nach der Re-Review: `search` über einen Verweis auf den Arbeitsordner selbst nennt Treffer mit `/` (`selbst/src/a.ts`, 07ab35c11); der Suchbereich vergleicht ohne Laufwerk nach NFC wie macOS und behält die Schreibung des Ziels (`targetEntry`, Kommentar an `pathRulesOf` berichtigt, 7a631fd82); `readLines` mit Regressionstests an den Stückgrenzen von 64 KiB (`\r` | `\n`, geteiltes UTF-8-Zeichen, Zeile genau am Stückende) und Kürzung auf ein Zeichen über `OWN_TOOL_LIMITS.lineLength` statt 65 536 (b5e057725). Nur lokal geprüft (Unit, Typecheck, Lint, `quality:change`), CI steht aus.
- 2026-12-19, Orchestrator: Nacharbeit aus den Reviews und Merge von main (afba17575) volle CI grün auf ab3885d5c (Lauf 50507357497, macOS, Windows, Paket, alle E2E-Stufen).
- 2026-12-20, Nutzer: geschlossen. PR #126 in main (eb6fa67d6), CI grün. Offen: Suche unter Verweisen, Lesen großer Dateien und Windows-Pfade kamen nach der Abnahme aus deren Befunden, ein zweites Review hat sie geprüft.
