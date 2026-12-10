# 41: Clickdummy: „Neues Terminal“ und die Shell-Kachel

**What to build:** Ein klickbarer Clickdummy (Skill `ui-clickdummy`) zeigt die Karte „Neue Session“ mit dem dritten Knopf „Neues Terminal“, die Shell-Kachel in beiden Zuständen, die Gruppe „Terminals“ im Reiter „Sessions“ und die Rückfragen beim Schließen.

**Type:** prototype

**Status:** resolved

Plan: [Shell](../specs/shell.md).

## Abnahmekriterien

- [x] Clickdummy unter `.scratch/terminal/prototype/shell/` im echten Stil der App.
- [x] Karte „Neue Session“ mit „Neues Terminal“ neben „Mit Optionen“ und „Vorlage wählen …“, auch im Zustand „Claude Code nicht bereit“ (Knopf bleibt an).
- [x] Shell-Kachel im Raster zwischen Sessions: *offen* und *beendet (Code 1)* mit „Schließen“ und „Neu öffnen“, Titel und Startordner; klar von einer Session unterscheidbar.
- [x] Reiter „Sessions“ mit der Gruppe „Terminals“.
- [x] Rückfrage beim Schließen einer offenen Shell-Kachel und der Dialog beim Beenden mit „2 Terminals werden geschlossen“.
- [x] Der Nutzer hat den Clickdummy gesehen; Änderungen daraus stehen im Plan oder in den Tickets 42 bis 47.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
- 2026-12-09, erste Runde gebaut: [Clickdummy](../prototype/shell/clickdummy.html), [README](../prototype/shell/README.md). Vor dem Bau gewählt: Daten angelehnt an dieses Repo, Gruppe „Terminals“ ganz unten im Baum, Shell-Kachel mit Terminal-Zeichen und Wort statt Statusfarbe. Geprüft im eingebauten Browser bei 1280, 1030 und etwa 556 px Breite: Neues Terminal, `npm run dev`, Strg+C, `exit 1`, Rückfrage beim Beenden, Stress-Zustand per Klick bzw. Hash. `impeccable shot` lief nicht (kein Chrome gefunden). Offen ist das letzte Kriterium: Der Nutzer hat ihn noch nicht gesehen.
- Aufgefallen im Stress-Zustand: Mehrere Shells im selben Ordner heißen gleich („Terminal · src“). Zu entscheiden: eine Nummer anhängen oder so lassen.
- 2026-12-09, entschieden: mit Nummer („Terminal · src (2)“), stabil und kleinste freie Nummer für eine neue (Plan, Entscheidung 19; Ticket 47). Im Clickdummy umgesetzt. Nebenbei: Die Raute wird jetzt auch in Vorschauen geschrieben, die die Seite als `data:`-URL zeigen.
- 2026-12-09, auf Wunsch des Nutzers entfernt: der Hinweis „Endet mit dem Fenster“ auf der Kachel und im Vollbild. Dass Shells mit dem Fenster enden, sagen die Rückfragen.
- 2026-12-09, alle Erklärtexte entfernt (Plan, Entscheidung 20): „Letzte Ausgabe bleibt lesbar“, erklärende Tooltips an Zustandswort und „Neues Terminal“, der Hinweis im Explorer, die Zusatzsätze in den Rückfragen. Die Befehle der Fake-Shell stehen jetzt in der Prototyp-Leiste statt unter dem Terminal.
- 2026-12-09, Runde 3: an die Felder aus `app-rahmen/36` angepasst (Zweig `worktree-triage-app-rahmen-36`, Tickets 37 bis 44). Shell im Feld mit Kopfzeile wie `SessionHeader.vue`, ✕ schließt nur das Feld, „Terminal schließen …“ im ⋯-Menü, „Neues Terminal“ im leeren Feld, „Anordnung öffnen“ und „in der Anordnung“/„im Feld“ auch für Shells. Vorschlag als Entscheidung 21 im Plan, noch zu bestätigen. Geprüft im eingebauten Browser bei 1280 px: `#split`, ⋯-Menü, ✕ am Feld (Shell bleibt als Kachel), geparkte Anordnung, `#stack` mit „Neues Terminal“ im leeren Feld.
- 2026-12-09, Runde 4: Nutzer entschied, ✕ in der Kopfzeile einer Shell schließt die Shell (Rückfrage, solange offen), nicht nur das Feld. „Terminal schließen …“ aus dem ⋯-Menü entfernt. Entscheidung 21 angepasst. Geprüft: `#split` › ✕ › Rückfrage › Shell und Feld weg; ✕ auch im Vollbild (`#full=t5`).
- 2026-12-09: `Strg+Umschalt+W` wirkt bei einer Shell wie ✕ (Entscheidung des Nutzers).
- 2026-12-09, Runde 5: Entscheidung 21 bestätigt; neu Entscheidung 22: Neues ersetzt nie das aktive Feld, sondern öffnet in einem neuen Feld daneben (gilt auch für Sessions, Ticket 35). Im Dummy geprüft: `#split` › Strg+Umschalt+` › drittes Feld; Kachel einer Session aus dem Raster › viertes Feld; Kachel einer Shell im Feld › ihr Feld wird aktiv. Blocker der Tickets 42, 43 und 45 an app-rahmen gebunden.
- 2026-12-09: Entscheidung 22 gilt auch für Dateien (Explorer-Klick, `Cmd/Strg+P`); im Shell-Dummy nicht nachgebaut, da er keine Dateien öffnet.
- 2026-12-09: Kein Platz rechts › neues Feld darunter (Entscheidung 22); im Dummy nicht nachgebaut, er kennt nur eine Richtung.
- 2026-12-09: Auch darunter kein Platz › trotzdem darunter, Felder unter die Mindestgröße (Entscheidung 22).
- 2026-12-09: Vom Nutzer abgenommen und geschlossen. Änderungen stehen in den Entscheidungen 19 bis 22 des Plans, in den Tickets 42 bis 47 und im neuen Ticket 35.
