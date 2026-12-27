---
stage: verify
---
# 03: Startzeit vom Prozess bis zur bedienbaren Startseite, im Protokoll

**Früher:** `technik/151`

**What to build:** `02` misst nur `minimap.start.first-paint`: vom Beginn des Seitenladens bis zum ersten Bild nach dem Einhängen der Oberfläche (`measureStartup` in `src/renderer/src/performance.ts`, gesetzt in `main.ts`). Die Zahl steht nur als User Timing in der Seite; sie landet nicht im Protokoll, die Zeit vom Prozessstart bis zum Fenster fehlt, und „bedienbar“ misst niemand. Der Entwurf von `02` wollte beides. Nach diesem Ticket schreibt jeder Start eine Zeile ins Protokoll der App mit den Abschnitten bis zur bedienbaren Startseite.

**Type:** task

**Status:** resolved

**Blocked by:** architecture/80

Bezug: [142](02-nachladen-startzeit-und-budget.md), Kommentar "Abweichung vom Entwurf"; [Review](../../../docs/review/foundation-review.md), Abschnitt 5.2 (O7, Start-Zeitmesser). Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4 (Nacharbeit).

## Entwurf

- **Abschnitte**, je in Millisekunden ab Start des Hauptprozesses (`process.hrtime` bzw. `performance.timeOrigin` des Hauptprozesses):
  - `ready`: Electron meldet `ready`.
  - `window`: das erste Fenster ist erzeugt.
  - `first-paint`: das erste Bild der Oberfläche (die Messung aus `02`, umgerechnet auf die Zeitachse des Hauptprozesses).
  - `usable`: die Startseite ist bedienbar, also die Liste der Umgebungen geladen und der Fokus gesetzt (bzw. bei einem Fenster mit Umgebung der Baum mit seinen Zeilen). Wo genau „bedienbar“ liegt, legt die Umsetzung fest und schreibt es in den Code-Kommentar.
- **Wohin:** eine Zeile `start` mit diesen Feldern über den Logger, den `architecture/80` als Parameter durchreicht (darum blockiert). Der Renderer meldet `first-paint` und `usable` über einen Eintrag im Vertrag (mit Schema nach `architecture/66`); der Hauptprozess schreibt die Zeile, sobald `usable` da ist. Nur beim ersten Fenster eines Prozesses.
- Keine Telemetrie, nichts verlässt den Rechner: nur das lokale Protokoll.
- `measureStartup` bleibt als User Timing für Traces.
- Die Messwerte aus `02` (Median von fünf Läufen unter Linux) sind der Vergleich; eine neue Messung mit den Abschnitten kommt unter `## Comments`.

## Abnahmekriterien

- [x] Nach einem Start steht genau eine Zeile `start` mit `ready`, `window`, `first-paint` und `usable` im Protokoll; ein Test im Hauptprozess prüft das mit Fakes.
- [x] Der Renderer meldet `first-paint` und `usable` je einmal; ein Komponententest prüft den Zeitpunkt von `usable` (nach dem Laden der Umgebungen).
- [x] Der neue Eintrag im Vertrag hat ein Schema und steht im Manifest.
- [x] Werte unter Linux (fünf Läufe, Median) unter `## Comments`.
- [x] E2E-Stufe `fake` ist grün und findet die Zeile im Protokoll.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `02` (Messung nur bis zum ersten Bild, nicht im Protokoll).
- 2026-12-09, umgesetzt (Linux, Node 26).
- Vertrag: neue Nachricht `app.reportStart` (`app.report-start`), Schema `{ firstPaint, usable }`, beides Zeitpunkte in Millisekunden seit 1970 (`v.number()`, 0 bis 8,64e15), `v.object` nach ADR 0014; steht im Manifest (Test jetzt 138 statt 137 Einträge). Nachricht statt Anfrage nach der Regel in `define.ts`: Ginge sie verloren, fehlte nur die Zeile im Protokoll, der Nutzer merkt nichts.
- Hauptprozess: `src/main/start-report.ts` (`createStartReport(log, clock)`); `compose` legt es nach dem Protokoll an, setzt `ready()` zu Beginn von `whenReady`, `window(registry.startPage()?.id)` nach `showStartWindow()` und reicht es an `routeApp` (`app.reportStart`). Die Zeile `start` mit `ready`, `window`, `first-paint`, `usable` (Millisekunden ab `performance.timeOrigin` des Hauptprozesses) entsteht, sobald die Oberfläche ihre Zeiten schickt; nur die erste Meldung der Seite des ersten Fensters zählt, jede weitere wird verworfen. Die Zeitpunkte der Oberfläche rechnet der Hauptprozess auf seine Achse um (`performance.timeOrigin + performance.now()` in beiden Prozessen, beides Uhrzeit des Rechners; ein Wert unter null wird auf 0 gesetzt). Die Uhr ist über `AppParts.startClock` austauschbar (Tests).
- Oberfläche: Store `stores/start-report.ts` (`markFirstPaint`, `markUsable`; je einmal, die Meldung geht hinaus, wenn beide da sind, in beliebiger Reihenfolge). Eine Komponente darf nicht selbst `api.app.*` aufrufen (architecture/77), daher der Store. `measureStartup` bleibt als User Timing und bekam `onPainted`; der Aufruf zog von `main.ts` nach `App.vue` (`onMounted`), weil `main.ts` laut Schichtregel (architecture/78) keinen Store importieren darf und ich keine Unterdrückung setzen durfte. Gemessen wird weiter ab Beginn des Seitenladens bis zum ersten Bild nach dem Einhängen.
- Was „bedienbar“ heißt (im Code in `stores/start-report.ts` beschrieben): Startseite: die Liste der Umgebungen ist geladen und gezeichnet (`StartPage.vue`, erster Wert von `followValue` plus `nextTick`). Fenster einer Umgebung: der Baum der Dateien ist gelesen und gezeichnet (`FileExplorer.vue`, `store.complete` plus `nextTick`; das Fenster hängt ihn auch bei verstecktem Reiter ein, `v-show`). Der Fokus gehört nicht dazu: Die Startseite setzt beim Start keinen. Scheitert das Laden der Liste (Fehleransicht), gibt es kein `usable` und keine Zeile.
- Tests: `tests/unit/main/start-report.test.ts` (Zeile mit Fakes, einmal, nur erstes Fenster, nicht vor `ready`/`window`, nie unter 0); `compose.test.ts` (Zeile steht in `main.log`, zweite Meldung wird verworfen); `stores/start-report.test.ts` (je einmal, beide Reihenfolgen); `StartPage.test.ts` und `FileExplorer.test.ts` (`markUsable` erst nach dem Laden, nicht davor); `routes/app.test.ts` und Manifest angepasst.
- Messung Linux (Xvfb, gebaute App `out/` mit `npm run build`, Electron ohne Sandbox, je Lauf frisches Profil, Skript unter /tmp/claude-1000/measure151/run.sh, nur Linux, nichts für Windows oder macOS; Zeile `start` aus `main.log`, Millisekunden ab Prozessstart): fünf Läufe, `ready` 429, 206, 199, 200, 198 (Median 200); `window` 519, 252, 252, 246, 249 (Median 252); `first-paint` 778, 391, 425, 383, 398 (Median 398); `usable` 790, 375, 411, 426, 395 (Median 411). Der erste Lauf war kalt (Dateicache) und liegt weit darüber; der Median fängt das ab. Vergleich mit `02`: dort 211 ms Median für `first-paint` ab Beginn des Seitenladens; hier liegt `first-paint` bei 398 ms ab Prozessstart, also rund 146 ms nach dem Fenster (252 ms); beide Werte sind nicht unmittelbar vergleichbar (andere Zeitachse, anderer Tag, andere Last). `usable` liegt im Mittel rund 13 ms hinter `first-paint`, in einem Lauf davor (375 gegen 391, der Baum oder die Liste war vor dem zweiten Bild fertig). Die Startseite war in allen Läufen die der Messung.
- Nicht abgehakt: „E2E-Stufe `fake` ist grün und findet die Zeile im Protokoll“. Ich habe `npm run test:e2e` nicht gefahren (Auftrag: das macht der Koordinator nach dem Merge). Zu prüfen: dass die Zeile `start` in der E2E-Stufe `fake` im `main.log` steht (der Einstieg der E2E baut über `compose`, die Uhr ist die des Prozesses); ein Test dafür im E2E-Ordner wurde nicht ergänzt.
- Geprüft: `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (nach dem Rebase auf `feature/fundament` `f3a9244f`), `npm run test:pty` Exit 0, `npm run quality:change -- --base feature/fundament` Exit 0 „No issues in 18 changed files“ (nur berichtende Hinweise zu `App.vue`-Stilen, ererbt von `feature/fundament`). Keine neue Unterdrückung, kein neues Paket, die Grenze in `tests/lint/zustand-auf-modulebene.test.ts` blieb.
- Hinweis: `architecture/86` (Einstieg der Oberfläche als eigene Schicht) berührt `main.ts`; hier ist dort nur der Aufruf von `measureStartup` entfallen, ersetzt durch einen Kommentar.
- 2026-12-09, auf Bitte des Koordinators: neuer E2E-Fall „schreibt beim Start genau eine Zeile start mit den Abschnitten ins Protokoll (03)“ in `tests/e2e/minimap.e2e.mjs` (liest `main.log` im Ordner der Protokolle, erwartet genau eine Zeile `start` mit endlichen `ready`, `window`, `first-paint`, `usable` und `window` >= `ready`). Nicht ausgeführt (E2E fährt der Koordinator nach dem Merge); das Kriterium bleibt offen, bis der Lauf grün ist.
- 2026-12-09, Review: alle Kriterien halten, resolved. Geprüft am Commit `02507f54`: `start-report.ts` (eine Zeile, nur erste Meldung der Seite des ersten Fensters, Werte nie unter 0), Route `app.reportStart`, Schema `{ firstPaint, usable }` im Vertrag und im Manifest (138 Einträge). Gezielte Tests grün (`npx vitest run` für `main/start-report`, `compose`, `contract-manifest`, `routes/app`, `stores/start-report`, `StartPage`, `FileExplorer`: 7 Dateien, 81 Tests). Der Komponententest der Startseite hält `markUsable` vor dem Laden der Liste zurück und erwartet es danach genau einmal; ebenso der Baum in `FileExplorer`. „Bedienbar“ ohne Fokus ist vertretbar und im Code beschrieben: `StartPage.vue` setzt beim Start keinen Fokus (nur nach dem Entfernen einer Karte und bei Pfeiltasten). E2E-Kriterium abgehakt nach dem Lauf des Koordinators am selben Commit (`npm run build:e2e && node tests/e2e/run.mjs --stage=fake`, Exit 0, 103 bestanden, 6 übersprungen), darin der neue Fall „schreibt beim Start genau eine Zeile start mit den Abschnitten ins Protokoll (03)“ grün; er erwartet genau eine Zeile `start` in `main.log` mit endlichen Werten ab 0 für alle vier Abschnitte und `window` >= `ready`. Keine neue Unterdrückung, kein abgeschwächter Test. Kleinigkeit ohne Rücksendung: Der Kopfkommentar in `src/renderer/src/stores/start-report.ts` nennt für das erste Bild noch `main.ts`; der Aufruf steht jetzt in `App.vue` (`onMounted`). Lässt sich mit `architecture/86` mitnehmen.
