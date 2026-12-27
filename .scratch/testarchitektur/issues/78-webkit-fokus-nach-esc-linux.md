# 78: WebKit verliert unter Linux den Fokus nach Esc in der großen Tabelle

**What to build:** Die Ursache des Fokusverlusts im Web-Smoke unter WebKit/Linux ist geklärt, und Linux fährt die Web-Gruppe im Flake-Lauf wieder mit.

**Type:** task

**Status:** needs-triage

[testarchitektur/67](67-rauchtest-im-browser-scheitert-unter-linux.md) nahm Linux aus der Web-Gruppe des Flake-Laufs (`flakes.yml`, `groups: fake`), weil der Fokus nach Esc in der großen Tabellenansicht unter WebKit/Linux verloren geht; die Ursache blieb offen. Die breitere Linux-Schrift (`.split-tools` 68 px statt 40) ist geklärt und behoben.

## Abnahmekriterien

- [ ] Ursache unter `## Comments`, ein Test stellt sie nach.
  - Prüfung: review · manual
- [ ] Linux fährt `fake,web` im Flake-Lauf, und der nächste Lauf ist für die Web-Gruppe grün.
  - Prüfung: CI · manual

## Comments
