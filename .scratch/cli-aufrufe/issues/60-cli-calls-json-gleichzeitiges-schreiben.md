---
stage: closed
---

# 60: `cli-calls.json` bei gleichzeitigem Schreiben zweier Prozesse

**What to build:** Schreiben die App und der Autopilot der Kommandozeile zugleich in `cli-calls.json`, geht keine Änderung verloren, und ein laufender Prozess bemerkt die Änderung des anderen.

**Type:** task

**Status:** wontfix

Aus der Umsetzung von 56. Der Autopilot der Kommandozeile schreibt die Datei nur beim Umzug alter Werte; der Fall ist selten.

## Einstiegspunkte (Stand 8937986f4)

- `src/main/stored-file/index.ts`: `createStoredState` merkt den Stand bis zum eigenen nächsten Schreiben
- `StoredFile` in `src/main/ports/call-files.ts`: `update` ohne Sperre zwischen Prozessen
- `src/main/app/autopilot-cli.ts`

## Abnahmekriterien

- [ ] Zwei Prozesse, die verschiedene Teile zugleich ändern, behalten beide Änderungen, oder einer meldet `unsaved`.
  - Prüfung: standard · Test mit zwei Ständen über derselben Datei · manual
- [ ] Die Entscheidung, ob ein laufender Prozess fremde Änderungen neu liest, steht im Ticket und ist umgesetzt.
  - Prüfung: review · manual

## Comments

- 2026-12-23 (Nutzerentscheidung): Nicht bauen. Der Autopilot der Kommandozeile schreibt die Datei nur beim einmaligen Umzug alter Werte, der Fall ist sehr selten.
