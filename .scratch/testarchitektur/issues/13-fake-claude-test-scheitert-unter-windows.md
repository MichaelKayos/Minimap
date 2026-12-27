# 13: Test „startet im Hintergrund, listet, stoppt und entfernt“ scheitert unter Windows

**Früher:** `testing/08`, davor `technik/42`, davor `architektur/20`

**What to build:** Der Test `Nachgebautes claude hinter dem echten Adapter > startet im Hintergrund, listet, stoppt und entfernt` in `tests/fake-claude/claude.test.ts` läuft unter Windows in die Zeitgrenze von 5 s und scheitert, auch einzeln.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der Test `Nachgebautes claude hinter dem echten Adapter > startet im Hintergrund, listet, stoppt und entfernt` in `tests/fake-claude/claude.test.ts` läuft unter Windows in die Zeitgrenze von 5 s und scheitert, auch einzeln.

## Was passieren sollte

Der Test ist unter Windows grün. Braucht der Ablauf dort länger, hat der Test eine passende Zeitgrenze, oder der Ablauf wird schneller.

## Schritte zum Nachstellen

1. Unter Windows 11 `npx vitest run tests/fake-claude/claude.test.ts`.
2. Der Fall scheitert nach etwa 5 s, die anderen beiden sind grün.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gesehen am 7. Dezember 2026 unter Windows 11 auf `feature/ai-workflow-board` (Stand `c3a97b0`), im Gesamtlauf und zweimal einzeln, auch ohne die damals offenen Änderungen. Die Maschine war dabei stark ausgelastet; in der CI unter Windows war der Unit-Test-Job grün. Im selben Gesamtlauf liefen auch `win32.test.ts` „findet die EXE …“ und `workflow.test.ts` „Feature bearbeiten …“ in die Zeitgrenze, einzeln waren sie grün. Der Test kam mit `02` (`ce85854`).
