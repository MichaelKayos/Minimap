---
stage: verify
---

# 02: Diff einer Datei am Port lesen

**What to build:** Der Port `GitCli` liefert den Diff einer Datei seit der Abzweigung und den ihrer offenen Änderungen; der vorhandene Leser der Git-Leiste liefert die Hunks mit Zeilennummern.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q2, Q11, Q21, Q75. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Vergleich nutzt `diffLinesOf`, `DiffView` und `MAX_PATCH_BYTES` aus `src/shared/git/diff-lines.ts` wie die Git-Leiste (Q21). Ein abgeschnittener Patch gilt beim Prüfen als „Zu groß“.
- [x] Befehle mit Namen am Port, wie im ADR aus 01: committet `diff --no-color --no-ext-diff --no-textconv -M <basis>...<branch> -- <datei>` im Hauptordner, offen `diff --no-color --no-ext-diff --no-textconv HEAD -- <datei>` im Ordner des Worktrees; eine nicht verfolgte Datei kommt als ganz neu, ohne `git`.
- [x] Die Route liefert DiffView oder einen geschlossenen Grund (too-large, binary, unreadable, unknown-worktree, unknown-base). 5 000 Zeilen und MAX_PATCH_BYTES sind inklusive. Die nächste Zeile, das nächste Byte und unvollständige Patches liefern too-large.
- [x] Namen von Branch, Basis und Pfad, die Git als Option lesen könnte, starten kein `git` (`src/shared/git/ref-name.ts`).
- [x] Gelesen wird nur auf Anfrage der Ansicht, nie in einem eigenen Abstand.
- [x] Aufzeichnungen in `fixtures/git/diff-lines.json` erweitern (Umbenennung, gelöscht, neu, binär, CRLF, kein Zeilenende am Schluss); Unit-Tests für Leser, Adapter und Route; Vertrag mit Valibot.
- [x] Für Umbenennungen beide validierten Pfade übergeben. Neue Dateien ausschließlich innerhalb des Worktrees lesen. Tests für ungültige Refs, ausbrechende Pfade, Symlinks und beide Grenzwerte belegen, dass kein Fremdpfad gelesen wird.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · b6c25ce49 · gebaut in Welle 2, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
