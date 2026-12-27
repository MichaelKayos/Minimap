# 13: Handproben für Sandbox-Projekte

**What to build:** Die Abläufe, die kein Test abdeckt, einmal von Hand prüfen und Befunde als Tickets anlegen.

**Type:** review

**Status:** needs-triage

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md).

Stand beim Merge: Der Job „Plattform (macos)“ lief für diesen PR nie zu Ende; auf dem gemergten Commit fand er keinen Runner. Unter macOS ist also nichts geprüft.

## Abnahmekriterien

- [ ] „Behalten …“ mit dem echten Ordnerdialog und auf ein zweites Laufwerk
  - Prüfung: critical · Projekt samt Worktrees am neuen Ort · manual
- [ ] Löschen und Behalten, während Explorer oder ein Editor den Ordner hält
  - Prüfung: critical · nichts verloren, Grund sichtbar · manual
- [ ] Löschen mit echter laufender Session und mit direktem Terminal
  - Prüfung: critical · nur Eigenes endet · manual
- [ ] `claude` im eigenen Terminal gestartet, dann beenden: Die Sandbox bleibt als „Nicht gelöscht“
  - Prüfung: critical · Session läuft weiter · manual
- [ ] Abmelden von Windows: Eine geänderte Sandbox bleibt als „Verwaist“
  - Prüfung: critical · nächster Start · manual
- [ ] Beenden aus dem Tray ohne Fenster; einen langen Umzug abbrechen
  - Prüfung: critical · nichts verloren · manual
- [ ] „Behalten …“ und Löschen einer Sandbox, zu der eine Erweiterung Daten abgelegt hat
  - Prüfung: standard · Daten am neuen Ort, beim Löschen als Änderung gezählt · manual
- [ ] Anlegen, Behalten und Löschen unter macOS und Linux
  - Prüfung: critical · samt Verknüpfungen · manual

## Comments
