---
stage: verify
---

# 01: ADR: Zeilen-Diff zum Prüfen, nur lesend

**What to build:** Entschieden im Grilling (`verified-delivery/01`, Q2): Ein neues ADR erlaubt `git diff` für den Zweck „Änderungen eines Worktrees zum Prüfen zeigen“, nur lesend, und grenzt den Zugriff von der Git-Leiste ab (ADR 0022).

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q2, Q11, Q20, Q21. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** verified-delivery/02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Das ADR steht unter `docs/adr/` mit der nächsten freien Nummer und nennt Zweck, die erlaubten Befehle mit Optionen (`--no-color --no-ext-diff --no-textconv -M`, `--literal-pathspecs`) und was ausgeschlossen bleibt (Stage, Commit, Hunks verwerfen, Merge, Push).
- [x] ADR 0016 verweist unter „Folgen“ auf das neue ADR, wie heute auf ADR 0017.
- [x] `PRODUCT.md`, „Not in version 1“, unterscheidet den lesenden Worktree-Vergleich von den Aktionen im Hauptordner (ADR 0022).
- [x] Das ADR hält fest: nur Worktrees (Q11); offene Änderungen im Ordner des Worktrees, committete gegen die Abzweigung.
- [x] Die Grenze aus Q75 gilt auch für nicht verfolgte Dateien. Verweise auf die bestehende Git-Leiste und den neuen ADR lassen sich aus einem frischen Checkout auflösen.

## Comments

- 2026-12-15 · Die lokale, nicht versionierte Wissensbasis DEC-0006 kann der Maintainer ergänzen. Sie ist keine Voraussetzung für den Build.

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · a043a108b · gebaut in Welle 1, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Tests für die Pfadwache `reviewPath` (Traversal, absolute Pfade, Windows-Trenner, Groß/Klein) (6d6bbe5de)
