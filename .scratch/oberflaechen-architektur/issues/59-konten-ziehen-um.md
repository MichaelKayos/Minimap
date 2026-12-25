# 59: Konten: ziehen um

**What to build:** Die Konten der Anbieter sind eine Erweiterung ohne eigenen Ordner: zwei Dialoge, der Abschnitt der Einstellungen und `stores/accounts` hängen an `accounts`.

**Type:** task

**Blocked by:** 31, 33, 39, 40, 41, 43

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 27, 56, 57, 58, 62, 67, 83

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 2 Dialoge, `settings/SettingsAccounts.vue`, `stores/accounts`, `use-provider-quota`. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Konten zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `accounts`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] Die zwei Dialoge kommen über den Behälter `dialogs`, der Abschnitt über den Behälter der Einstellungen; `App.vue` importiert `stores/accounts` nicht mehr, die Konten folgen als Mitläufer in `windowParts`.
  - Prüfung: standard · Erlaubnisliste ohne `accounts` · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `accounts`, und `npm run probe:remove -- accounts` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Folger über `windowParts` nach Entscheidung 83 nachgetragen, darum blockiert von 41 (Ticket 13).
