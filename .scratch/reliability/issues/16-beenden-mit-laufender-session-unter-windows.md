# 16: Unter Windows endet die App mit laufender Session manchmal nicht

**What to build:** Unter Windows endet die App beim Beenden mit laufender Session manchmal nicht; nach `app.quit` steht nichts mehr im Protokoll, und das E2E-Gerüst beendet sie nach 15 s hart.

**Type:** bug

**Status:** needs-triage

## Was passiert

Unter Windows endet die App beim Beenden mit laufender Session manchmal nicht; nach `app.quit` steht nichts mehr im Protokoll, und das E2E-Gerüst beendet sie nach 15 s hart.

Gesehen im Dezember 2026 in E2E-Läufen des Branches `feature/agent-driven-interactions` (PR #75), in der Stufe `fake` (paralleler Lauf, Meldung `[harness] Die App endete nicht binnen 15 s und wird hart beendet.` aus `tests/e2e/support/harness.mjs`) und in der Stufe `real` (`tests/e2e/real/start.e2e.mjs`, Fälle mit Neustart). Dasselbe tritt auf `main` auf, es kommt also nicht aus dem PR. Nicht jedes Mal; unter Last häufiger.

Folge: Jeder Neustart mit laufender Session kann bis zu 15 s kosten, in Tests wie in der echten App (dort ohne harte Grenze).

## Was passieren sollte

Die App endet nach der Rückfrage beim Beenden (app-rahmen/27) zügig, auch wenn Sessions im Hintergrund weiterlaufen; der Ablauf in `src/main/app/quit-flow.ts` erreicht sein `app.quit()`, und der Prozess endet danach. Hängt ein Schritt, steht er mit Namen im Protokoll.

## Schritte zum Nachstellen

1. Unter Windows `npm run build:e2e`.
2. Einen E2E-Fall mit laufender Session und Neustart wiederholt laufen lassen, etwa `tests/e2e/real/start.e2e.mjs` oder die Stufe `fake` parallel (`npm run test:e2e:parallel`).
3. In der Ausgabe nach `Die App endete nicht binnen 15 s` suchen.

## Abnahmekriterien

- [ ] Ursache gefunden: welcher Schritt oder welcher Prozess (Hauptprozess, PTY-Helfer, Session-Kindprozess) das Ende hält, mit Messung.
- [ ] Ein Test stellt das Hängen nach und besteht nach der Behebung.
- [ ] Drei parallele E2E-Läufe unter Windows ohne die Meldung `Die App endete nicht binnen 15 s`.
- [ ] Hält ein Schritt beim Beenden länger als seine Zeitgrenze, steht sein Name im Protokoll.

## Comments
