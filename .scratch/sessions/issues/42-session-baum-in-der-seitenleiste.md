---
stage: verify
---

# 42: Session-Baum in der Seitenleiste

**What to build:** Die Seitenleiste lässt sich vom Explorer auf „Sessions“ umschalten. Dort stehen die Sessions des Ordners als Baum: Feature und Ticket als Überschriften, darunter die Sessions des Tickets, und Sessions, die aus einer anderen Session gestartet wurden, eingerückt unter dieser (Vorbild: die Seitenleiste der Claude-Desktop-App). So sieht man die Sessions in jeder Ansicht (Raster, Vollbild, Board, Vorschau) und öffnet sie mit einem Klick. Die Seitenleiste lässt sich am Rand in der Breite ändern; die Breite ist eine Benutzereinstellung. Gestaltung und Verhalten sind im Klick-Dummy [`prototype/session-baum/index.html`](../prototype/session-baum/index.html) festgelegt; er ist die Vorlage.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

### Umschalten und Kopf
- [x] Der Kopf der Seitenleiste ist eine Zeile: links ein Umschalter „Explorer | Sessions“ (DESIGN.md-Umschalter, an der Stelle der heutigen Überschrift), rechts „Alle einklappen“ für den offenen Reiter. Umschalter, Suchfeld und Baum beginnen an derselben linken Kante.
- [x] Der zuletzt gewählte Reiter gilt je Ordner und bleibt nach Neustart erhalten.
- [x] Strg+Umschalt+E (macOS: Cmd) öffnet den Explorer, Strg+Umschalt+S den Reiter „Sessions“; beide setzen den Fokus in den Baum, auch aus dem Terminal und im schmalen Fenster (öffnet die Schublade). Strg+Umschalt+S ersetzt „Session wechseln“; `docs/user-flows.md` ist angepasst.
- [x] Strg+Umschalt+A (nächste Session, die dich braucht) deckt diese Session zusätzlich im Baum auf und markiert sie, wenn der Reiter „Sessions“ offen ist.

### Baum
- [x] Überschriften: Feature, darunter Ticket (Nummer und Titel); hat ein Feature nur ein Ticket, eine gemeinsame Überschrift „Feature › Nummer Titel“. Sessions ohne Ticket unter „Ohne Ticket“. Archivierte Sessions erscheinen nicht.
- [x] Unter dem Ticket die Sessions, die das Ticket führt (`sessions` im Ticket). Eine Session, die aus einer anderen gestartet wurde, hängt eingerückt unter dieser. Minimap merkt sich dafür künftig die startende Session (gespeichert, übersteht Neustart); ältere Sessions ohne diese Angabe stehen auf oberster Ebene ihres Tickets. Wie der Start aus einer Session erkannt wird, ist festgehalten (Kommentar unten).
- [x] Beendete Sessions ohne laufende Nachkommen sind je Ebene zu einer Zeile „n beendet“ zusammengefasst, die sich auf- und zuklappen lässt; beendete mit laufenden Nachkommen bleiben sichtbar, grau.
- [x] Session-Zeilen zeigen Titel und rechts nur den Status-Punkt (*braucht dich* amber, *läuft* blau, *frei* grün, *beendet* grau). Das Status-Wort steht im `aria-label` und im Tooltip. Überschriften zeigen einen amber Punkt, wenn darunter (auch eingeklappt) eine Session dich braucht, sonst nichts. DESIGN.md hält diese Ausnahme von „The Word Beside the Colour Rule“ für die Seitenleiste fest.
- [x] Zeilen 28px hoch, Einzug 13px je Ebene (begrenzt wie im Explorer), kein Text unter 12px, keine Schatten oder Glühen; Titel werden gekürzt, der volle Titel steht im Tooltip.
- [x] Der Baum folgt Änderungen live (neue, beendete, umbenannte Sessions, Status), ohne Fokus oder Auf-/Zugeklapptes zu verlieren.

### Bedienen
- [x] Ein Klick auf eine Session öffnet sie im Vollbild, aus jeder Ansicht; die offene Session ist im Baum markiert. Im schmalen Fenster schließt sich danach die Schublade.
- [x] Ein Klick auf den Chevron klappt; ein Klick auf einen Ticket-Titel öffnet das Ticket im Board.
- [x] Tooltip nach 500 ms bei Maus und Tastaturfokus: Titel, Status-Wort, Zahl der Subagents, letzte Nachricht; verschwindet bei Klick, Menü, Scrollen und Taste.
- [x] Rechtsklick, Umschalt+F10 oder Menütaste öffnen ein Kontextmenü. Session: Öffnen, Daneben öffnen, Umbenennen …, Archivieren, Ticket öffnen (nur mit Ticket), Beenden … (fragt wie `StopQuestionDialog`) bzw. Fortsetzen. Ticket: Ticket öffnen, Neue Session zum Ticket …, Ein-/Aufklappen. Feature und „Ohne Ticket“: Ein-/Aufklappen. Das Menü geht mit Pfeiltasten, Pos1/Ende und Buchstaben; Esc und Tab schließen es und geben den Fokus an die Zeile zurück.
- [x] Tastatur im Baum (`role="tree"`, wandernder Tabindex): ↑ ↓, ← → (zuklappen/zum Elternteil, aufklappen), Pos1/Ende, `*` klappt Geschwister auf, Buchstaben springen, Enter öffnet bzw. klappt, `/` springt ins Suchfeld.

### Suche
- [x] Unter dem Kopf ein Feld „Session suchen“, gestaltet wie „Datei suchen“. Tippen filtert den Baum: passende Sessions (Titel) samt Vorfahren, alles aufgeklappt, beendete nicht gefaltet, Treffer markiert. Passt ein Ticket (Nummer, Titel) oder Feature, erscheinen alle seine Sessions.
- [x] ↓ geht in den Baum, Enter öffnet den ersten Treffer, Esc leert das Feld. Ohne Treffer: „Keine Session passt zu „…““ mit „Suche leeren“. Strg+F (Fokus in der Seitenleiste) fokussiert das Feld, ohne die Suche im Terminal zu stören.

### Breite
- [x] Am rechten Rand der Seitenleiste ein Griff (`role="separator"`, nach `SplitDivider.vue`): in Ruhe die 1px-Linie, beim Überfahren (nach 150 ms) und Ziehen `line-accent`; 8px Fläche, zur Hauptfläche hin versetzt; `col-resize`, beim Ziehen eine Abdeckung über dem Fenster.
- [x] Pfeiltasten ±16px, mit Umschalt ±64px; Pos1/Ende = Minimum/Maximum; Enter oder Doppelklick setzt auf den Standard zurück. `aria-valuenow/min/max` stimmen.
- [x] Standard 252px, Minimum 200px, Maximum `min(480px, 50vw)`. Ist das Fenster zu schmal, wird nur die Darstellung begrenzt, nicht der gespeicherte Wert.
- [x] Die Breite ist eine Benutzereinstellung (eine für beide Reiter, alle Ordner und Fenster), gespeichert beim Loslassen bzw. kurz nach Tastenschritten, und gilt nach Neustart.
- [x] Im schmalen Fenster (Schublade) gibt es keinen Griff; die Schublade nutzt die gespeicherte Breite, höchstens `100vw − 24px`. Geöffnet bekommt sie den Fokus, der Rest ist `inert`, geschlossen ist sie nicht erreichbar; der Knopf trägt `aria-expanded`.

### Zustände und Qualität
- [x] Leerer Ordner: eine Zeile „In diesem Ordner laufen keine Sessions.“ und ein ruhiger Knopf „Neue Session“ (kein Hauptknopf).
- [x] Lässt sich eine Session nicht öffnen (z. B. läuft sie in einem anderen Programm), zeigt die Zeile den Grund und „Erneut versuchen“.
- [x] Texte auf Deutsch und Englisch; Begriffe wie im `GLOSSARY.md`; neue Begriffe dort ergänzt.
- [x] Unit-Tests für den Aufbau des Baums (Gruppen, Ketten, Falten beendeter, Suche) und für Grenzen und Speichern der Breite; E2E: umschalten per Klick und Tastenkürzel, Session aus dem Baum öffnen, suchen, Breite ziehen und nach Neustart wiederfinden.

## Entscheidungen

- **Was verbindet (Frage 1):** Beides. Feature und Ticket sind Gruppen-Überschriften; darunter die Sessions, die am Ticket hängen (das Ticket führt sie heute schon: `linkSession` in `src/main/workflow/write.ts`, Liste `sessions` im Ticket). Sessions, die aus einer anderen Session heraus gestartet wurden, hängen unter dieser. Dafür merkt sich Minimap künftig die startende Session; ältere Sessions haben keine. Wie Minimap das zuverlässig erkennt (eigener Start, `claude --bg` aus einer Session), ist bei der Umsetzung zu klären.
- **Welche Sessions (Frage 2):** Laufende Sessions und kürzlich beendete, diese ausgegraut und einklappbar, damit eine Kette sichtbar bleibt. Sessions ohne Ticket stehen unter „Ohne Ticket“. Archivierte erscheinen nicht.
- **Umschalten (Frage 3):** Zwei Reiter oben in der Seitenleiste, „Explorer“ und „Sessions“, je mit Tastenkürzel. Die Seitenleiste merkt sich den zuletzt gewählten je Ordner; im schmalen Fenster (Schublade) gleich.
- **Zeilen und Klicks (Frage 4):** Ein Klick öffnet die Session im Vollbild, in jeder Ansicht, auch aus dem Raster (geändert: zuerst war im Raster nur das Fokussieren der Kachel vorgesehen). Beim Überfahren die letzte Nachricht. Rechtsklick bietet dieselben Aktionen wie die Kachel. (Status-Wort und Zahlen in der Zeile: ersetzt durch Frage 8.)
- **Breite (Frage 5):** Die Seitenleiste lässt sich an ihrem Rand per Ziehen in der Breite ändern (auch per Tastatur am Griff). Die Breite wird in den Einstellungen des Benutzers gespeichert und gilt für beide Reiter. Einzelheiten in den Abnahmekriterien.
- **Review mit Impeccable (Frage 6):** Alle Befunde werden umgesetzt. Status-Farben nach DESIGN.md und Wörter nach Glossar, nichts unter 12px, Umschalter statt Reiterleiste, Zeilen 28px und Einzug 13px wie im Explorer, verschmolzene Überschrift bei einem Ticket, Beendete nur über „n beendet“, Kontextmenü mit Tastatur und Rückfrage beim Beenden, Tooltip auch bei Fokus, leere und Fehlerzustände. (Status-Wort neben dem Punkt und „n braucht dich“ im Kopf: ersetzt durch Fragen 8 und 9.)
- **Tasten (Frage 7):** Strg+Umschalt+S öffnet „Sessions“ und ersetzt „Session wechseln“; Strg+Umschalt+E den Explorer; Strg+Umschalt+A deckt die nächste Session, die dich braucht, auch im Baum auf.
- **Nur Punkte (Frage 8):** Session-Zeilen zeigen nur den farbigen Punkt, Überschriften einen amber Punkt, wenn darunter eine Session dich braucht. Das Wort steht im Tooltip und im `aria-label`. Bewusste Ausnahme von DESIGN.md „The Word Beside the Colour Rule“ (zu viel Text in der schmalen Leiste).
- **Kopf der Seitenleiste (Frage 9):** Eine Zeile: links der Umschalter, bündig mit Suchfeld und Baum, rechts „Alle einklappen“. Kein Hinweis neben dem Umschalter, keine Zusammenfassung „n offen“.
- **Suche (Frage 10):** Feld „Session suchen“ wie „Datei suchen“, aber als Filter direkt im Baum.

## Comments

- Heute kennt `Session` (`src/shared/session.ts`) keine Beziehung zwischen Sessions, nur `subagents` (Helfer innerhalb einer Session) und `replaces` (frühere IDs derselben Session). Die Seitenleiste (`EnvironmentView.vue`) zeigt nur `FileExplorer`.
- Für die Umsetzung zu klären und hier festzuhalten: wie die startende Session erkannt wird (Start aus Minimap, `claude --bg` aus einer Session) und wo sie gespeichert wird; wo die Benutzereinstellung für die Breite liegt (es gibt noch keinen Store für Einstellungen unter `stores/`); ob Strg+F mit der Suche im Terminal kollidiert.
- Das Ticket ist groß; bei der Umsetzung ggf. teilen: (a) Umschalter, Baum aus Ticket-Daten, Öffnen, Suche; (b) Beziehung „gestartet aus“ und Ketten; (c) verstellbare Breite.

### Umsetzung (Branch `feature/session-baum-seitenleiste`)

- **Start aus einer Session erkennen:** Minimap liest das Transkript der startenden Session: ein Bash- oder PowerShell-Aufruf `claude … --bg` und im zugehörigen Ergebnis die Zeile `backgrounded · <8 Hex> · Name`. Die 8 Hex-Zeichen werden mit der ID (oder `replaces`) der neuen Session in einem Zeitfenster abgeglichen (`src/main/adapters/claude-data/started-sessions.ts`, `src/main/sessions/started-from.ts`). Die Paare stehen in `userData/started-from.json` und überstehen den Neustart; `Session.startedFrom` kommt mit dem nächsten Push, eine neue Kind-Session kann also einen Push lang oben stehen. Zweiter Weg, vorrangig: Startet die Desktop-App eine Session (`start_session`), schreibt Claude Code in die erste Zeile ihres Transkripts `{"type":"derived-from","sessions":[{"id":<startende>,"via":"launch"}, …]}`; mehrere `launch`-Einträge sind die startende Session und ihre früheren IDs (vor `/clear`), die heutige zuerst. Minimap liest nur diese Zeile (`readLaunchedFrom`). Steht die startende Session in einem anderen Ordner, bleibt die neue auf oberster Ebene. Beide Formate sind intern (beobachtet mit `claude` 2.1.337).
- **Breite:** Benutzereinstellung `sidebarWidth` in `settings.json` (200–480, Standard 252), IPC `app.sidebarWidth`/`setSidebarWidth`/`sidebarWidthChanged`, damit alle Fenster folgen.
- **Reiter je Ordner:** `localStorage` `minimap.sidebar.tab` (Ordnerpfad → Reiter).
- **Strg+F:** nur mit Fokus in der Seitenleiste; die Ticketsuche im Board (`FeatureList.vue`) tritt dann zurück. Im Terminal bleibt Strg+F dessen Suche.
- **Abweichung Wortlaut:** Der Knopf heißt „Alle zuklappen“ (wie bisher im Explorer und in dessen Tests), nicht „Alle einklappen“.
- **Kontextmenü:** ein HTML-Menü (`TreeMenu.vue`) statt des nativen, weil es mit Buchstaben, Pos1/Ende und Fokus-Rückgabe bedient werden muss.
- **Kürzlich beendet** heißt: höchstens 7 Tage seit der letzten Nachricht (`RECENT_ENDED_MS`).
- **Beenden …** fragt genau dann, wenn auch die Kachel fragt (der Hauptprozess entscheidet über `StopQuestionDialog`).
- **Neue Session zum Ticket …** öffnet das Ticket im Board und dort den Start-Dialog (`requestStart(path, true)`).
- **Archivieren** geht über `archiveSession` des Agent SDK (`src/main/archive.ts`); ein Fehler erscheint als Hinweis.
- Eine Session, die zwei Tickets führen, steht nur unter dem ersten.
- **Geprüft:** `npm run check`, `npm run test:e2e` (Fake-Stufe, mit `claude`-Attrappe), Screenshots der laufenden App mit dem Klick-Dummy verglichen. Mit echtem `claude` 2.1.337 geprüft: Eine Session (`claude -p`) startete mit `claude --bg` eine zweite. Das Transkript meldete `backgrounded · 84cb53bc · kind-test`, die App (echte Plattform, echte `~/.claude`-Daten) hängte die zweite eingerückt unter die erste.
- **Verschachtelte Aufrufe:** Ruft eine Session `claude -p '… claude --bg …'` auf, steht die Zeile `backgrounded` auch in der Antwort an sie. Melden mehrere Sessions denselben Start, gilt der späteste Aufruf, also die innere Session (beim Test mit echtem `claude` gefunden).
- **derived-from geprüft:** Der Eintrag steht im Transkript der gestarteten Session. `launch` nennt die startende (geprüft an dieser Umsetzungs-Session, gestartet aus „PR17 testing“; 15 von 315 Transkripten haben ihn). `clear`, `compact` und `resume` beschreiben dieselbe Session und zählen nicht als Start.
- **Fehlerzeile:** Grund und „Erneut versuchen“ stehen sichtbar unter der Zeile, aber für Vorleser verborgen (in `role="tree"` dürfen nur Einträge stehen). Vorleser hören den Grund über `aria-describedby` der Zeile und eine Meldung; Enter auf der Zeile versucht es erneut.
- **Verschmolzene Überschrift beim Suchen:** Ob ein Feature eine gemeinsame Überschrift „Feature › Nummer Titel“ bekommt, richtet sich nach seinen Tickets mit Sessions, nicht nach den Treffern. So springt die Form beim Tippen nicht.
- **Offen (aus dem Review, nicht geändert):** Im schmalen Fenster geht der Fokus nach dem Öffnen einer Session aus der Schublade auf den Knopf der Schublade, nicht in die Session. Bei offener Schublade ist nur `main` `inert`, Kopf- und Statusleiste bleiben erreichbar (wie vor diesem Ticket).
- **Nachpolitur:** Strg+Umschalt+A leert eine Suche, die die gesuchte Session verbirgt. Die Leertaste öffnet und klappt nichts (wie im WAI-ARIA-Baum). Gesperrte Menüeinträge sind fokussierbar und nennen den Grund im `title`. Im schmalen Fenster geht der Fokus nach dem Öffnen aus der Schublade ins Terminal der Session. Bei offener Schublade sind auch Kopf- und Statusleiste `inert`, außer dem Knopf der Schublade und den Hinweisen mit „Rückgängig“.
- **Weiter (nicht Teil dieses Tickets):** Vorschläge zur engeren Anbindung an Agent SDK und CLI (z. B. `state`/`waitingFor` aus `claude agents --json`, `getSessionInfo` statt Liste aller Projekte) stehen in [`research/agent-sdk-integration.md`](../research/agent-sdk-integration.md).
