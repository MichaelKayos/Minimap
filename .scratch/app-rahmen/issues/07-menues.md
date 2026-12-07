# 07: Menüs: App-Menü und Kontextmenüs

**Früher:** `i18n/02`

**What to build:** Alle Menüs über den Katalog. Bezug: [Plan](../specs/i18n.md), Abschnitt 4.3.

- `menu-template.ts` bekommt die Nachrichten als Parameter (`menuTemplate(host, shortcut, actions, messages)`), keine Sprache aus der Umgebung. Rollen (`role`) bleiben, nur `label` kommt aus dem Katalog.
- `session-menu.ts` und `explorer/context-menu.ts` lesen die aktuelle Sprache beim Öffnen.
- Englische Bezeichnungen folgen den üblichen Namen unter macOS und Windows (Edit, Undo, Redo, Cut, Copy, Paste, Select All, View, Window, …).

**Blocked by:** 06

**Status:** resolved

- [x] Kein deutscher Text mehr in `menu-template.ts`, `session-menu.ts`, `explorer/context-menu.ts`
- [x] `menu-template.test.ts` prüft beide Sprachen und beide Plattformen
- [x] Nach dem Umschalten zeigen App-Menü und das nächste geöffnete Kontextmenü die neue Sprache

## Comments

- Umgesetzt 4. Dezember 2026 zusammen mit 01. `menuTemplate` bekommt `MenuState` (`messages`, `language`, `recording`); damit bleibt auch eine laufende Aufzeichnung nach dem Neubau des Menüs richtig markiert.
- `session-menu.ts` hat selbst keinen Text: Die Einträge kommen aus der Oberfläche (Ticket 05). `explorer/context-menu.ts` liest den Katalog bei jedem Öffnen.
- „Im Ordner zeigen“ steht in `platform/*` (`showInFolderLabel`) und gehört zu Ticket 04.
- Das Umschalten des App-Menüs prüft der e2e-Test aus 09; das Kontextmenü nach dem Umschalten nur über den Code (es wird bei jedem Öffnen neu gebaut), nicht in der laufenden App.
- Feinschliff 23 (4. Dezember 2026): drittes Kriterium wieder geöffnet. Das App-Menü prüft die E2E („schaltet ohne Neustart auf Englisch und zurück“), das Kontextmenü nur der Code (es wird bei jedem Öffnen neu gebaut). Offen: in der laufenden App die Sprache umschalten und das Kontextmenü im Explorer und auf einer Kachel öffnen (in der laufenden App zu prüfen, Agent mit Computer-Use oder Luis).
- Geprüft 4. Dezember 2026 (Feinschliff 24): paketierte App, fünf laufende Sessions. Rechtsklick (CDP-Eingabe) auf eine Kachel und auf einen Ordner im Explorer, vor und nach Ansicht → Sprache → English; `Menu.popup` im Hauptprozess mitgeschrieben statt gezeigt. Deutsch: „Öffnen | Umbenennen | Beenden“, „In Session einfügen | Daneben öffnen | Im Standardprogramm öffnen | Im Datei-Explorer zeigen | Pfad kopieren“. Englisch: „Open | Rename | End“, „Insert into Session | Open Beside | Open in Default App | Show in File Explorer | Copy Path“. App-Menü: „Datei, Bearbeiten, …“ → „File, Edit, View, Go, Window, Help“. Danach zurück auf „Wie das System“.
