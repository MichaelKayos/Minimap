# 31: Explorer zieht vollständig um

**What to build:** Der Explorer ist der erste Bereich, aus dem der Rahmen nichts mehr importiert: Liste, Store und Statuswörter kommen über die Erweiterung `explorer`.

**Type:** task

**Blocked by:** 17, 25, 28

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 2 · Entscheidungen 1, 58, 67

**Anforderungen:** A4, A6, A21

Größe: 14 Dateien im Bereich, 2 davon importieren den Store `view`. Der Umzug ist das Muster für Stufe 5; das Rezept steht danach in `docs/howto/neue-kern-erweiterung.md`. Nicht hier: `explorer/FileGlyph.vue` in der Suche (Ticket 65).

## Abnahmekriterien

- [ ] Die Liste der Dateien in der linken Leiste ist eine Ansicht der Erweiterung `explorer`; ihr Store steht nicht mehr unter den Importen des Rahmens.
  - Prüfung: standard · Erlaubnisliste aus Ticket 17: keine Zeile mehr für `explorer`, außer den in Ticket 65 genannten · test
- [ ] Die Dateien des Bereichs, die den Store `view` importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `explorer`, und `npm run probe:remove -- explorer` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] `docs/howto/neue-kern-erweiterung.md` beschreibt den Umzug eines bestehenden Bereichs an diesem Beispiel, mit der Probe als letztem Schritt.
  - Prüfung: standard · Rezept gegen den Diff abgeglichen · manual
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
