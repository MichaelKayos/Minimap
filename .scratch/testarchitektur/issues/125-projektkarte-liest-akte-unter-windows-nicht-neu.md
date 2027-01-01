# 125: Test zur gesperrten Akte der Projektkarte ist unter Windows rot

**What to build:** Die Ursache ist gefunden, und der Test besteht unter Windows verlässlich. Ist es ein Fehler der App, ist er behoben.

**Type:** bug

**Status:** needs-triage

## Befund

Auf #428 (`c1e410b8b5`) scheiterte im Job „Plattform-Tests (windows, 2/2)“ `tests/unit/main/project-map/closed-records.platform.test.ts`, Fall „nennt die Liste der Zugangsdaten jetzt eine Akte, ist sie weg, und alles andere wird neu gelesen“. Erwartet waren neu gelesene Akten `pr-a.md` und `pr-c.md`, gelesen wurden `pr-b.md` und `pr-c.md`. Die Prüfung davor bestand: Der Titel der gesperrten Akte `pr-b` war verschwunden.

Nur ein Lauf ist belegt. Ob der Test wackelt oder die App unter Windows `pr-a` nicht neu liest und `pr-b` noch öffnet, ist offen. Der Fall gehört zu remote-control/538.

## Abnahmekriterien

- [ ] Die Ursache steht mit Beleg im Ticket: Test oder App.
  - Prüfung: review · Wiederholte Läufe unter Windows · manual
- [ ] Eine Akte, die jetzt zu den Zugangsdaten zählt, liest die Projektkarte unter Windows nicht mehr; alle anderen liest sie neu.
  - Prüfung: critical · Derselbe Test, mehrfach grün unter Windows, ohne gelockerte Erwartung · manual

## Comments
