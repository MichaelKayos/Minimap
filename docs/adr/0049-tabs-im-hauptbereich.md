# Tabs im Hauptbereich

Entschieden im Grilling vom 20. Dezember 2026 (Fragen 1 bis 19). Plan und Tickets: [app-rahmen, Tabs im Hauptbereich](../../.scratch/app-rahmen/specs/tabs.md) (Tickets 91 bis 100). Löst „Keine Tabs“ aus app-rahmen/01, 36 und `specs/felder.md` ab.

**Ausgangslage.** Der Hauptbereich zeigt eine Ansicht zur Zeit: das Raster, eine Seite (Feature Backlog, Board, Inbox, Workflows, Einstellungen), die Detailansicht oder den Workspace mit seiner Anordnung von Feldern. Es gibt höchstens eine Anordnung; öffnet man eine Seite, wird sie dahinter behalten (`parked`). Gespeicherte Workspaces wechselt der Umschalter, nie sind zwei offen. „Keine Tabs“ galt seit dem Fenster-Layout (app-rahmen/01): Raster und Wechsel-Kästchen sollten mehrere Sessions abdecken. DESIGN.md verbietet Tab-Leisten „for their own sake“.

**Entscheidung.**

- Über dem Hauptbereich steht eine Leiste mit Tabs. Ein Tab hält eine Ansicht des Hauptbereichs: einen Workspace oder eine Seite, auch eine Session oder Datei allein. Innerhalb eines Felds gibt es keine Tabs.
- Workspace-Tabs bleiben, bis man sie schließt. Höchstens ein loser Tab nimmt auf, was Ribbon, Seitenleiste, Suche, Kacheln und Explorer öffnen, und ersetzt dabei seinen Inhalt; er tritt an die Stelle der Detailansicht.
- Jede Session, Datei und Seite hat ein Zuhause über alle Tabs; erneutes Öffnen bringt ihren Tab nach vorn. Gezeichnet wird der vordere Tab; der zuletzt gezeigte Workspace-Tab bleibt hinter einer Seite montiert wie heute. Ein Wechsel des Tabs fragt nie; Entwürfe bleiben je Pfad erhalten, erst Schließen fragt.
- Tabs gehören zum Fenster des Ordners und werden je Ordner gemerkt; nach dem Neustart startet nichts von selbst.
- Am Tab steht nur „braucht dich“, als Punkt und Wort. Kein neuer Zustand.
- Mod+W schließt den Tab, beim letzten Tab das Fenster.

**Warum.** Die Leiste ist nicht um ihrer selbst willen da: Sie ersetzt drei Wege, die heute nebeneinander bestehen (behaltene Anordnung, Detailansicht, Wechsel über den Umschalter), durch einen. Sie macht sichtbar, was dich in einer gerade nicht gezeigten Ansicht braucht, ohne laut zu werden. Ein Zuhause je Inhalt hält die Regel, dass nie zwei Ansichten in dieselbe Session schreiben (ein `claude attach` je Session) und eine Datei nur einen Entwurf hat. Höchstens den vorderen Tab und den zuletzt gezeigten Workspace zu zeichnen hält die Zahl der WebGL-Flächen und PTY-Größen wie heute.

**Verworfen.**

- **Tabs in jedem Feld** (Editor-Gruppen wie VS Code): zwei Ebenen von Tabs, Seiten nicht abgedeckt, mehr Werkzeugleiste als ein Werkzeug für Agenten braucht.
- **Nur Workspaces als Tabs** (wie tmux, zellij, Windows Terminal): Seiten ersetzten weiter den Inhalt; der Weg Workspace → Board → zurück bliebe wie heute.
- **Tabs über die ganze App oder Gruppen über Ordner** (Arc, Edge Workspaces): Ordner sind schon Fenster; eine zweite Ebene darüber trennt, was zusammengehört.
- **Selbsttätiges Schließen oder Archivieren alter Tabs** (Arc, JetBrains): verliert stillschweigend Arbeitsstand; die Leiste rollt stattdessen und hat „Alle Tabs“.
- **Zustand „fertig, ungesehen“ am Tab** (iTerm2): ein fünfter Status neben den vier Wörtern aus `GLOSSARY.md`.
- **Alle Tabs montiert lassen:** mehrere Besitzer für Terminal, Vorschau und Canvas, mehr WebGL-Kontexte.

**Folgen.**

- Entwürfe in Dateien und Canvas hängen heute am Feld (`EditGuard` je `PaneId`); damit ein Wechsel zwischen Workspace-Tabs nicht fragt, müssen sie das Abhängen eines Felds überstehen (app-rahmen/94).
- `parked` und die Detailansicht als eigene Art entfallen im Modell (`main-view.ts`, `stores/view.ts`, `use-item-detail.ts`); der Verlauf wird je Tab geführt.
- `layouts.json` wird zu einem gemerkten Satz Tabs je Ordner; ein alter Eintrag liest sich als ein unbenannter Workspace-Tab.
- „Aktuelle Anordnung“ ist kein eigener Eintrag mehr in Seitenleiste und Umschalter.
- Ctrl+W bzw. Cmd+W verbirgt das Fenster nur noch, wenn ein Tab übrig ist (ADR 0025 bleibt sonst gültig).
- Ctrl+Tab und Ctrl+PageUp/Down gehören der App und gehen nicht mehr an die CLI im Terminal; Ctrl+1 bis 9 und Ctrl+T nur außerhalb des Terminals.
- **Mod+W (app-rahmen/98):** Die Rolle `close` von Electron entfällt. Mod+W ist der Befehl „Gehe zu › Tab schließen“ (`go-closeTab`, `window: true`): Das Menü nimmt die Taste und schickt sie ans Fenster, das entscheidet. Es schließt den vorderen Tab mit denselben Rückfragen wie ✕; am letzten Tab und auf der Startseite ruft es „Datei › Fenster schließen“ (`window-close`, ohne Kürzel), und der Hauptprozess schließt das Fenster wie sein ✕, also verbergen oder fragen nach ADR 0025. Das ✕ des Fensters, der Tray und Cmd+Q bleiben, wie sie sind. Im Terminal unter Windows und Linux geht Ctrl+W weiter an die CLI (Codex und Gemini löschen damit ein Wort).
- DESIGN.md: Die Regel gegen Tab-Leisten bleibt; diese Leiste ist die eine begründete Ausnahme.
