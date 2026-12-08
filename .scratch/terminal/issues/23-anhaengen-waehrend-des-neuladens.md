# 23: Anhängen während des Neuladens: Das Terminal bleibt vermutlich leer

**What to build:** Lädt die Oberfläche neu, während ein Anhängen an eine Session noch läuft, startet der Hauptprozess das PTY vermutlich für einen Seitenaufruf, den es nicht mehr gibt. Das Anhängen der neu geladenen Seite meldet Erfolg ohne neuen Prozess, und das erste Bild fehlt. Aus dem Code gelesen, kein Test.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../technik/specs/fundament.md), Welle 0.

## Was passiert

Lädt die Oberfläche neu, während ein Anhängen an eine Session noch läuft, startet der Hauptprozess das PTY vermutlich für einen Seitenaufruf, den es nicht mehr gibt. Das Anhängen der neu geladenen Seite meldet Erfolg ohne neuen Prozess, und das erste Bild fehlt. Aus dem Code gelesen, kein Test.

## Was passieren sollte

Nach dem Neuladen zeigt das Terminal den Stand der Session.

## Schritte zum Nachstellen

1. Eine Session öffnen und sofort neu laden (Strg+R), bevor das Terminal etwas zeigt.

## Entwurf

- `src/main/ipc/routes/terminal.ts:48-69,112` prüft nach seinen `await` nicht, ob der Bereich des Fensters noch lebt. `terminals.ts:89-90` gibt für die neu geladene Seite `true` zurück, ohne neu zu starten. Der Hauptprozess hält keinen Bildschirminhalt.
- Den Bereich mit `scopeOf(asking)` vor dem ersten `await` festhalten und danach abbrechen, wenn er nicht mehr lebt.
- Zuerst mit einem Unit-Test gegen das Fake-PTY nachstellen. Lässt es sich nicht nachstellen: unter `## Comments` festhalten und Status `needs-info`.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch: Für einen beendeten Seitenaufruf startet kein PTY.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf (E2E-Stufe `fake`, einmal von Hand).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
