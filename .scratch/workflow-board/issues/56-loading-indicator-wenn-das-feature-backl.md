---
sessions: ["4d6a0861-b200-4bba-8987-942177baf93a"]
stage: verify
---

# 56: Feature Backlog bleibt beim ersten Öffnen leer, solange die Seite lädt

**What to build:** Beim ersten Klick auf „Feature Backlog“ bleibt der Hauptbereich einige Sekunden ganz leer, ohne Titel und ohne Hinweis, dass geladen wird.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Beim ersten Klick auf „Feature Backlog“ bleibt der Hauptbereich einige Sekunden ganz leer, ohne Titel und ohne Hinweis, dass geladen wird.

## Was passieren sollte

Lädt der Code einer Seite des Hauptbereichs noch (`MainPages.vue`), steht nach 300 ms ein allgemeiner Ladehinweis „Wird geladen …“ mit dem Kreis (`LoadingNotice`) in der waagerechten und senkrechten Mitte des Hauptbereichs. Ist die Seite da, übernimmt sie (mit ihrem eigenen Hinweis „Features werden gelesen …“, solange kein Stand vorliegt). Ist die Seite vor Ablauf der 300 ms da, erscheint kein Platzhalter.

## Schritte zum Nachstellen

1. `npm run dev`, eine Umgebung öffnen.
2. In der Seitenleiste zum ersten Mal „Feature Backlog“ öffnen.
3. Einige Sekunden: Hauptbereich leer, kein Titel, kein Inhalt.

## Abnahmekriterien

- [x] Ein Test hält das Laden des Seitenmoduls an (`WorkflowView`, eingebunden in `MainPages.vue`) und prüft, dass nach 300 ms der Ladehinweis steht; er scheitert vor der Behebung und läuft danach grün.
- [x] Ein Test prüft, dass kein Platzhalter erscheint, wenn das Modul vor Ablauf der 300 ms geladen ist.
- [x] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr: Ab 300 ms nach dem Klick steht der Hinweis mittig, bis die Seite da ist.
- [x] Der Platzhalter ist allgemein: `LoadingNotice` mit dem neuen Katalogtext „Wird geladen …“ / „Loading …“ (`environment.view.pageLoading`), waagerecht und senkrecht mittig im Hauptbereich; nichts darin nennt Features oder das Board. Keine erklärende Zeile.
- [x] `WorkflowView` bleibt außerhalb des Einstiegs; `npm run budget` grün.
- [x] Die Ursache steht unter `## Comments`.

## Comments

- 2026-12-10, Triage. Typ von `task` auf `bug`: Es fehlt nicht eine Ladeanzeige überhaupt; `FeatureList.vue` zeigt „Features werden gelesen …“ schon seit `cab67562`, solange kein Stand vorliegt. Leer bleibt die Zeit davor. Rückfragen an den Nutzer: nur beim ersten Öffnen nach dem Start, danach sofort da; gesehen unter `npm run dev`, einige Sekunden. Entscheidung: Hinweis nach 300 ms (die App hatte dafür noch keinen Wert), keine Platzhalter-Karten.
- 2026-12-10, Korrektur des Nutzers nach erneutem Prüfen: Beim ersten Klick ist der Hauptbereich ganz leer, auch ohne Titel (zuerst hieß es: Titel da, darunter nichts). Damit ist das verzögert geladene Seitenmodul die Ursache, nicht ein übersehener Hinweis.
- 2026-12-10, Entscheidung des Nutzers vor dem Umsetzen (ersetzt „Platzhalter wie die Seite“): Für die Seiten des Hauptbereichs ein allgemeiner Ladehinweis in der waagerechten und senkrechten Mitte. Ein Text über Features wäre zu speziell und kann verwirren, zumal dasselbe Modul auch das Board eines Features zeigt.
- **Ursache.** `MainPages.vue` lud `WorkflowView` mit `defineAsyncComponent(() => import(…))` ohne `loadingComponent`; bis das Modul da war, rendert der Hauptbereich nichts. Unter `npm run dev` übersetzt Vite das Modul und alles, was es importiert, erst beim ersten Öffnen; das dauert Sekunden. Im Paket meist nur Millisekunden, dort bleibt der Platzhalter wegen der 300 ms meist aus.
- **Behebung.** `MainPages.vue`: `defineAsyncComponent({ loader, loadingComponent: PageLoading, delay: 300 })`. Neu `components/frame/PageLoading.vue`: `LoadingNotice` mittig (`display: grid; place-items: center`) in der Zelle des Hauptbereichs. Neuer Katalogtext `environment.view.pageLoading` („Wird geladen …“ / „Loading …“). Test `tests/unit/renderer/src/components/frame/MainPages.test.ts`: hält das Modul per `vi.mock` an; der Fall „nach 300 ms der Hinweis“ scheiterte am alten `MainPages.vue` und läuft jetzt grün, der Fall „vor 300 ms da, kein Platzhalter“ läuft grün.
- Abweichung von der Spezifikation: `spec.md` und `specs/ai-workflow.md` sagen nichts zum Laden; die Entscheidungen oben sind neu und stehen nur hier. Die Karte (`specs/ai-workflow-map.md`) führt Tickets nur bis 44; 56 bekommt dort wie 45 bis 55 keine Zeile.
- 2026-12-10, umgesetzt auf `worktree-workflow-board-56-ladeplatzhalter`. Geprüft: die Schritte von `npm run check` ab `format:check` grün (538 Testdateien, 6020 Tests; `build`, `budget`, `quality` grün); `npm run quality:change -- --base feature/new-areas-codebase-quality-session-templates` ohne Befund. **Abweichung:** Der erste Schritt von `check`, `npm ls --depth=0`, scheitert mit `ELSPROBLEMS` (überzählige Pakete in `node_modules`, etwa `@anthropic-ai/claude-agent-sdk-win32-x64`, `zod`); er scheitert ebenso im Haupt-Checkout ohne diese Änderung, kommt also aus dem Stand der Installation. `quality` meldet nebenbei, der Deckel `MAX_HEALTH_FINDINGS` könne von 40 auf 37 sinken; nicht Teil dieses Tickets.
- **Offen:** Kriterium 3 (die Schritte in der laufenden App unter `npm run dev`) ist nicht geprüft; nur der Unit-Test belegt das Verhalten. Darum bleibt das Ticket in seiner Spalte, bis jemand die Schritte nachstellt.
- 2026-12-10, Kriterium 3 vom Nutzer in der laufenden App geprüft („all worked“). Alle Kriterien erfüllt; das Ticket geht in die Prüfspalte (`stage: verify`).
