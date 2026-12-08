---
stage: verify
---

# 32: Start ohne Warten auf Claude Code

**What to build:** Minimap zeigt Startseite und Projekte, sobald sie geladen sind, und prüft Claude Code danach im Hintergrund. Unten rechts sagt ein ruhiger Statusbereich als Wort, was noch geprüft wird; scheitert die Prüfung, führt eine Warnung dort in ein Fenster zur Fehlerbehebung.

**Type:** task

**Status:** ready-for-agent

## Was heute passiert

`App.vue` wartet beim Start auf `app.checkClaude` (`claude` finden, `claude agents --json`, `claude attach --help`). Bis die Prüfung fertig ist, steht nur „Claude Code wird geprüft …“ da; fehlt `claude`, ersetzt die Seite „Minimap kann noch nicht starten“ die ganze App. Projekte, Explorer und Dateien brauchen Claude Code aber nicht.

## Was gebaut wird

- **Erst die Projekte:** Beim Start nur ein ruhiger Ladeindikator, solange das Fenster seine Umgebung kennenlernt und die Startseite ihre Liste lädt. Dann erscheint die Startseite (oder die Umgebung), ohne auf Claude Code zu warten.
- **Prüfung im Hintergrund:** Der Hauptprozess beginnt die Prüfung gleich beim Start, unabhängig vom Fenster. Er hält ihren Stand (`checking`, `ok`, `failed`) und meldet jede Änderung allen Fenstern (`app.claudeStatus`, `app.recheckClaude`, `app.claudeStatusChanged`). Ein Erfolg gilt bis zum Ende der App.
- **Statusbereich unten rechts:** dezent, mit Ladeindikator und Wort, etwa „Claude Code wird geprüft …“ oder „Sessions werden geladen …“. Er verschwindet, wenn nichts mehr läuft.
- **Warnung:** Scheitert die Prüfung, steht dort „Claude Code nicht verfügbar“ als Knopf (rot wie Fehler, nicht Amber: Amber heißt „braucht dich“). Ein Klick öffnet ein modales Fenster zur Fehlerbehebung: was fehlt, der Befehl zum Installieren oder Aktualisieren mit „Kopieren“, die Meldung, „Erneut prüfen“. Ein Erfolg schließt es und nimmt die Warnung weg, in allen Fenstern.
- **Was Claude braucht, ist erkennbar nicht verfügbar:** Solange Claude Code nicht geprüft und bereit ist (Prüfung läuft oder scheiterte), ist jeder Einstieg in eine neue Session aus, mit dem Grund als Tooltip oder Hinweis: Karte „Neue Session“ samt „Mit Optionen“ und Vorlagen, „Neue Session“ im leeren Session-Baum und im Menü eines Tickets im Baum, „Starten“ im Dialog, „Datei › Neue Session“ und „… mit Optionen“ samt Kürzel, „Neue Session mit Datei…“ im Explorer, die Starts im Board (Feature-Session, Ticket-Fuß, Kartenknöpfe) und die Haken „Session starten“ in „Neues Ticket“, „Neues Feature“ und „Projekt einrichten“. „Fortsetzen“ ebenso. Ein Start über einen anderen Weg (etwa ein Kürzel der Oberfläche) startet nicht: während der Prüfung mit Ansage, nach dem Scheitern mit dem Fenster zur Fehlerbehebung. Projekte öffnen, Explorer, Dateien, Board und Suche gehen immer.

## Abnahmekriterien

- [x] Startseite und Umgebung erscheinen, ohne auf die Prüfung von Claude Code zu warten; davor steht nur ein Ladeindikator (Komponententest von `App.vue`).
- [x] Der Hauptprozess prüft Claude Code beim Start im Hintergrund, hält den Stand und meldet Änderungen an alle Fenster; ein Erfolg gilt bis zum Ende, „Erneut prüfen“ prüft nach einem Fehler neu, nie zwei Prüfungen zugleich (Unit-Test).
- [x] Unten rechts zeigt ein Statusbereich mit Ladeindikator und Wort, was noch geprüft oder geladen wird, und verschwindet danach (Komponententest).
- [x] Bei gescheiterter Prüfung steht dort eine anklickbare Warnung; sie öffnet ein modales Fenster mit Fehlen, Befehl, Meldung und „Erneut prüfen“; nach Erfolg sind Fenster und Warnung weg (Komponententest, E2E).
- [x] Solange die Prüfung läuft oder scheiterte, ist jeder Einstieg in eine neue Session und „Fortsetzen“ aus und sagt warum; die Karte „Neue Session“ sagt es als Wort; alles andere geht weiter (Unit- und Komponententests).
- [x] Texte deutsch und englisch; das Scheitern wird einmal über den Live-Bereich angesagt.
- [x] Die E2E erwarten die alte Blockade nicht mehr.
- [x] `npm run check` grün.

## Comments

### 2026-12-08, Umsetzung (Agent)

`npm run check` grün (Typecheck, Lint, Unit-/Komponententests, `quality`). `npm run test:e2e -- --stage=fake`: 104 Fälle bestanden.

**Wo es blockierte:** Nur im Renderer: `App.vue` rief `app.checkClaude` in `onMounted` und `appView` zeigte bis zum Ergebnis „Claude Code wird geprüft …“ bzw. die Seite „Minimap kann noch nicht starten“ statt der App. Im Hauptprozess wartete nichts darauf.

**Aufbau:**
- Hauptprozess: `main/claude-status.ts` (`claudeStatusKeeper`) hält den Stand `checking`/`ok`/`failed`, beginnt in `compose.ts` gleich nach dem ersten Fenster, meldet jede Änderung an alle Fenster. Vertrag: `app.claudeStatus`, `app.recheckClaude`, `app.claudeStatusChanged` (ersetzt `app.checkClaude`). `checkClaude` selbst unverändert.
- Oberfläche: `stores/startup.ts` (Stand, Ladevorgänge, `requireClaude`, Ansage über den vorhandenen Live-Bereich), `BackgroundStatus.vue` (unten rechts auf Höhe der Fußzeile, rot statt Amber), `ClaudeTroubleshootDialog.vue` (vorher `StartupHint.vue`, jetzt modaler `<dialog>`). `appView` kennt nur noch Laden, Umgebung, Startseite.
- Gesperrt bei `failed`: `startNewSession`, `openDialog`, `resume` im Terminals-Store; darüber laufen Karte, Kürzel, Menü, Vorlagen, Board und Einrichtungs-Session. Die Karte „Neue Session“ sagt „Claude Code nicht verfügbar“.
- Weiterer Ladevorgang im Statusbereich: die Zahlen der Startseite („Sessions werden geladen …“).
- `docs/user-flows.md` an den neuen Ablauf angepasst.

**Grenzen / nicht geprüft:**
- Nur gegen das nachgebaute `claude` (E2E) geprüft, nicht mit fehlendem echtem `claude`.
- Ohne `claude` scheitert im nachgebauten `claude` jetzt jeder Aufruf (`tests/fakes/platform.ts`), nicht nur `findClaude`. Der erste E2E-Fall prüft, dass die Startseite daneben keinen Fehler zeigt. Sessions-Liste und Übersicht kommen aus den Dateien des Agent SDK, nicht aus der CLI; die Abfrage des Status protokolliert nur den ersten Fehler einer Reihe (`sessions/activity.ts`). Eine Umgebung mit fehlendem `claude` hat kein eigenes E2E.
- Während die erste Prüfung läuft, sperrt nichts: Ein Start in diesen ersten Sekunden scheitert ohne `claude` mit der Meldung des Starts selbst. Nach einem Scheitern bleibt das Problem auch während „Erneut prüfen“ bestehen (Dialog offen, „Wird geprüft …“), bis eine Prüfung gelingt.
- Bildschirm `claude-fehlt` (Assets) einmal erzeugt und angesehen: Startseite mit Dialog, Warnung unten rechts. Nicht ins Repo gelegt.
- Der Zweig von `ensureClaude()` in den E2E, der nach einem Fehler neu prüft, lief noch nie (der volle Lauf beginnt mit dem Fall ohne `claude`); er wartet auf `data-claude` an `.app-frame`.

### 2026-12-08, Nachtrag (Agent)

Zweiter Commit nach Review: `checking` zwischen zwei Ergebnissen löschte das Problem (Dialog schloss sich beim „Erneut prüfen“, „bereit“ wurde nie angesagt). Jetzt hält `stores/startup.ts` das letzte Problem bis zu einem Erfolg; Tests mit den echten Folgen `failed → checking → failed` und `→ ok`. `npm run check` grün, `npm run test:e2e -- --stage=fake` 104 bestanden.

### 2026-12-08, Nachtrag 2 (Agent): Sperre schon während der Prüfung

Wunsch des Nutzers: Solange Claude Code geprüft wird, sollen neue Sessions gesperrt sein, damit kein Start fehlschlägt; jeder Einstieg muss „disabled“ sein, solange die App nicht bereit ist.
- `stores/startup.ts`: `sessionBlock` (`claudePending` oder `claudeUnavailable`) und `sessionBlockText`. Nach `follow()` zählt auch ein noch fehlender Stand als „wird geprüft“. `requireClaude` sperrt in beiden Fällen (Ansage bzw. Fehlerbehebung).
- Aus mit Tooltip: `NewSessionCard` (auch „Mit Optionen“, Vorlagen), `SessionTree` (leerer Baum, „Neue Session“ am Ticket, „Fortsetzen“), `NewSessionDialog` („Starten“), `BoardActions`, `TicketFooter`, `TicketStateActions`, `ResumeButton`, `OperationStack` („Fortsetzen“ nach dem Beenden). Haken „Session starten“ (`StartSessionToggle`, `NewTicketDialog`) aus und leer, mit dem Grund; die gemerkte Wahl bleibt, angelegt wird ohne Session.
- Hauptprozess: `main/claude-ready.ts`; „Datei › Neue Session“ und „… mit Optionen“ (samt Kürzel) und „Neue Session mit Datei…“ im Explorer sind aus, bis die Prüfung gelang.
- Damit öffnet ein Klick auf die gesperrte Karte die Fehlerbehebung nicht mehr; dafür ist die Warnung unten rechts da.

