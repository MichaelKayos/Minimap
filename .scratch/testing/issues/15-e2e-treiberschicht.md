---
stage: verify
---

# 15: E2E-Treiberschicht

**Früher:** `technik/83`

**What to build:** E2E-Fälle greifen nicht mehr selbst in den Hauptprozess. Sie rufen einen Treiber (`host.menu`, `host.clipboard`, `host.mockDialog`, …), der die heutigen 84 `main(...)`-Aufrufe und 8 `mockMain`-Stellen kapselt. Bei einem anderen Backend wird nur der Treiber neu geschrieben.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt G2. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- `tests/e2e/support/driver.mjs` mit `host.menu(label)`, `host.contextMenu()`, `host.clipboard.read/write/clear`, `host.mockDialog(...)`, `host.mockShell(...)`, `host.window.size/title/focus/close`, `host.language`, `host.paths`, `host.quit`.
- Verteilung heute (nach Stichworten): etwa 26 Aufrufe für native Menüs, 21 für die Zwischenablage, 17 für Fenster, 6 für `MINIMAP_LANGUAGE`, 5 für `app.getPath`, 4 für `app.quit`, 11 sonstige.
- Mechanisch umstellen: `minimap.e2e.mjs`, `session-baum.e2e.mjs`, `real/start.e2e.mjs`, `sprache/*.e2e.mjs`. `main`, `mockMain` und `electronApp` werden nicht mehr an die Fälle exportiert.
- Kein Fall ändert, was er prüft.

## Dateien

- `tests/e2e/support/driver.mjs` (neu), `tests/e2e/support/harness.mjs`
- die E2E-Dateien
- `tests/lint/` (Regel), `docs/electron-testing.md`

## Risiken

- `99` (needs-triage) will dieselbe Datei kürzen: vorher abgleichen, sonst gibt es Konflikte.
- Braucht einen vollen E2E-Lauf.

## Abnahmekriterien

- [x] Kein E2E-Fall ruft `main(`, `mockMain(` oder `electronApp(`; ein Test in `tests/lint/` erzwingt das.
- [x] `npm run test:e2e` grün, alle Stufen; die Zahl der Fälle ist dieselbe wie vorher und steht unter „Comments“.
- [x] `npm run check` grün.

## Comments

Umsetzung (Agent, 2026-12-08):

- `tests/e2e/support/driver.mjs` exportiert `host`. Neben den Aufrufen aus dem Entwurf (`host.menu`, `host.contextMenu`, `host.clipboard.read/write/clear`, `host.mockDialog`, `host.mockShell`, `host.window`, `host.language`, `host.paths`, `host.quit`) brauchten die „sonstigen“ Stellen eigene, benannte Aufrufe: `host.process.kill(name)` (ConPTY-Helfer), `host.measure.eventLoopDelay.start/stop` (Messung 12), `host.measure.terminalTraffic.start/stop` (Messung 08), `host.window.crash` und `host.window.evaluateCrashed` (Absturz, Feinschliff 19), `host.window.pressKey` (`sendInputEvent`), `host.window.narrowStepwise` (Ziehen am Fensterrand), `host.window.isOnlyAndUsable` (Wiederverwenden im `afterEach`), `host.window.next` (statt `electronApp().waitForEvent('window')`). `host.window.title/focus` aus dem Entwurf heißen `titles` und `countFocus`/`focusCalls`, weil die Fälle genau das brauchen. Fenster nennt ein Fall über den Titel ohne „(2) “ und „ – Minimap“, über `{ containing }` (Teil des Titels) oder `{ except }`, wie bisher je Stelle.
- `main` und `mockMain` stehen nicht mehr in `harness.mjs` zum Import: `mockMain` zog in den Treiber, `main` gibt es dort und im Gerüst nur intern. Abweichung: `electronApp` bleibt in `harness.mjs` exportiert, weil der Treiber die App braucht und das Gerüst sie hält. Dass kein Fall `main(`, `mockMain(` oder `electronApp(` ruft oder importiert, prüft `tests/lint/e2e-treiber.test.ts` über alle `*.e2e.mjs`.
- Kein Fall wurde umbenannt, keine Prüfung, kein Warten und keine Zeitgrenze geändert (keine `test(`-Zeile im Diff). Unterschiede nur auf Fehlerpfaden und in der Zahl der Aufrufe in den Hauptprozess: `host.window.size`/`resize` mit `{ containing: 'Nordlicht' }` werfen ohne passendes Fenster nicht mehr selbst (zwei der vier Stellen warfen vorher); der Fall scheitert dann beim Zerlegen der Größe bzw. am folgenden `waitUntil`. `recordDiagnostics` klickt den Menüeintrag und liest `userData` in zwei Aufrufen statt einem. `host.contextMenu.capture` vergisst im Fall „zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎“ zusätzlich das zuletzt abgefangene Menü; der Fall vergisst es vor jedem Rechtsklick ohnehin.
- `99` ist `needs-triage` und noch nicht begonnen: kein Konflikt heute. Kürzt es `minimap.e2e.mjs`, nimmt es `host.*`.
- Die Funktionen des Treibers liefen gegen einen nachgebauten `electron` (Übertragung als Quelltext, Fenster-Auswahl, Menüpfade); ein E2E-Lauf fehlt.
- Offen: Kriterium 2 braucht einen vollen `npm run test:e2e` (alle Stufen), den hier keiner lief; die Zahl der Fälle trägt der Lauf nach. Zu beobachten: in der Stufe `fake` Fälle mit Menüs, Zwischenablage, Absturz, Messungen 08/12 und Diagnose; `real` (Beenden-Frage, ConPTY nur Windows); `sprache` und `englisch`.
- `npm run check` grün (391 Testdateien, 4112 Tests; fallow nur berichtend, Befund `WindowRef` in `src/main/windows.ts` ist nicht von hier).
- E2E (Koordination, 2026-12-08): `npm run test:e2e` auf `aa68d31` grün; Fälle wie vorher: fake 98 bestanden (6 übersprungen), real 3 (1 übersprungen), sprache 1, englisch 1.
