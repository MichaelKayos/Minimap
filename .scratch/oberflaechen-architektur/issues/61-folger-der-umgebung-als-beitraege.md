# 61: Die Folger der Umgebung als Beiträge

**What to build:** `use-environment-followers` und `use-environment-lifecycle` bleiben Rahmen und verlieren ihre Importe von Bereichen: Jeder Bereich meldet seine Folger über seine Erweiterung an.

**Type:** task

**Blocked by:** 26, 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 57, 58

**Anforderungen:** A1, A4, A21

`use-environment-followers` zieht heute 36 Stores nach.

**Geteilte Dateien:** `composables/use-environment-followers`, `use-environment-lifecycle`; jede Erweiterung ändert nur ihren Eintrag `followers`.

## Abnahmekriterien

- [ ] Beide Composables importieren keinen Store eines Bereichs; jeder der heute 36 Stores folgt über `followers` seiner Erweiterung.
  - Prüfung: standard · Importe beider Dateien in Bereiche: 0 · manual
- [ ] Die Reihenfolge bleibt: erst die Folger des Kerns, dann die der Erweiterungen in Startfolge, dann die Befehle.
  - Prüfung: standard · Unit-Test der Reihenfolge · test
- [ ] Nach dem Öffnen und Wechseln einer Umgebung zeigen alle Bereiche denselben Stand wie vorher.
  - Prüfung: critical · E2E-Kern und `--affected` grün · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, mit Entscheidung 79 ist `use-recent-opens` Rahmen. `use-environment-followers` nutzt es als einzige Datei; seine drei Importe in Bereiche (`session-panes`, `workflow-navigation`, `workflow-state`) gehören mit hierher.
