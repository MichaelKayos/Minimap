# 91: Die Quittung „Nacharbeit gestartet“ verschwindet mit der Prüfansicht

**What to build:** Unter Windows scheiterte `jobs/07-backlog-steuern/ticket-pruefen.e2e.mjs:159` › „gibt erst nach bestätigtem Schreiben zurück und startet höchstens eine neue Nacharbeit“ beim zweiten `confirmParallel` (nach dem Doppelklick): weder die Rückfrage „Einmal parallel starten“ noch die Quittung stand da. Einzeln lief der Fall grün.

**Type:** bug

**Status:** needs-triage

## Was passiert

- [Lauf 50606248143](https://github.com/MichaelKayos/Minimap/actions/runs/50606248143), „Windows / Electron (2/3)“, PR #265 auf `dedc7e7b3`: `expect(question.or(result)).toBeVisible()` nach 10 s ohne Treffer; die Wiederholung meldet „Wackelt (einzeln grün, ohne Trace)“.
- Der Seitenstand (`error-context.md` im Artefakt `electron-e2e-diagnostics-windows-2`) zeigt die Übersicht „Feature Backlog“ mit „Zu prüfen 0“: Die Rückgabe ist geschrieben, die Prüfansicht ist zu, und mit ihr `ReviewReceipt` aus `ReviewActions.vue`.
- Vermutung: Die Änderung der Datei (`stage: verify` → `build`) erreicht die Ansicht, bevor die Quittung gezeigt oder geprüft wird; auf einem langsamen Rechner gewinnt der Wächter. Beim ersten Fall („Fehlversuch“) blieb die Quittung stehen.

## Was passieren sollte

Die Quittung einer Rückgabe bleibt sichtbar, auch wenn das Ticket dadurch „Zu prüfen“ verlässt; der Test sieht sie unabhängig von der Reihenfolge von Schreiben und Wächter.

## Abnahmekriterien

- [ ] Die Ursache ist mit Trace oder Protokoll belegt (unter `## Comments`).
  - Prüfung: standard · Trace aus einem Flake-Lauf unter Windows · manual
- [ ] Ein Komponenten- oder Unit-Test zeigt: Verlässt das Ticket „Zu prüfen“ nach der Rückgabe, bleibt die Quittung für den Nutzer sichtbar.
  - Prüfung: standard · Komponententest · manual
- [ ] Der Fall läuft im Flake-Lauf unter Windows in allen Durchgängen grün; keine Quarantäne, keine längere Wartezeit.
  - Prüfung: standard · Link auf den Lauf · manual

## Comments
