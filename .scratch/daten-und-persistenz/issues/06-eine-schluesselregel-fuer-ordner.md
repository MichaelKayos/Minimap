# 06: Eine Schlüsselregel für Ordner in den App-Daten

**What to build:** Entscheiden, unter welchem Schlüssel ein Ordner in den App-Daten steht (`folderKey`, roher Pfad oder Vorsilbe), und ob und wie bestehende Einträge umziehen.

**Type:** grilling

**Blocked by:** 04

**Status:** needs-triage

## Befund

- Drei Regeln nebeneinander: `folderKey` (unter Windows klein und mit `/`, `src/shared/path-containment.ts:146`) in `src/main/autopilot/folder-entries.ts:17` und `src/main/git/setup-approval.ts:25`; der rohe Pfad in `src/main/windows/layout-store.ts:47`, `src/main/windows/window-state-store.ts:28`, `src/main/workflow/config-store.ts:24`, `src/main/environment/recent-items.ts:30`; eine eigene Funktion gleichen Namens mit Vorsilbe in `src/main/windows/workspace-library.ts:8` (`'folder:' + environment`).
- Folge: Derselbe Ordner in anderer Schreibweise (Groß und klein unter Windows, `\` und `/`) ist je Datei mal ein, mal zwei Einträge; Autopilot und Anordnung können so verschiedene Ordner sehen. Die Namensgleichheit in `workspace-library.ts:8` führt beim Lesen in die Irre.
- Ein Wechsel ändert den Schlüssel gespeicherter Daten und braucht eine Migration (siehe 05).

## Abnahmekriterien

- [ ] Die Regel ist entschieden und in `docs/architecture.md` oder einer ADR festgehalten, mit Begründung für Windows und macOS.
  - Prüfung: standard · Text nennt Regel, Ausnahmen und Umgang mit Bestandsdaten · manual
- [ ] Folgetickets für die Umstellung der Dateien sind angelegt, mit Test „Datei des heutigen Stands wird gefunden“.
  - Prüfung: standard · Tickets vorhanden · manual

## Comments
