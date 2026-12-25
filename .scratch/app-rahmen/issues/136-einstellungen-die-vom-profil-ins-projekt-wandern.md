# 136: Einstellungen, die vom Profil ins Projekt wandern

**What to build:** `ollamaFolderModels`, die Regeln je Projekt aus `harnessRules` und die lokale `workflow.json` des Profils bekommen ihre eine Ablage im Projektordner unter `.minimap/` (E135).

**Type:** task

**Blocked by:** 120, erweiterungen/94

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 101, 135, 179

**Anforderungen:** A14, A28

Zeilen der Einordnung (2 von 67): `ollamaFolderModels`, `workflow.json (Profil)`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). Entschieden mit E179: Ein absoluter `worktreeLocation` bleibt als eigene lokale Einstellung im Profil; `ollamaFolderModels` und die Regeln je Projekt wandern wie `workflow.json` nur auf Klick. Den Klick für `workflow.json` gibt es heute als `workflow.storeConfigInRepo`.

## Abnahmekriterien

- [ ] `ollamaFolderModels` und die Regeln je Projekt aus `harnessRules` haben je eine Definition mit Geltung `folder` ohne „lokal“; fehlt ein genanntes Modell auf dem Rechner, gilt `ollamaModel`.
  - Prüfung: standard · Test mit einem Modell, das lokal fehlt · manual
- [ ] Die lokale `workflow.json` im Profil entfällt: Gibt es `.minimap/workflow.json`, gilt nur sie. Bis zum Umzug liest Minimap die lokale Datei als Altbestand.
  - Prüfung: critical · Test je Fall: nur lokal, nur im Projekt, beide · manual
- [ ] Ins Projekt schreibt der Umzug nur auf Klick des Nutzers; ohne Klick ändert Minimap keine Datei im Repo.
  - Prüfung: critical · Test: Start mit altem Profil, Arbeitsbaum unverändert · manual
- [ ] `worktreeLocation` steht im Projekt nur als relativer Pfad; einen absoluten schreibt der Umzug nicht ins Projekt: Er bleibt als eigene Definition mit Geltung `folder` und „lokal“ im Profil und geht vor (E179).
  - Prüfung: critical · Test mit relativem und absolutem Ort: Der absolute steht nach dem Umzug im Profil und gilt · manual
- [ ] Nach dem Umzug ist die alte Ablage gesichert und wird nicht mehr gelesen; kein Wert geht verloren.
  - Prüfung: critical · Test vergleicht vor und nach dem Umzug · manual

## Comments
