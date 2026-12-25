# 70: Sessions aus den Listen der Anbieter und die Nebenablagen als Felder

**What to build:** Sessions, die Minimap nur über die Liste eines Anbieters kennt, werden Einträge des Registers, und die vier Nebenablagen werden Felder des Eintrags.

**Type:** task

**Blocked by:** 69

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 7, 75

**Anforderungen:** A9, A28

## Abnahmekriterien

- [ ] Hintergrund-Sessions von Claude (`claude agents --json`) und direkte Sessions von Codex und Gemini erscheinen als Einträge; hält sie ein Dienst außerhalb von Minimap, steht `holder: 'external'`.
  - Prüfung: standard · Test mit einer Liste aus `fixtures/` · manual
- [ ] `started-from.json`, `automatic-sessions.json`, `session-accounts.json`, `epic-sessions.json` und der Aliasindex werden Felder des Eintrags. Der Umzug läuft einmal, nur vorwärts, mit Sicherung der alten Dateien; ein zweiter Lauf ändert nichts (A28).
  - Prüfung: critical · Test mit einem Profil alter Form unter `fixtures/` · manual
- [ ] Kein Verweis geht verloren: Herkunft, „gestartet aus“, Konto und Epic einer Session sind nach dem Umzug dieselben wie davor.
  - Prüfung: critical · Test vergleicht vor und nach dem Umzug · manual

## Comments
