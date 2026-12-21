# 04: Bereich „Routinen“ als Kern-Erweiterung

**What to build:** Eine Kern-Erweiterung `routines` bringt den Ribbon-Bereich „Routinen“ nach dem Feature Backlog mit Liste nach Zuständigen, Seite einer Routine und Editor, wie im Clickdummy abgenommen.

Plan: [Routinen](../spec.md), D1, D4, D5, D7, D10, D11, V3. Rezept `docs/howto/neue-kern-erweiterung.md`.

**Type:** task

**Blocked by:** 01, 03

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Kern-Erweiterung steht in `src/shared/plugins/routines/` mit dem Ribbon-Bereich `routines` (gemerkte ID, nie umbenennen, D7). `RIBBON_AREAS` ergibt `workspace, features, routines, inbox, workflows, explorer, workContexts, studio, monitor` (in `corePlugins` vor `inboxPlugin`, `before: 'workflows'`).
  - Prüfung: standard · Unit-Test auf `RIBBON_AREAS` · manual
- [ ] Die Liste gruppiert nach Zuständigen; eine Adresse ohne Kontakt steht als nackte ID (D1), ein Agent mit dem Namen seines Profils, wenn es eins gibt.
  - Prüfung: standard · Komponententest mit zwei Menschen, einem Agenten und einer Adresse ohne Profil · manual
- [ ] Jede Routine zeigt ihren Zustand als Wort aus 02, nie nur als Farbe (D4).
  - Prüfung: standard · Komponententest je Zustand · manual
- [ ] Die Seite einer Routine zeigt Titel, Zuständigen, Rhythmus, nächste Fälligkeit, letzte Erledigung, die Schritte als Markdown und die Knöpfe „Erledigt“ und „Neu zuweisen“; beide zeigen den Diff und schreiben erst auf Klick (D5, D11). Eine *ungültige* Routine bietet nur „Im Editor öffnen“.
  - Prüfung: standard · Komponententest: Diff erscheint, Schreiben erst nach Bestätigung · manual
- [ ] Der Editor legt Routinen an und ändert Titel, Zuständigen, Rhythmus, Beginn, Workflow oder Vorlage, Pause und Schritte; ein ungültiges `every` zeigt den Grund am Feld (D10).
  - Prüfung: standard · Komponententest · manual
- [ ] Eine Journey nach `docs/howto/e2e-journey.md`: Routine anlegen, als erledigt markieren, Zustand wechselt zu *erledigt*, die Datei enthält `last_done`.
  - Prüfung: standard · Journey grün mit simuliertem Anbieter · manual
- [ ] Alle Texte aus `src/shared/i18n/de/` und `src/shared/i18n/en/`.
  - Prüfung: standard · Katalogtest · manual
- [ ] Aussehen und Abstände entsprechen dem abgenommenen Clickdummy.
  - Prüfung: critical · Nutzer vergleicht in der laufenden App · manual

## Comments

- 2026-12-20 · Übergabe an den Autopilot.
