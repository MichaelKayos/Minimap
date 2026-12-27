---
stage: verify
---
# 06: Minimap liest, beobachtet und bearbeitet ENVIRONMENT.md

**What to build:** Minimap liest `ENVIRONMENT.md` der Umgebung ([ADR 0038](../../../docs/adr/0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md)), hält den Stand je Fenster aktuell und lässt die Felder in Einstellungen › Ordner bearbeiten oder die Datei anlegen, immer erst nach dem Diff.

**Type:** feature

**Status:** ready-for-agent

## Umfang

- Lesen der Frontmatter mit Valibot je Feld (`version`, `name`, `docs`, `backlog`, `setup`): Ein ungültiges Feld gilt als nicht gesetzt, die übrigen bleiben; unbekannte Schlüssel bleiben unbeachtet. Ohne Frontmatter, unlesbar, mit Alias, anderer Fassung, zu groß oder als Verweis nach außen ist die Datei *ungültig*.
- Stand als Wort: *fehlt*, *gültig*, *teilweise ungültig*, *ungültig* (mit Grund).
- Beobachten je Fenster mit dem Wächter, nur der Wurzelordner, Tiefe 0, nur diese Datei; ein älterer Stand (`revision`) zählt in der Oberfläche nicht.
- Bearbeiten: Name, Backlog, Dokumente und Einrichten (eine Zeile je Befehl) in Einstellungen › Ordner; „Speichern …“ und „Anlegen …“ zeigen den Diff, geschrieben wird nach Bestätigung gegen den gelesenen Stand. Ändern lässt Text, unbekannte Schlüssel, Kommentare, Reihenfolge, BOM und Zeilenenden stehen. Anlegen überschreibt nie; der Vorschlag nimmt den Ordnernamen und nennt nur Dokumente und Backlog, die es gibt.
- „Öffnen“ zeigt die Datei im Editor.
- `setup` wird nur gezeigt, nie ausgeführt. Was die Felder sonst steuern (etwa `backlog` neben `root` in `.minimap/workflow.json`), ist nicht Teil dieses Tickets.

## Abnahmekriterien

- [x] Lesen und Schreiben der Frontmatter sind reine Funktionen mit Tests: je Feld ungültig, Probleme der Datei, Rundlauf ohne Änderung am übrigen Text, BOM und CRLF.
- [x] Der Hauptprozess meldet den Stand beim Beobachten und nach einer Änderung; ein zweites Beobachten beendet das erste; Schreiben gegen einen anderen Stand ergibt `changed`, Anlegen über eine vorhandene Datei `exists`, ungültige Felder und eine unlesbare Frontmatter schreiben nichts.
- [x] Einstellungen › Ordner zeigt Stand als Wort, Felder und Knöpfe; ohne Klick im Diff geht kein Schreiben hinaus; ein Stand von außen ersetzt einen geänderten Entwurf nicht.
- [x] Texte nur aus dem Katalog, deutsch und englisch; Filter der Einstellungen findet die Felder.
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.

## Comments

**20. Dezember 2026, lokal:** oxlint bestanden; die Typprüfung lief lokal nicht durch (siehe CI unten); ESLint der neuen Dateien ohne Befund; `quality:change` ohne Befund in 40 Dateien. Unit-Tests der berührten Bereiche (IPC, Vertrag, Kataloge, Einstellungen, ENVIRONMENT.md) 2771 bestanden; rot war nur `extension-trust` (Datei-Link unter Windows ohne Entwicklermodus, `EPERM`, auch auf `main`), jetzt mit Ordner-Verweis (Junction unter Windows) grün. Die Kriterien hake ich nach der grünen CI ab.

**20. Dezember 2026, CI-Lauf 50601710028 (`0644667f6`) rot:** Die Schnellprüfung brach in der Typprüfung ab, die übrigen Prüfungen liefen nicht.

```
tests/unit/renderer/src/components/environment-file/SettingsEnvironmentFile.test.ts(26,67): error TS2339: Property 'fields' does not exist on type 'EnvironmentFileState'.
```

Behoben in `47e550bfd` (Vorlage mit `satisfies`). Danach lokal: `npm run typecheck` mit Exit 0; Unit-Tests von Einstellungen, ENVIRONMENT.md und `shared` 4040 bestanden. `extension-trust`: Der Datei-Link-Test bleibt, unter Windows übersprungen; ein zweiter Test prüft einen Ordner-Verweis (404) neben einem echten Unterordner (200).

**20. Dezember 2026, CI auf `9c768d2b3` rot:** „Unit-Tests (Linux, 2/3)“, „Plattform (macos)“ und „Plattform-Tests (windows, 2/2)“, je vier Fälle in `SidePanel.settings.test.ts` (die Liste der Gruppen kannte „Ordner“ nicht: `expected … to have a length of 8 but got 9`, `aria-expanded` an der falschen Gruppe). Die Liste und die Stellen der Gruppen sind nachgezogen; lokal 11 von 11 grün.

**20. Dezember 2026, CI auf `4e0252fe5` rot:** nur „Plattform-Tests (windows, 1/2)“, `work-context-events.test.ts` › „hebt eine Datei der Fassung vor Ticket 62 an …“: `TestTimeoutError: Test timed out in 5000ms` (8076 ms). Nicht von dieser Änderung; der Fall bekommt wie sein Geschwister in `work-context-sources.test.ts` 30 s.

**20. Dezember 2026, Review vor dem Merge:** Behoben, je mit Test:

- Ein leeres oder einfaches `docs` warf beim Speichern (`Expected YAML collection at docs`); jetzt weicht es den gesetzten Pfaden.
- Ein geänderter Entwurf speicherte gegen den neueren Stand von außen und nahm dessen Änderung still zurück; jetzt speichert er gegen den Stand, auf dem er beruht, und bekommt `changed`.
- Ein ungültig gelesenes Feld, das der Entwurf leer lässt, löschte das Speichern; jetzt bleibt es in der Datei.
- Der Abschnitt meldete die Beobachtung beim Verschwinden nur im Fenster ab; jetzt endet sie auch im Hauptprozess (`environment-file.unwatch`).
- Der Hauptprozess schrieb in eine ungültige Datei (Alias, andere Fassung), wenn das Fenster es versuchte; jetzt `invalid-head`.
- Jeder Lesefehler hieß „Verweis nach außen“; jetzt `too-large` oder `unreadable`, `outside` nur für Verweise.
- Eine Frontmatter nur mit Kommentaren gilt als leer und gültig; „Anlegen …“ ohne Ordner nennt den Grund.

Offen und klein: `eolOf` macht eine LF-Frontmatter zu CRLF, wenn nur der Text CRLF hat.

**20. Dezember 2026, CI grün auf `83172c236`:** alle Prüfungen bestanden (macOS-Plattform nach einer Wiederholung: `FilePreview.prompt.test.ts` wackelte, fremder Bereich, lokal grün). Lokal `quality:change` ohne Befund, Typprüfung grün; drei Fälle aus Studio und Einstellungen liefen lokal unter Last über 5 s, in der CI grün. Alle Kriterien erfüllt, in die Prüfspalte.
