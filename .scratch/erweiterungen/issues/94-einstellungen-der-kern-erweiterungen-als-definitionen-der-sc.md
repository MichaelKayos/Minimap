# 94: Einstellungen der Kern-Erweiterungen als Definitionen der Schicht

**What to build:** Die vier Einstellungen, die `harness-details` und `interactions` heute mit `definePlugin({ settings })` erklären, werden Definitionen im Format der Schicht. Die Kern-Erweiterungen, die `core.settings` halten, lesen und schreiben über die Schicht.

**Type:** task

**Blocked by:** 52, app-rahmen/120, app-rahmen/119, app-rahmen/133

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 101, 131, 132

**Anforderungen:** A14, A15, A28

Zeilen der Einordnung (4 von 67): `alwaysSaveLogs`, `harnessRules`, `interactionsDefault`, `interactionsSkill`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). Die Regeln je Projekt in `harnessRules` bleiben bis app-rahmen/136 am alten Ort. Die Einträge `settings` der Erlaubnisliste bleiben; sie fallen in Schritt 10 (65, 72, 84).

## Abnahmekriterien

- [ ] `alwaysSaveLogs`, der Teil `global` von `harnessRules`, `interactionsDefault` und `interactionsSkill` haben je eine Definition mit Geltung `app` im Namensraum ihrer Erweiterung.
  - Prüfung: standard · Test gegen die Tabelle der Einordnung · manual
- [ ] `interactionsDefault` trägt Rechte; sein strengster Wert ist `false` (E132).
  - Prüfung: critical · Regeltest aus app-rahmen/119; Test mit beschädigtem Wert · manual
- [ ] `harness-details` und `interactions` lesen und schreiben ihre Werte über die Schicht, `inbox` liest den Schalter `mcpServerInbox` des Kerns über sie; eine Änderung erreicht sie als Ereignis.
  - Prüfung: standard · Bestehende Tests dieser Erweiterungen laufen · manual
- [ ] Die Definitionen einer abgeschalteten Kern-Erweiterung fehlen in `settings.list`; ihre Werte bleiben liegen.
  - Prüfung: standard · Test mit dem Schalter der Erweiterung · manual
- [ ] Der Umzug ist ein Schritt des Mechanismus aus app-rahmen/120, mit Sicherung der alten Datei; kein Wert geht verloren, und ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/`: Werte vor und nach dem Umzug gleich, zweiter Lauf ohne Änderung · manual

## Comments
