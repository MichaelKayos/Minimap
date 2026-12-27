# 07: Kleine Fehler aus der Review

**Früher:** `technik/33`, davor `nachlauf/02`

**What to build:** Die kleinen Befunde der Review „Fehler und Wettläufe“ (Feinschliff 25). Jeder mit Auslöser aus dem Code belegt, keiner beobachtet.

1. `windows-pty-process.ts`: `fatal` geht per `postMessage` und gleich danach `process.exit(1)`; die Nachricht kann verloren gehen. Stack auch auf stderr schreiben und erst im nächsten Takt beenden.
2. `stores/terminals.ts` / `EnvironmentView.vue`: `noticesHeld` bleibt wahr, wenn der letzte Hinweis per Klick verschwindet (kein `mouseleave`); spätere Hinweise verschwinden nie von selbst.
3. `TerminalPane.vue` `attach()`: Nach dem `await` ohne Prüfung von `unmounted` bzw. Versuch; ein altes Anhängen kann den neuen Versuch stören („Neu verbinden“ während das alte noch läuft).
4. `quit.ts`: Fortschritt im Titel stellt einen veralteten Titel wieder her, wenn währenddessen die Zahl „braucht dich“ wechselt.
5. `windows-pty-host.ts` `tick`: läuft alle 5 ms leer, solange nur eine halbe UTF-16-Einheit wartet. Nur neu stellen, wenn etwas ging.
6. `adapters/platform/win32.ts` `runClaude`: wiederholt nach jedem Fehler, auch nach Zeitüberschreitung; ein `claude --bg` könnte doppelt starten. Nur bei Fehlern vor dem Start wiederholen.
7. `windows-pty.ts`: `stdio: 'pipe'` leitet auch stdout um, liest es aber nie. `['ignore', 'ignore', 'pipe']`.
8. `window-notice.ts`: Hinweise an ein Fenster, das gerade „claude fehlt“ zeigt, gehen verloren. Zuhören in `App.vue` oder Rückfall auf den System-Dialog.
9. node-pty (upstream): Scheitert `new Worker` beim Start einer PTY (gesehen: `EINVAL` bei vollem Speicher), bleibt die Pseudokonsole offen. Helfer nach mehreren solchen Fehlern neu starten; upstream melden.
10. Statusabfrage: Bei `EINVAL` aus `new Worker` steht nur „EINVAL“ im Protokoll. Lesbarer Text mit Hinweis auf Speicher.
11. `docs/screenshots/`: Im Fuß steht der Pfad des Testordners unter `%TEMP%` mit dem Benutzernamen des Rechners. Die E2E für Bilder sollten einen neutralen Pfad zeigen (etwa `C:\Projekte\Nordlicht`, wie die Startseite `/Projekte/Nordlicht`). Im Bild „Neue Session“ steht hinter dem Dialog eine Kachel „Verbinden gescheitert“ aus einem früheren Fall.

**Status:** resolved

- [x] Je Punkt ein Test, der vorher scheitert, oder unter „Comments“, warum keiner geht
- [x] `npm run check:full` grün

## Comments
- Umgesetzt am 4. Dezember 2026, Punkt 6 zuerst. Bei „scheitert vorher“ lief der Test gegen den alten Code und scheiterte:
  - **6** `runClaude`: Der Worker meldet, ob der Prozess überhaupt startete (`spawn`-Ereignis); wiederholt wird nur bei `ClaudeNotStarted` und fehlender Datei. Test „startet nach einer Zeitüberschreitung nicht noch einmal …“ in `win32.test.ts`, scheitert vorher.
  - **1** `fatalExit` in `windows-pty-host.ts`: Stack auch auf stderr, `exit(1)` erst per `setImmediate`, auch wenn das Senden scheitert. Zwei Tests, scheitern vorher (Funktion fehlte; der Helfer selbst ist ein eigener Prozess ohne Test).
  - **2** `holdNotices`: Schließt ein Klick den letzten Hinweis, gilt die Maus nicht mehr als darauf. Test im Store, scheitert vorher.
  - **3** `TerminalPane.attach()`: Nach dem Abbau tut ein altes Anhängen nichts mehr (kein Wechsel ins andere Fenster, kein `store.fail`, das den neuen Versuch träfe). Entscheidung in `attach-outcome.ts` mit Test. **Kein Test, der vorher scheitert:** Für Komponenten gibt es keine Testumgebung (kein `@vue/test-utils`), und der Wettlauf ist im E2E nicht gezielt herzustellen. Der Test prüft die herausgezogene Entscheidung, nicht die Verdrahtung.
  - **4** Titel beim Beenden: neues Modul `window-title.ts` hält Titel und Fortschritt getrennt; `attention-window.ts` setzt nur noch den Titel, `quit.ts` nur den Fortschritt. Test mit Fenster-Attrappe; er prüft das neue Modul, der alte Weg (Titel in `quit.ts` gemerkt) hatte keine prüfbare Einheit. Betrifft auch macOS (Titel des Fensters), nicht auf macOS geprüft.
  - **5** `tick`: stellt sich nur neu, wenn etwas ging; die wartende Hälfte geht mit dem nächsten Stück sofort. Test mit `vi.getTimerCount()`, scheitert vorher.
  - **7** `stdio: ['ignore', 'ignore', 'pipe']`. Test auf die Optionen von `fork`, scheitert vorher.
  - **8** `window-notices.ts`: `App.vue` hört immer zu, Hinweise warten, bis Umgebung oder Startseite sie zeigt. Test auf das Modul (neu, kann vorher nicht scheitern); die Seite „claude fehlt“ selbst zeigt sie weiter nicht, aber sie gehen nicht mehr verloren.
  - **9** Drei Terminals in Folge `open-failed` → Helfer wird beendet und startet neu (die übrigen Terminals hängen über „Verbindung verloren“ neu an). Test in `windows-pty.test.ts`, scheitert vorher. Text für die Meldung bei node-pty steht unten.
  - **10** `readableWorkerFailure`: `EINVAL`/`ENOMEM` beim Start des Workers ergibt „Minimap konnte keinen Arbeits-Thread … starten (EINVAL). Meist ist der Speicher des Rechners voll …“ (Deutsch und Englisch). Test, scheitert vorher.
  - **11** `capture()` in der E2E zeigt im Fuß `C:\Projekte\Nordlicht` statt des Testordners und stellt danach den echten Pfad her. Kein Unit-Test (nur Bilder); geprüft beim nächsten `npm run screenshots`. Die Kachel „Verbinden gescheitert“ hinter „Neue Session“ bleibt: Sie ist die fortgesetzte Session aus einem früheren Fall, deren nachgebautes `attach` scheitert; das Bild zeigt damit einen echten Zustand.
- Text für eine Meldung bei node-pty (nicht gesendet, das tut Luis, falls gewünscht):

  Grundlage ist die Review (Ablauf in node-pty gelesen, nicht nachgestellt); vor dem Senden mit einer kleinen Nachstellung prüfen.

  > **Windows: pseudoconsole stays open when `new Worker` fails in `WindowsPtyAgent`** (1.2.0-beta.19). Under memory pressure (committed memory exhausted), `spawn()` threw `EINVAL` from `new Worker(...)` for the conout pipe. At that point the ConPTY handle and `OpenConsole.exe` had already been created, and nothing closes them, so every failed spawn leaves a pseudoconsole and a console host process behind. Expected: on any error after `CreatePseudoConsole`, close the pseudoconsole (and the pipes) before rethrowing. Seen in an Electron utility process hosting all PTYs of the app; repro: start PTYs until `new Worker` fails, then count `OpenConsole.exe`.
- Abschluss (4. Dezember 2026): `npm run check:full` grün (943 Unit-Tests, 7 übersprungen; E2E fake 92, real 3, sprache 1, englisch 1; `build:win`; Rauchtest des Pakets). Punkt 11 geprüft: `npm run screenshots` grün, im Fuß der Bilder steht `C:\Projekte\Nordlicht`. Alle Kriterien abgehakt → `resolved`. Die Meldung bei node-pty bleibt Luis überlassen (Text oben).
