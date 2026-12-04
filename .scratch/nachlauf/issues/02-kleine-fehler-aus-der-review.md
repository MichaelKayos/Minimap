# 02: Kleine Fehler aus der Review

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

**Status:** ready-for-agent

- [ ] Je Punkt ein Test, der vorher scheitert, oder unter „Comments“, warum keiner geht
- [ ] `npm run check:full` grün

## Comments
