---
stage: verify
description: "Die CRAP-Befunde mit echter Coverage nach fester Regel einordnen und in Tickets ab 18 aufteilen"
---

# 23: CRAP-Befunde mit echter Coverage sichten

**Früher:** `codebase-quality/17`

**What to build:** Jeder CRAP-Befund aus dem Bericht von Ticket 19 ist nach der Regel unten eingeordnet und in Aufräum-Tickets ab 18 aufgeteilt; Ticket testarchitektur/56 wartet auf diese Tickets.

**Type:** task

**Blocked by:** 19, 20, 21, 22

**Status:** ready-for-agent

## Regel

Gezählt wird mit echter Coverage aus Vitest (Ticket 19) und der Schwelle **CRAP 30**, auf dem Stand nach 14–16 (Komplexität gesenkt). Für jede Funktion über 30:

1. **Code vereinfachen**, wenn sie zusätzlich über zyklomatisch 20 oder kognitiv 15 liegt.
2. **Test ergänzen** sonst: Unit-Tests mit Vitest, für Vue-Komponenten mit Vue Test Utils. Pfade, die bisher nur E2E prüft, bekommen ebenfalls Unit-Tests; E2E-Coverage wird nicht gemessen.
3. **Behalten** ist keine Option für den Agenten: keine Ausnahme in `.fallowrc.jsonc`, kein `fallow-ignore`. Lässt sich eine Funktion weder sinnvoll testen noch vereinfachen, steht sie mit Begründung unter `## Comments` dieses Tickets, und der Nutzer entscheidet.

## Abnahmekriterien

- [x] Ein Bericht `../research/fallow/crap-sichtung-<datum>.md` listet jeden CRAP-Befund über 30 mit Datei, Funktion, CRAP-Wert, Coverage, Komplexität und Einordnung nach der Regel.
- [x] Die Befunde sind in Tickets ab 18 aufgeteilt, nach Bereich wie 14–16 (Workflow-Board, Explorer und Canvas, übriger Code) und getrennt nach „Test ergänzen“ und „Code vereinfachen“; je Ticket höchstens etwa 15 Funktionen, jede als eigenes Kriterium mit Zielwert „CRAP ≤ 30“. Die Tickets stehen auf `ready-for-agent`.
- [x] Ticket testarchitektur/56 listet die neuen Tickets unter `**Blocked by:**`.
- [x] Die Schwelle 30 steht in `.fallowrc.jsonc` (falls fallow sie dort verlangt, sonst als Standard vermerkt) und in `../spec.md`.
- [x] Funktionen, für die keine der beiden Einordnungen passt, stehen unter `## Comments` und sind dem Nutzer gemeldet.

## Comments

Triage am 2026-12-08 mit dem Nutzer: Statt einer Grilling-Session mit dem Nutzer ordnet ein Agent nach fester Regel ein, der Nutzer prüft die Liste. Schwelle 30 (fallow-Standard) bestätigt. Pfade, die nur E2E prüft, bekommen keine Sonderbehandlung (Unit-Test oder vereinfachen); E2E-Coverage wird nicht zusammengeführt. Blockiert auch von 14–16, damit nicht schon gelöste Komplexitätsbefunde doppelt eingeplant werden.

### Umsetzung (2026-12-08, Agent, Stand 1142c4c)

Bericht: `../research/fallow/crap-sichtung-2026-12-08.md`. Vorher hat ein Nachtrag zu Ticket 19 (1142c4c) die Coverage um `src/**/*.vue` erweitert; dadurch sind 56 Vue-Befunde gemessen statt geschätzt.

- 182 Befunde, davon 180 mit CRAP-Wert ab 30 (die 2 übrigen sind Template-Befunde aus Ticket 22). 158 gemessen, 22 geschätzt (21 in `tests/`, `canvas-watch.ts` `check`).
- **Keine Funktion fällt unter „Code vereinfachen“**: Kein Befund liegt über zyklomatisch 20 oder kognitiv 15 (höchstens 19 bzw. 15). 161 sind „Test ergänzen“, 19 ohne Einordnung (unten).
- Tickets: Workflow-Board 18 (Workflow-Store, 14), 19 (Hauptprozess, 5), 20 (Komponenten Board und Details, 9), 21 (Komponenten Dialoge und Vorlagen, 16); Explorer und Canvas 22 (Hauptprozess und Stores, 8), 23 (CanvasView, 15), 24 (Datei-Explorer und Vorschau, 13); übriger Code 25 (Terminals-Store Raster und Lesen, 12), 26 (Terminals-Store Menü, Dialoge, Start, 8), 27 (übriger Hauptprozess, 16), 28 (Migrationsskripte und Test-Helfer, 13), 29 (Terminal-Kachel und Teiler, 11), 30 (Umgebung, Wechsel-Panel, Leseansicht, 13), 31 (Session-Dialog, Einrichtung, Dateisuche, 8). Die Komponenten-Tickets sind von 40 blockiert (Vue Test Utils).
- **Abweichung beim Zielwert:** fallow meldet CRAP ab 30,0 einschließlich (`maxCrap` im Schema: „at or above“). 58 Befunde liegen genau bei 30 (zyklomatisch 5 ohne Abdeckung). „CRAP ≤ 30“ wäre für sie schon erfüllt, ohne dass der Befund verschwindet; die Kriterien heißen darum „CRAP unter 30, also kein fallow-Befund mehr“.
- Schwelle: `"maxCrap": 30` steht jetzt in `.fallowrc.jsonc` (der Schlüssel existiert, ist aber nicht Pflicht; ausdrücklich wie die anderen Schwellen), `../spec.md` vermerkt sie unter „Schwellen“.
- `../spec.md` „Offene Fragen“ nennt jetzt die Entscheidung unten.

### Ohne Einordnung (19 Funktionen, Entscheidung des Nutzers)

Keine der beiden Einordnungen passt: Sie liegen unter zyklomatisch 20 und kognitiv 15 (also nicht „Code vereinfachen“), und ein Vitest-Test kann ihren Wert nicht ändern, weil der Code nur im Playwright-Lauf, gegen das echte Fenster oder gegen ConPTY und ein echtes `claude` läuft. Ein Unit-Test müsste genau das ersetzen, was der Code prüft oder misst. CRAP-Werte geschätzt (E2E) bzw. gemessen 0 % (Skripte):

- `tests/e2e/minimap.e2e.mjs` (Playwright-Specs, 10): Pfeilfunktionen in Zeile 339, 2319, 2718, 2770, 3434, 4933, 5311; `test("löscht über „Löschen …“ im Menü …")` Zeile 723; `target` Zeile 3586; `test.describe("Datei aufs Terminal ziehen")` Zeile 4827. CRAP 30–90.
- `tests/e2e/real/start.e2e.mjs` Pfeilfunktion Zeile 22 (CRAP 30).
- `tests/e2e/support/harness.mjs` (Playwright-Gerüst, 4): Pfeilfunktion Zeile 173 (läuft im Hauptprozess der App), `keys` (über `page().keyboard`), Fixture `minimapTest`, `contents.on("console-message")`. `selector` und `waitUntil` aus derselben Datei brauchen weder Playwright noch das Fenster und stehen darum in Ticket 28.
- `tests/e2e/run.mjs` `runStage` (CRAP 210): startet die E2E-Stufen schon beim Import des Skripts.
- `scripts/measure-pty-start.mjs` Pfeilfunktion `term.onData` Zeile 62 (CRAP 30), `scripts/measure-terminal.mjs` `attach` (CRAP 110): Messskripte früherer Tickets gegen ConPTY und ein echtes `claude`.
- `scripts/smoke-win-package.mjs` `evaluate` (CRAP 42): spricht per CDP mit dem gepackten Programm.

Mögliche Wege: (a) `health.ignore` für `tests/e2e/**` und die drei Skripte als begründete Ausnahme in `.fallowrc.jsonc` (heute ausgeschlossen, nur der Nutzer kann das ändern); (b) jede Funktion auf zyklomatisch höchstens 4 vereinfachen (bei 0 % ist CRAP = CC² + CC); (c) erledigte Messskripte löschen; (d) Ticket testarchitektur/50 abwarten, das die E2E-Suite verschlankt und einen Teil der Specs ohnehin streicht. Ticket 13 bleibt rot, solange sie gemeldet werden. Der Agent kann den Nutzer nicht selbst benachrichtigen; die koordinierende Session meldet die Liste. Darum bleibt das letzte Kriterium offen.

`npm run check` grün (Exit 0; Vitest 199 Dateien, 1888 Tests bestanden, 14 übersprungen). Danach neu erzeugt: dieselben 182 Befunde wie im Bericht. Das Kriterium zu den Tickets ist mit der Abweichung „unter 30“ statt „≤ 30“ (oben) abgehakt. Offen bleibt nur das letzte Kriterium (19 Funktionen ohne Einordnung, Nutzer entscheidet); `stage` darum unverändert.

Entscheidung des Nutzers (2026-12-08, über die Koordinator-Session): Option (a). `.fallowrc.jsonc` nimmt `tests/e2e/**`, `scripts/measure-pty-start.mjs`, `scripts/measure-terminal.mjs` und `scripts/smoke-win-package.mjs` per `health.ignore` aus Komplexität und CRAP aus, mit Begründung im Kommentar; `../spec.md` führt es unter „Ausnahmen“. Damit fallen auch die drei Funktionen aus `tests/e2e/` in Ticket testarchitektur/35 weg (`seedFixtures`, `waitUntil`, `selector`); dort vermerkt.
