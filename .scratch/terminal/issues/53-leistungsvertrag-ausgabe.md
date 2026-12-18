---
stage: verify
---
# 53: Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß

**What to build:** Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß.

**Type:** task

**Blocked by:** [terminal/51](51-dauerlast-messen.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.10, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.6; Review 8.3. **Was:** Ein Test mit falscher Uhr zählt die Sendungen an die Oberfläche für einen Stoß von 1 MB. Legt die Konvention fest: Dateien `*.performance.test.ts` zählen Vorgänge und messen nie Zeit. **Geprüft:** Den ersten Leistungsvertrag gibt es seit architecture/91 (`tests/unit/main/explorer/preview-watch.test.ts`); er zieht in die Konvention um, ebenso der aus 3.3.

## Abnahmekriterien

- [x] Der Test hält die heutige Zahl fest; die Konvention steht in `docs/architecture.md`.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, umgesetzt (Agent, Paket 5.10). **Änderung:** (1) Konvention in `docs/architecture.md`, Abschnitt Tests: `*.performance.test.ts` zählen Vorgänge mit falscher Uhr und messen nie Zeit. (2) Umzug: der Vertrag aus architecture/91 nach `tests/unit/main/explorer/preview-watch.performance.test.ts`, der aus sessions/49 nach `tests/unit/main/sessions/sessions.performance.test.ts`; dafür `sessionsWithFakes` unverändert nach `tests/unit/main/sessions/sessions-fakes.ts` (von beiden Dateien genutzt). Die Tests selbst sind unverändert. (3) Neu: `tests/unit/shared/terminal/terminal-output.performance.test.ts`, drei Tests mit `vi.useFakeTimers` über `outputBatcher` (Takt 5 ms), Stoß 1 MB in Lesen zu 64 KiB: kommt alles auf einmal, ergibt das 2 Sendungen (erstes Stück sofort, Rest gebündelt); verteilt über 160 ms (alle 10 ms ein Lesen), 16 Sendungen; Zeilen zu 100 Byte alle 1 ms (10,5 s), 2098 Sendungen (eine je Takt). Das ist die heutige Zahl.
  - **Projekt `node`:** nimmt die Dateien von selbst mit (`include: ['tests/**/*.test.ts']`, `*.performance.test.ts` passt, nicht ausgeschlossen); die Läufe oben zeigen es. Keine Änderung an `vitest.config.ts` nötig.
  - **Kriterium „Der Test hält die heutige Zahl fest; die Konvention steht in `docs/architecture.md`“:** erfüllt (nicht abgehakt, Regel). Beleg: `npx vitest run --project node` auf `tests/unit/shared/terminal`, `tests/unit/main/sessions`, `tests/unit/main/explorer/preview-watch`: 19 Dateien, 198 bestanden, 5 übersprungen (vorher schon übersprungen).
  - **Geprüft:** `npm run typecheck`, ESLint auf den berührten Ordnern (keine Fehler; 1 vorhandene `max-lines`-Warnung in `new-session.test.ts`, nicht berührt), `npm run format`. **Warnungen `max-lines`:** `sessions.test.ts` 240 auf rund 90 Zeilen gesunken; keine Datei neu über der Grenze. **Nicht geprüft:** `npm run check` und `quality:change` (Regel: nicht gelaufen); der Vertrag zählt die Weitergabe des Bündlers, nicht den Weg über `webContents.send` selbst (dort gibt es keine weitere Aufteilung: `terminal-runtime.ts` reicht `onData` direkt weiter); der Windows-Helfer nutzt denselben Bündler.
- 2026-12-10, Koordinator, Abschluss Welle 5: Kriterium erfüllt. In die Prüfspalte.
- 2026-12-11, terminal/62: Der Bündler schickt kleine Ausgabe sofort (`SMALL_OUTPUT_CHARS` 4096 Zeichen, höchstens `EAGER_SENDS` 16 je Stoß, bis ein Takt ganz ruhig war), damit das Echo eines Tastendrucks nicht auf den Takt wartet. Neue Zahlen im Vertrag: Zeilen zu 100 Byte alle 1 ms 2098 → 2111 Sendungen (+13, die sofortigen am Anfang des Stoßes; danach wieder eine je Takt). Die beiden Stöße aus Lesen zu 64 KiB bleiben bei 2 und 16. Neu im Vertrag: 100 Tastendrücke wie PowerShell (sieben kleine Stücke in 5 ms) ergeben 400 Sendungen statt 100 (je Taste 4 statt 1: Steuerfolgen vor dem Zeichen gehen mit ihm, die danach einzeln; Verbergen und Zeigen der Schreibmarke fallen in der Session weg). Bewusste Entscheidung: vier kleine Sendungen je Taste; in der Messung in terminal/62 blieb `xterm.write` → gemalt gleich, lange Aufgaben im Fenster 2 vorher, 5 nachher in je 640 Tasten (Zusammenhang nicht geprüft). Das Zeichen steht dabei in der ersten Sendung nach der Taste, die xterm.js ohne `setTimeout` verarbeitet (wartet nur Verbergen der Schreibmarke und Farben davor).
