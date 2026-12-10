---
stage: build
---

# 06: Worktree vorbereiten

**What to build:** Nach dem Anlegen kopiert Minimap die Dateien aus `.worktreeinclude` und führt die Befehle aus `.minimap/worktree.json` aus (sonst die Installation passend zur Lockdatei), sichtbar als Schritte im Aufbau.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Vorbereitung“; Hintergrund in der [Recherche](../research/best-practices-2026-12-09.md).

## Abnahmekriterien

- [ ] Ignorierte Dateien, die ein Muster in `.worktreeinclude` trifft, werden in den Worktree kopiert (Format wie bei Claude Code).
- [ ] `.minimap/worktree.json` mit `setup.windows` und `setup.posix`; Format in `docs/agents/issue-tracker.md` beschrieben.
- [ ] Ohne Befehle erkennt Minimap die Lockdatei und installiert (`npm ci`, `pnpm install`, `yarn`, `bun install`, `uv sync` …); ohne Lockdatei kein Setup-Schritt. `node_modules` wird nicht verlinkt.
- [ ] Neue Schritte im Aufbau: „Worktree wird angelegt“, „Dateien werden kopiert“, „Worktree wird vorbereitet“, mit aufklappbarer Ausgabe.
- [ ] Scheitert ein Schritt, steht er als *gescheitert* da mit „Trotzdem starten“ und „Abbrechen“; der Worktree bleibt.
- [ ] Die Einrichtung („Projekt einrichten …“) kennt `.minimap/worktree.json` nicht als Pflicht; die Einrichtungs-Session darf sie vorschlagen.
- [ ] Unit-Tests für Lockdatei-Erkennung und das Lesen von `worktree.json`; e2e für einen gescheiterten Setup-Schritt.

## Comments

**2026-12-10:** Gebaut in Welle 2 (Commits `0081be42`..`31fcf711`), Prüfung am Ende. Offen zur Entscheidung: Die Befehle aus `.minimap/worktree.json` (oder die Installation nach der Lockdatei) laufen ohne Rückfrage.

**2026-12-10:** Entscheidung Q34 (Nutzer): Vorbereitungsbefehle laufen erst nach Zustimmung je Ordner und Befehlsliste, lokal gespeichert; der Aufbau zeigt die Befehle mit „Ausführen“ / „Ohne Vorbereitung starten“. Wird in der Fix-Runde nach dem Review gebaut.
