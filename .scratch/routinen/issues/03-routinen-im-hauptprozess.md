# 03: Routinen im Hauptprozess lesen, beobachten und schreiben

**What to build:** Der Hauptprozess liest und beobachtet `.minimap/routines/` einer Umgebung und schreibt „Erledigt“, „Neu zuweisen“, „Ändern“ und „Anlegen“ nach dem Diff mit `expect` gegen den gelesenen Stand.

Plan: [Routinen](../spec.md), D3, D5, D11, V7, V9. [ADR 0043](../../../docs/adr/0043-routinen-als-markdown-dateien-in-minimap.md). Muster: `src/main/agent-profiles/`.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `src/main/routines/` liest alle `*.md` in `.minimap/routines/` über den Port `environment-files` und liefert je Datei eine Routine oder ihren Grund (D3). Ein fehlender Ordner ist eine leere Liste, kein Fehler.
  - Prüfung: standard · Unit-Tests mit dem Fake des Ports unter `tests/fakes/`: leerer, fehlender und gemischter Ordner · manual
- [ ] Der Ordner wird beobachtet; eine Änderung von außen (Editor, `git pull`) erscheint ohne Neustart. Rezept `docs/howto/beobachtetes-ding.md`.
  - Prüfung: standard · Test ändert eine Datei im Fake und erwartet die neue Liste · manual
- [ ] „Erledigt“, „Neu zuweisen“, „Ändern“ (Editor, auch Pausieren) und „Anlegen“ sind getrennte Anfragen. Jede liefert zuerst den Diff; erst die Bestätigung schreibt mit `files.update(env, entry, change, { expect })` gegen den gelesenen Stand (D5, D11). Hat sich die Datei inzwischen geändert, schreibt nichts, und das Ergebnis nennt einen Grund aus einer geschlossenen Menge.
  - Prüfung: review · Tests für Schreiben, veränderte Datei und ungültige Datei; Review prüft, dass kein Pfad ohne `expect` schreibt · manual
- [ ] „Erledigt“ schreibt `last_done` (heute, Ortszeit) und `last_done_by`; ohne Zuordnung „ich“ ist das `human:owner` (V7). Es gibt keinen Verlauf in der Datei oder in den App-Daten.
  - Prüfung: standard · Test prüft beide Zeilen und dass sonst nichts geändert ist · manual
- [ ] „Anlegen“ schreibt nur eine neue Datei mit freier ID und überschreibt nie eine bestehende.
  - Prüfung: standard · Test mit bestehender ID · manual
- [ ] Minimap committet nichts; eine ungültige Datei wird von keiner Anfrage geschrieben.
  - Prüfung: standard · Test · manual
- [ ] Der Vertrag zwischen Haupt- und Renderer-Teil prüft Ein- und Ausgaben mit Valibot (`docs/howto/anfrage-oder-ereignis.md`).
  - Prüfung: standard · Vertragstest · manual

## Comments

- 2026-12-20 · Übergabe an den Autopilot.
