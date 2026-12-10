# 180: Einstieg: Ansichten und zweite Sprache nachladen

**What to build:** Einstieg: Ansichten und zweite Sprache nachladen.

**Type:** task

**Blocked by:** [technik/178](178-navigation-an-einer-stelle.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.11, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.12; Review 6. **Was:** `StartPage` und `EnvironmentView` laden je nach Fenster; die nicht gewählte Sprache lädt beim Umschalten; prüfen, ob die Startseite ohne xterm malen kann. Baut auf dem Register der Ansichten aus 4.3 auf.

## Abnahmekriterien

- [x] Größe des gebauten Einstiegs vorher (Budget heute 1.804.628 Bytes; im Plan 1.739.793, vom PR-Zweig angehoben) und nachher im Ticket; das Budget ist gesenkt.
- [ ] Die Startzeit aus dem Startbericht ist nicht schlechter (drei Messungen).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, umgesetzt (Teil Ansichten), Teil Sprache offen. **Geprüft nach 4.3:** Das Board lud schon nach (`MainPages.vue`), `StartPage` und `EnvironmentView` aber nicht: Beide hingen statisch an `App.vue`, damit lud jedes Fenster den ganzen Bereich einer Umgebung samt xterm.js. **Änderung:** `App.vue` lädt beide per `defineAsyncComponent(() => import(…))`, jedes Fenster nur seine Ansicht. `scripts/quality/entry-budget.json`: `eagerBytes` 1.804.628 → 834.412 (Toleranz 10 % unverändert, Grenze 917.853).
  - **Zahlen** (`npm run build`, dann `npm run budget`; Einstieg samt statischen Importen): vorher 1.885.884 Bytes (über dem Budget, nur durch die Toleranz gedeckt), nachher 834.412 Bytes (−1.051.472, −56 %). Pakete im Einstieg vorher Vue, Pinia, Valibot und `@xterm/xterm` mit drei Addons, nachher nur Vue, Pinia, Valibot. Neue Teile: `EnvironmentView-*.js` 1.034.587 Bytes, `StartPage-*.js` 20.441 Bytes.
  - **Startseite ohne xterm:** ja. `StartPage` importiert nichts aus xterm.js; `main.ts` holt aus `terminal-look.ts` nur einen Typ und die Schrift-URL. Der Teil `StartPage-*.js` und der Einstieg enthalten kein Paket `@xterm/*` (Bericht `out/renderer/.vite/entry-report-index.json`).
  - **Startzeit** (Zeile `start` im Protokoll, gebaute App, frisches Profil, also die Startseite; ein Fenster einer Umgebung misst der Startbericht nicht, weil das erste Fenster immer die Startseite ist). Drei Messungen je Stand, in ms ab Start des Hauptprozesses, `first-paint`/`usable`: vorher 447/443, 462/453, 469/459; nachher 481/475, 478/465, 483/483. Die Maschine war stark belastet (Last 6 bis 10, andere Agenten); `ready` und `window` streuten ebenso. Deshalb zusätzlich abwechselnd vorher/nachher, je acht Läufe, `usable` minus `window` (sortiert): vorher 189, 190, 194, 195, 199, 206, 208, 299 (Median 197); nachher 162, 183, 196, 198, 202, 208, 235, 237 (Median 200). Kein Unterschied über dem Rauschen; `first-paint` bedeutet dasselbe wie vorher (beim Einhängen von `App.vue` zeigt das Fenster ohnehin erst „Öffnen…“, bis die Umgebung bekannt ist). Eine Variante, die die Startseite schon parallel zur Frage nach der Umgebung lädt, brachte nichts Messbares (Median 202) und ist nicht drin.
  - **Kriterium 1** (Größe vorher/nachher, Budget gesenkt): erfüllt, siehe oben. **Kriterium 2** (Startzeit nicht schlechter, drei Messungen): im Rahmen des Rauschens nicht schlechter; die drei Einzelmessungen allein liegen nachher höher, die abwechselnde Reihe zeigt keinen Unterschied. Bitte bei ruhiger Maschine nachmessen.
  - **Offen, Entscheidung nötig:** „Die nicht gewählte Sprache lädt beim Umschalten“ ist nicht gebaut. Beide Kataloge stecken im Einstieg (je rund 75 KB, zusammen etwa 18 % der verbliebenen 834 KB), weil `src/shared/i18n/index.ts` `de` und `en` statisch importiert und synchron `messagesFor` anbietet; das nutzen auch Hauptprozess, Preload, Arbeits-Thread (`preview/markdown.ts`) und geteilter Code (`shared/workflow/builtin-templates.ts`, `shared/terminal-notice.ts` über `i18n/current.ts`, `shared/setup/templates.ts` für `LANGUAGES`). Nachladen verlangt, das Modul zu teilen (Kataloge aus `index.ts` heraus, ein Register, das der Hauptprozess mit beiden füllt und die Oberfläche per `import()` vor dem Einhängen und beim Umschalten) und `setLanguage` asynchron zu machen. Das ist eine neue Abstraktion, die der Plan nicht festlegt; deshalb angehalten.
  - **Geprüft:** `npm run typecheck`, `npm run lint` (33 Warnungen vorher wie nachher, `App.vue` ist keine davon), `npx vitest run --project dom tests/unit/renderer/src/App.test.ts` (10 grün), `npx vitest run --project node tests/unit/scripts/entry-budget.test.ts` (10 grün), `npm run build`, `npm run budget` (grün), `npm run quality:change -- --base feature/fundament` (keine Befunde). **Nicht geprüft:** `npm run check`, die E2E, ein Fenster einer Umgebung von Hand.
- 2026-12-10, Koordinator: gemergt (`79534c37`). Das Nachladen der zweiten Sprache bleibt offen für das Gespräch nach Welle 5 (neues Register über Haupt- und Oberflächenprozess, `setLanguage` asynchron, Gewinn rund 75 KB von 834 KB). Der Hinweis zu `terminal-notice` trifft nicht zu: Die Oberfläche gibt `m().failures.terminal` mit (`TerminalPane.vue:320`, `StartTerminal.vue:30`), die deutsche Vorgabe gilt nur ohne Argument.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). Kriterium 2 nicht eindeutig: Drei Einzelmessungen auf belasteter Maschine lagen nachher höher, eine abwechselnde Reihe zeigte keinen Unterschied. Nachmessen bei ruhiger Maschine; bleibt in der Spalte.
