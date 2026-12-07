# 20: Startseite überarbeitet: was dich braucht zuerst, Fehler ohne Sackgasse, Tastatur

**Früher:** `session-app/59`

**What to build:** Die Startseite zeigt zuerst, in welchem Ordner eine Session dich braucht, hält Fehler und Hinweise über der Liste, ohne die Karten zu verlieren, und lässt sich mit Pfeiltasten und Entf bedienen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine Karte, in deren Ordner eine Session dich braucht, trägt die Behandlung der Kachel (Grund `amber-bg`, Rahmen `amber-line-strong`) und das Wort „braucht dich“ mit Punkt; neben „Zuletzt geöffnet“ steht „1 Ordner braucht dich“ bzw. „N Ordner brauchen dich“, nur wenn es einen gibt.
- [x] Scheitert Öffnen, Entfernen oder Rückgängig, steht ein Hinweis mit dem Grund über der Liste (rot, `role="alert"`, mit Schließen); die Karten bleiben stehen. Bisher ersetzte ein gescheitertes Entfernen die ganze Liste durch „Die Liste ließ sich nicht laden“, und ein gescheitertes Öffnen zeigte nichts.
- [x] Lässt sich die Liste nicht laden, bietet die Seite „Erneut versuchen“ an; ebenso der Hinweis, dass die Session-Übersicht nicht aktualisiert werden konnte.
- [x] Fenster-Hinweis, „Rückgängig“ und die Übersicht-Meldung stehen über der Liste statt darunter, damit sie auch bei vielen Ordnern sichtbar sind.
- [x] Beim Öffnen zeigt die angeklickte Karte einen Drehkreis statt des Pfeils (`aria-busy`); die Ansage „Ordner wird geöffnet …“ bleibt für Bildschirmleser.
- [x] ✕ (Aus der Liste entfernen) steht neben der Karte, nicht mehr im selben Rahmen direkt neben dem Pfeil zum Öffnen.
- [x] Pfeil hoch/runter, Pos1 und Ende gehen durch die Karten; Entf (unter macOS auch ⌫) entfernt die fokussierte Karte, mit „Rückgängig“; der Fokus bleibt danach in der Liste.
- [x] „Ordner öffnen“ nennt sein Kürzel im Tooltip (Cmd+O bzw. Ctrl+Shift+O) und in `aria-keyshortcuts`.
- [x] Die leere Liste sagt, was hier erscheinen wird und wie (Knopf oder Kürzel), statt nur „Noch kein Ordner geöffnet.“
- [x] „Ordner nicht gefunden“ ist rot statt gelb: Gelb heißt nur „braucht dich“.
- [x] Pfade in Cascadia Mono; Ordner- und Pfeilsymbol `muted`, der Pfeil wird erst unter der Maus oder im Fokus `accent`.
- [x] Die Zeit ist kurz („vor 3 Std.“, „gestern“) wie auf der Kachel, die genaue Zeit steht im Tooltip.
- [x] Texte deutsch und englisch in `src/shared/i18n/{de,en}/start.ts`.
- [ ] Im Fenster geprüft (macOS und Windows), auch mit vielen Ordnern, einem fehlenden Ordner und leerer Liste.
- [x] `docs/user-flows.md` (Ablauf 2 und Tastenkürzel) nennt Pfeiltasten und Entf auf der Startseite und den Hinweis „N Ordner brauchen dich“.

## Comments

- Aus der UI/UX-Prüfung der Startseite (Impeccable critique und polish), 7. Dezember 2026; nicht im Fenster geprüft.
- Typecheck, ESLint und Vitest grün; E2E nicht gelaufen. Die Selektoren der E2E-Fälle (`h1=Startseite`, `.start .logo`, `.start .intro p`, `.card .path`, `button*=<Name>`, `button[aria-label="<Name> aus der Liste entfernen"]`, `.undo` mit „Rückgängig“, `div.missing` mit „Aus der Liste entfernen“) bleiben gültig. Die Bilder `startseite` und `ordner-fehlt` ändern sich.
- Offen: Workflow-Tickets, die auf dich warten, zeigt die Startseite nicht; dafür fehlen dem Fenster der Startseite die Daten (es kennt nur die Übersicht der Sessions je Ordner). Die Übersicht kennt nur den dringendsten Status, nicht wie viele Sessions dich brauchen.
- Entschieden mit dem Nutzer (7. Dezember 2026): Die Reihenfolge bleibt „zuletzt geöffnet“, damit Karten nicht springen; Ordner, die dich brauchen, sind nur hervorgehoben.
- Kein Fokus beim Laden auf der ersten Karte: Ein Fokusring beim Start wäre laut; mit Tab kommt die erste Karte gleich nach „Ordner öffnen“.
- Nachbesserung nach Rückmeldung des Nutzers (7. Dezember 2026): Kopfzeile als Raster: Zeichen (40 px), Titel und „Ordner öffnen“ in einer Zeile auf die Mitte des Titels, der Satz darunter über die ganze Breite. Zeichen, Satz, „Zuletzt geöffnet“ und Karten teilen eine linke Kante. ✕ steht nicht mehr neben der Karte, sondern liegt als eigener Knopf in ihrem rechten Rand links vom Pfeil; sichtbar beim Zeigen auf die Karte oder mit der Tastatur. Die Karten nehmen damit die ganze Breite, und „1 Ordner braucht dich“ schließt rechts mit ihnen ab. E2E der Startseite unter Linux grün (`.start .intro` statt `.start .intro p`), Bild `startseite` erneuert. Die schmale Ansicht (unter 520 px, Knopf unter dem Satz) ist nur im CSS umgesetzt, nicht im Bild geprüft.
