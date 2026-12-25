# 17: Ungültige Einträge einer Liste gehen beim Speichern verloren

**What to build:** Speichert Minimap eine Liste einer Release-Datei (Umfang, Freigabekriterien, Meldungen), fallen von Hand geschriebene Einträge weg, die es nicht lesen kann.

Plan: [Releases](../spec.md) · Entscheidung D11; Festlegung 9

**Anforderungen:** A12

**Type:** bug

**Status:** needs-triage

## Was passiert

Speichert Minimap eine Liste einer Release-Datei (Umfang, Freigabekriterien, Meldungen), fallen von Hand geschriebene Einträge weg, die es nicht lesen kann.

## Was passieren sollte

Schreiben ändert nur, was sich ändert (Festlegung 9): Ein Eintrag, den Minimap nicht versteht, bleibt an seiner Stelle stehen, oder das Speichern ist gesperrt und die Seite nennt Datei und Grund.

## Schritte zum Nachstellen

1. In einer Release-Datei unter `scope` von Hand einen Eintrag mit unbekannter Art ergänzen, zum Beispiel `- meilenstein: m1`.
2. In Minimap ein Feature in dieses Release ziehen und „Speichern …“ wählen.
3. Nach dem Speichern fehlt der Eintrag von Hand.

Nachgestellt am 2026-12-25 für `scope` am Kern: `changedRelease` (`src/shared/releases/write.ts`) schreibt die Liste aus den gelesenen Einträgen neu, die Datei gilt vorher als teilweise ungültig (`invalid-entry`), danach fehlt der Eintrag. Für `criteria` und `follow_ups` und für den Weg durch die Oberfläche ist es nicht nachgestellt.

## Abnahmekriterien

- [ ] Ein Test stellt den Verlust für `scope`, `criteria` und `follow_ups` nach und besteht nach der Korrektur.
  - Prüfung: critical · Unit-Tests in `tests/unit/shared/releases/`, vor der Korrektur rot · manual
- [ ] Der Diff vor dem Speichern zeigt keinen entfernten Eintrag, den der Nutzer nicht entfernt hat.
  - Prüfung: standard · Komponententest des Speicherns mit einem unlesbaren Eintrag · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Gefunden von den Gegenlesern des PR 284 (dort als Spannung zu Festlegung 9 genannt), nicht behoben.
