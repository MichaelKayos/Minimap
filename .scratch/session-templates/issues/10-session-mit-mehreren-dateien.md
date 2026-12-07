# 10: Session mit mehreren markierten Dateien

**What to build:** „Neue Session mit Datei…“ im Explorer nimmt alle markierten Dateien als Erwähnungen (`@a @b …`) in den Prompt, wenn die angeklickte Datei zur Mehrfachauswahl gehört.

**Type:** task

**Blocked by:** 08, dateien/24

**Status:** needs-triage

## Abnahmekriterien

- [ ] Ist die angeklickte Datei Teil einer Mehrfachauswahl, setzt „Neue Session mit Datei…“ alle markierten Dateien als Erwähnungen in den Prompt (Reihenfolge wie im Baum), an den Anfang oder an die Stelle von `{{datei}}`/`{{file}}`; markierte Ordner und nicht erwähnbare Einträge fallen weg.
- [ ] Ist sie nicht Teil der Auswahl, gilt wie bisher nur die angeklickte Datei.
- [ ] Der Menüeintrag nennt bei mehreren Dateien deren Zahl (z. B. „Neue Session mit 3 Dateien…“).
- [ ] Tests für Einsetzen mehrerer Erwähnungen (mit und ohne Platzhalter) und für die Auswahl-Regel; e2e mit Mehrfachauswahl.

## Comments

- Entscheidung des Nutzers (2026-12-07): alle markierten Dateien als Erwähnungen. Hängt an der Mehrfachauswahl aus dateien/24 (PR #26, `targets` im Kontextmenü); erst umsetzbar, wenn beide Zweige zusammen sind.
