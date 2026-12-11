# 04: Chats, Nachrichten und Profile aus Dateien lesen

**What to build:** Der Hauptprozess liest `.minimap/chats/` und `.minimap/agents/` mit Valibot-Schemas, beobachtet sie mit einem Watcher je Umgebung und liefert ein Read-Model; was bei der Baseline schon da ist, ist Historie.

**Type:** task

**Status:** needs-triage

Plan: [spec.md](../spec.md), §4, Q3, Q4, Q10, Q21, MI-01, MI-02, MI-11.

## Abnahmekriterien

- [ ] Schemas für `thread.md`, Nachricht und Agentenprofil wie in §4 (mit `references[].kind` `epic`, `feature`, `ticket` aus Q32); ungültige Teile fallen auf Standardwerte, ungültige Dateien werden mit Grund diagnostiziert, nie geworfen.
- [ ] Ein Watcher je Umgebung; Fenster teilen das Read-Model. Eine extern geschriebene gültige Nachricht erscheint ohne Neustart (MI-01).
- [ ] Pfade nur unterhalb der Umgebung: kein `..`, keine absoluten Pfade, kein Symlink nach außen (MI-11).
- [ ] Baseline: beim ersten Öffnen, nach Branchwechsel und nach Verlust des Journals ist alles Vorhandene Historie und startet nichts (Q10). Das Read-Model kennzeichnet, was danach neu ist.
- [ ] Ergebnisse statt Ausnahmen (`Refused<…>` mit geschlossener Menge von Gründen).
- [ ] Unit-Tests für Schemas und Pfadprüfung; Integrationstest mit echtem temporärem Ordner (atomares Umbenennen, Schreiben in Stücken, doppeltes Ereignis, gelöschter Chat).

## Comments
