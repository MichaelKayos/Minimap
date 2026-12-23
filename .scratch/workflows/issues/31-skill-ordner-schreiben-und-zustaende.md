---
stage: verify
---

# 31: Skill-Ordner schreiben, Zustände und Entfernen

**What to build:** Der Hauptprozess liest den Zustand jedes Ziels (`.claude/skills/<name>/`, `.agents/skills/<name>/`), schreibt nach bestätigtem Diff und entfernt nur Ordner mit Marker, nach ADR 0035.

**Type:** task

**Blocked by:** 29, 30

**Status:** ready-for-agent

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S1, S4, S5, S12, S16 · ADR 0035 · Einstieg `src/main/workflows/skills/`, Dateizugriff über `src/main/ports/environment-files.ts`, Vertrag in `src/shared/contract/workflows.ts`

## Abnahmekriterien

- [x] Der Zustand je Ziel ist einer von *nicht eingerichtet*, *aktuell*, *veraltet*, *abweichend*, abgeleitet aus Marker, veröffentlichter Fassung und Fingerabdruck; ein Ordner ohne Marker gilt als fremd und wird nie geschrieben.
  - Prüfung: review · jeder Zustand mit Fake-Dateien; fremder Ordner gleichen Namens ergibt einen eigenen Grund · manual
- [x] Schreiben geht nur mit dem gezeigten Diff: Hat sich eine Datei seitdem geändert, kommt `file-changed` und nichts wird geschrieben; *abweichend* wird nur nach ausdrücklicher Bestätigung ersetzt.
  - Prüfung: review · Datei zwischen Diff und Bestätigung ändern, nichts wird geschrieben · manual
- [x] Beide Ziele sind echte Kopien ohne Symlink und werden einzeln geschrieben; ein Fehler in einem Ziel lässt das andere unverändert oder vollständig, nie halb.
  - Prüfung: review · Fehler beim zweiten Ziel simulieren · manual
- [x] Außerhalb der eigenen Ordner bleibt jede Datei Byte für Byte gleich; Minimap schreibt nie beim Öffnen, beim Start oder bei einer Veröffentlichung.
  - Prüfung: review · Prüfsummen aller übrigen Dateien unter `.claude/` und `.agents/` vor und nach dem Schreiben gleich · manual
- [x] Entfernen löscht nur Ordner mit Marker, in jedem gewählten Ziel; leere Elternordner bleiben.
  - Prüfung: standard · Ordner mit und ohne Marker nebeneinander · manual
- [x] Ist der Workflow umbenannt, bleibt der Name des Skills; der Zustand ist *abweichend* mit Grund `renamed`, und Umbenennen des Ordners geschieht nur auf Bestätigung.
  - Prüfung: standard · Umbenennung, dann Zustand und Umbenennen nach Klick · manual

## Comments

20.12.2026 · Gebaut in Welle 3 (`4dced1be5` … `4d523abb8`), Prüfung am Ende. `outdated` heißt: Markerfassung weicht von der angefragten Fassung ab; der Dialog (32) übergibt die neueste veröffentlichte Fassung und immer die Sprache. Ein Ordner mit Binärdatei oder Link gilt als fremd. Ohne gültige Fassung liefert der Zustand `not-published` mit `removable`.

20.12.2026 · Manuelle Prüfung (Person, Prüftiefe critical): in der App eine Skill-Datei zwischen Diff und Bestätigung ändern und sehen, dass nichts geschrieben wird; danach prüfen, dass unter `.claude/` und `.agents/` nur die eigenen Ordner neu sind.

20.12.2026 · Übergabe an den Autopilot.

20.12.2026 · Prüfung am Ende (Reviews, Feinschliff). Nachgebessert: eine von Hand gesetzte, gelöschte oder geänderte Zeile `disable-model-invocation` gilt als *abweichend* (`e67e57334`); ein Skill in der anderen Sprache derselben Fassung ist *aktuell* und meldet seine Sprache (`eb0dd40cc`); Test, dass Veröffentlichen, Öffnen und Lesen nie Skill-Ordner schreiben (`b745b9250`, `skills-schreibt-nie.test.ts`). Grenze: bei anderer installierter Fassung erkennt nur eine Zeile in `.agents/` die Handänderung; `removeRefusal` prüft nur den Fingerabdruck. Offen (P2): zwei Workflows mit gleichem abgeleiteten Namen, der zweite lässt sich nie speichern; ein Teilergebnis bei `not-published` zwischen zwei Zielen wird als Fehlschlag gemeldet. CI: grün auf `44275edc5` ([Lauf 50672176149](https://github.com/MichaelKayos/Minimap/actions/runs/50672176149)).

21.12.2026 · Politur nach der Impeccable-Kritik (23/40, `.impeccable/critique/`, lokal) und den offenen P2: eine Warteschlange für Bibliothek und Einrichtung, Teilergebnis bei zurückgezogener Fassung (`not-published` je Ziel), gleicher abgeleiteter Name bekommt `<name>-<8 Hex der ID>`, Entfernen sieht eine von Hand gesetzte Zeile `disable-model-invocation`, Feld `lost` (installierte Fassung gegen Platte). Geprüft: Unit-Tests der Bereiche (823), Typprüfung, oxlint, oxfmt, E2E `jobs/14-ablaeufe-fuer-agenten-entwerfen` lokal 3/3. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Von Hand: Skill-Dialog bei 1030 px mit beiden Zielen und Diff, Einrichtungsdialog mit Skill-Gruppe.
