# 28: Start-Ansicht aus einem Guss

**Früher:** `windows-terminal/06`

**What to build:** Vom Klick auf „Neue Session“ bis zum bedienbaren Terminal sieht der Nutzer **einen** Rahmen, der sich füllt. Er sieht von Anfang an wie die fertige Session aus: Kopfzeile, Terminal-Fläche mit Hintergrund, Innenabstand und Schrift des Terminals. Die App sagt in jedem Moment, was sie gerade tut.

Vor diesem Ticket (Stand 3. Dezember 2026) wechselte die Ansicht mehrmals: eigene Start-Seite (`NewSessionView.vue`, seit diesem Ticket entfernt) mit einer Zeile Text, dann das leere Terminal mit „Terminal wird verbunden …“, dann „Attaching…“ von `claude`, dann mehrere Neuzeichnungen. Das dauert zusammen rund 10 s (siehe [Recherche](../../terminal/specs/windows-terminal-research.md), 1.2) und wirkt wie vier verschiedene Zustände.

## So soll es aussehen

```
┌─ Session ──────────────────────────────────────────────┐
│ ● startet   Neue Session            D:\Projekt   [ × ] │  Kopfzeile wie bei jeder Session
├────────────────────────────────────────────────────────┤
│                                                        │
│   ✓ Startordner geprüft                                │  Terminal-Fläche: gleicher Hintergrund,
│   ✓ Session gestartet                          2,4 s   │  gleicher Innenabstand, gleiche Schrift
│   ◐ Terminal wird verbunden …                          │
│   · Erstes Bild                                        │
│                                                        │
│                                                        │
└────────────────────────────────────────────────────────┘
```

Sobald das erste ruhige Bild von `claude` da ist, blendet die Schrittliste aus und das Terminal ein (rund 120 ms, ohne Bewegung bei `prefers-reduced-motion`). Rahmen, Kopfzeile und Größe bleiben dabei stehen.

## Schritte

| Schritt | Beginnt, wenn | Fertig, wenn |
|---|---|---|
| Startordner geprüft | Klick | `progress('launching')` |
| Session gestartet | `claude --bg` läuft | die kurze ID ist da |
| Session gefunden | `progress('discovering')` | die volle ID ist da. Geht das unter 300 ms, erscheint der Schritt nicht einzeln |
| Terminal wird verbunden | die PTY startet | erstes Stück Ausgabe |
| Erstes Bild | erstes Stück Ausgabe | das Bild steht |

**„Das Bild steht“:** nach dem ersten Stück Ausgabe 150 ms lang nichts Neues, oder ein Ende einer synchronisierten Ausgabe (`ESC[?2026l`) gefolgt von 50 ms Ruhe. Spätestens 2 s nach dem ersten Stück wird gezeigt, was da ist. Als reine Funktion mit Zeitgeber, getestet.

## Regeln

1. **Sofort da.** Der Rahmen steht unter 100 ms nach dem Klick, vor jedem Aufruf von `claude`.
2. **Kein Sprung.** Zwischen den Schritten ändert sich weder Größe noch Lage von Rahmen und Kopfzeile. Das Terminal entsteht früh im Hintergrund in der endgültigen Größe (Ticket 05) und wird nur eingeblendet.
3. **Zeiten erst, wenn es dauert.** Ein Schritt zeigt seine Dauer, sobald er länger als 1 s läuft. Nach 8 s kommt eine zweite Zeile: „Das dauert länger als üblich.“
4. **Fehler am Ort.** Scheitert ein Schritt, steht die Meldung an diesem Schritt, mit „Erneut versuchen“ und, bei fehlendem Vertrauen in den Ordner, dem Befehl wie heute. Kein Wechsel auf eine andere Seite.
5. **Dieselbe Ansicht für jedes Anhängen.** Auch eine vorhandene Session, die geöffnet oder fortgesetzt wird, zeigt die letzten beiden Schritte statt der Ecke „Terminal wird verbunden …“. Startet Claude Code eine ruhende Session neu („Session is starting“), heißt der Schritt „Session wird geweckt …“.
6. **Die Kachel macht mit.** Im Raster erscheint die neue Session sofort als Kachel an ihrem Platz, mit Status „startet“ und dem laufenden Schritt als eine Zeile. Die Meldung in der Ecke (`operation-stack`) entfällt für den Start.
7. **Tastatur.** Der Fokus liegt ab dem Klick im Rahmen. Was der Nutzer vor dem ersten Bild tippt, geht nicht verloren: Es wird gesammelt und nach dem ersten Bild als Eingefügtes an die Session gegeben. Esc bricht den Start nicht ab.
8. **Vorlesen.** Die Schrittliste ist `role="status"`, jeder Schritt wird einmal angesagt.

## Wo

- Die Schritte kommen aus dem Hauptprozess wie heute (`StartPhase`), ergänzt um die zwei Schritte des Terminals aus `TerminalPane.vue` (`attachState`, heute `starting | running | ended`).
- Ein Zustand je Session im Store beschreibt den Aufbau. `NewSessionView.vue` und `LoadingNotice` in der Ecke des Terminals gehen in einer Komponente auf. (Plan von damals; umgesetzt als `StartSteps.vue`, `NewSessionView.vue` gibt es nicht mehr.)
- Farben und Abstände aus `App.vue` und `terminal-look.ts`, nichts Neues erfinden.

**Blocked by:** None (can start immediately). Profitiert von terminal/05 und terminal/08, hängt aber nicht daran.

**Status:** ready-for-human — Luis: auf einem Mac die Start-Ansicht ansehen (Schnellstart kalt und warm) und prüfen, dass PTY, Tastatur und Aussehen des Terminals wie vorher sind (`terminal/12`, Abschnitt macOS).

- [x] Vom Klick bis zum fertigen Terminal bleibt ein Rahmen stehen. Größe und Lage von Rahmen und Kopfzeile ändern sich nicht (E2E misst die Rechtecke vor und nach)
- [x] Der Rahmen steht unter 100 ms nach dem Klick (Aufzeichnung)
- [x] Jeder Schritt aus der Tabelle erscheint mit dem richtigen Zustand: offen, läuft, fertig, gescheitert
- [x] Das Terminal wird erst gezeigt, wenn das Bild steht. „Attaching…“ und die ersten Neuzeichnungen sind nicht zu sehen
- [x] Unit-Tests für „das Bild steht“: Ruhe nach 150 ms, Ende einer synchronisierten Ausgabe, Obergrenze 2 s
- [x] Ein gescheiterter Start zeigt die Meldung am Schritt, mit „Erneut versuchen“. Der Fall „Workspace not trusted“ zeigt im selben Rahmen das Terminal, in dem Claude Code selbst fragt; nach einem Nein steht am Schritt „In Minimap bestätigen“ und „Erneut versuchen“ (berichtigt in Feinschliff 23: ursprünglich „zeigt den Befehl wie heute“; den Befehl zum Kopieren gibt es seit aa36932 nicht mehr)
- [x] Eine vorhandene Session öffnen zeigt dieselbe Ansicht mit den letzten beiden Schritten
- [x] Die Kachel der neuen Session steht sofort im Raster, mit Status „startet“
- [x] Vor dem ersten Bild Getipptes kommt in der Session an
- [x] `prefers-reduced-motion`: kein Überblenden, kein drehender Kreis
- [x] E2E auf Windows grün, die vorhandenen Fälle zum Start sind angepasst. Screenshots der Schritte liegen bei (`npm run screenshots`)
- [ ] Die Ansicht gilt auf beiden Systemen (E-1 im [Plan](../../terminal/specs/windows-terminal.md)): ein Code-Pfad, keine Verzweigung nach Plattform. Unter macOS bleiben PTY, Tastatur und Aussehen des Terminals unverändert

## Comments

- E-1 entschieden (Nutzer, 3. Dezember 2026): beide Systeme. Unter macOS hält `outputFilter` die Ausgabe der Login-Shell schon zurück, bis `claude` beginnt. Die neue Regel „das Bild steht“ kommt danach und ändert daran nichts.
- Die Wartezeit selbst (2,4 s für `claude --bg`, bis zu 7,6 s Aufbau beim ersten Anhängen) liegt in Claude Code. Dieses Ticket macht sie nicht kürzer.
- Zu prüfen beim Umsetzen: ob `claude attach` schon starten kann, sobald die kurze ID aus `claude --bg` da ist, parallel zum Finden der vollen ID. `attachNow` braucht nur die kurze ID. `mayAttach` und `reserved` in `new-session.ts` müssen dabei weiter verhindern, dass ein anderes Fenster die Session zuerst öffnet.
- Umgesetzt 4. Dezember 2026. `src/renderer/src/start-steps.ts` beschreibt den Aufbau als reine Funktionen (Schritte, Zustände, Zeiten, „dauert länger“, Getipptes), `StartSteps.vue` zeigt ihn auf der Fläche des Terminals. Der Store führt den Aufbau je Session (`builds`), vor der ID in `newSession.build`. `NewSessionView.vue` und die Ecke „Terminal wird verbunden …“ sind weg, der Start erscheint nicht mehr in `operation-stack`. Das Vollbild mit Kopfzeile („startet“, „Neue Session“ oder der Name aus dem Dialog) steht ab dem Klick; die Leiste mit „Raster“ ist auch während des Starts da. Ein Code-Pfad für beide Systeme.
- **Regel „das Bild steht“ geändert (Entscheidung beim Umsetzen):** Echtes `claude attach` (2.1.336) schaltet *zuerst* auf den zweiten Bildschirm (`ESC[?1049h`) und schreibt *danach* „Attaching…“. Ein Warten auf den zweiten Bildschirm hilft darum nicht. Neu: Ausgabe, die außer Steuerfolgen nur „Attaching…“ oder „Session is starting“ zeigt, ist noch kein Bild; erst ab dem ersten anderen sichtbaren Text zählen 150 ms Ruhe, 50 ms nach `ESC[?2026l` und die Obergrenze von 2 s. Kommt 20 s lang nichts anderes, wird gezeigt, was da ist. „Session is starting“ benennt den Schritt in „Session wird geweckt“ um. Gilt auch für `terminal:settled` aus Ticket 01, das bisher schon nach „Attaching…“ feuerte. Kostet, wenn Claude Code die Platzhalter umbenennt: Das Terminal erscheint dann wieder schon mit dem Platzhalter (nicht schlimmer als vorher).
- Gefunden beim Prüfen mit echtem `claude`: Die App hängt eine neue Session oft schon im Hintergrund an, bevor `claude --bg` zurückkommt (sie steht dann in der Session-Liste). Dabei ging das vorher Getippte verloren. Jetzt gehen die Schritte des Starts mit dem Stand dieses Terminals weiter (`continueWith`), das Getippte wird auch eingefügt, wenn das Bild schon steht.
- Geprüft: Unit-Tests (`screen-settle.test.ts`, `start-steps.test.ts`). E2E unter Windows 52 grün, 1 rot: der alte Fall „speichert eine Diagnoseaufzeichnung …“, rot schon vor diesem Zweig. Neue E2E-Fälle: Start mit fehlender Workspace-Bestätigung (Rahmen sofort, Schritt läuft, Kachel „startet“ im Raster, keine Ecke, Meldung am gescheiterten Schritt, Rechtecke von Kopfzeile und Rahmen gleich) und gelungener Start mit „Attaching…“ vor dem Bild (Terminal bis dahin unsichtbar, Rechtecke gleich, vorher Getipptes kommt als Eingefügtes an). Mit echtem `claude` in der App (Maschine 1): Schritte mit Dauer ab 1 s, ein Rahmen bis zum Terminal, „hallo“ vor dem Bild getippt steht danach in der Eingabe. Bilder in `../../terminal/assets/windows-terminal/06-*.jpg`.
- Auf aa36932 umgesetzt (Bestätigung im Terminal der App): Verlangt Claude Code eine Bestätigung, liegt dessen Terminal (`StartTerminal.vue`) im selben Rahmen statt der Schritte; Kopfzeile und Rahmen bleiben (E2E misst es). Nach einem Nein steht die Meldung am Schritt „Session gestartet“, mit „In Minimap bestätigen“ und „Erneut versuchen“. Den kopierten Befehl gibt es seit aa36932 nicht mehr; das Kriterium „zeigt den Befehl wie heute“ gilt in dieser Form. E2E danach: 54 grün, 1 rot (der alte Diagnose-Fall). In einem Lauf davor war „beendet eine Session über den Papierkorb auf der Kachel“ (neu in aa36932) einmal rot: Der Klick kam wohl, bevor der Hauptprozess das Terminal der Kachel kannte (`hasTerminalWork`), darum keine Rückfrage. Im Lauf danach grün.
- Offen, darum bleibt der Status:
  - Rahmen unter 100 ms: Der Klick misst `minimap.sessions.new-frame` als User Timing im Chromium-Trace der Aufzeichnung; eine Aufzeichnung dazu ist nicht ausgewertet.
  - Vorhandene Session öffnen: zeigt laut Code dieselben Schritte (die letzten beiden), nicht eigens geprüft. „Session wird geweckt“ nicht mit einer ruhenden Session gesehen.
  - `prefers-reduced-motion`: CSS ohne Überblenden und ohne drehenden Kreis, nicht geprüft.
  - `npm run screenshots` bricht wegen des alten roten Diagnose-Falls vor dem Kopieren ab und übernimmt ohnehin nur die README-Bilder. Die E2E-Fälle machen `start-schritte`, `start-gescheitert`, `start-erstes-bild`; stattdessen liegen Bilder aus der echten App bei.
  - macOS nicht geprüft (keine Verzweigung nach Plattform im neuen Code).
  - Parallel anhängen ab der kurzen ID (Punkt oben) nicht untersucht.
  - Scheitert das Verbinden des Terminals vor dem ersten Bild, steht die Meldung am Schritt mit „Erneut versuchen“ (baut das Terminal neu); nicht eigens geprüft.
- Feinschliff 23 (4. Dezember 2026): Status bleibt `ready-for-agent`, weil noch Arbeit für einen Agenten offen ist. Rahmen unter 100 ms misst `terminal/17`. Weniger Bewegung und „vorhandene Session öffnen“ prüft die E2E aus `testing/03` (dort hakt das Ticket diese Kriterien ab). Screenshots kommen mit `quality/05`, Punkt 10. Danach bleibt nur macOS (Ticket 10, ein Mensch auf einem Mac). Das Kriterium zu „Workspace not trusted“ ist berichtigt, nicht neu geprüft: belegt durch die E2E-Fälle aus dem Kommentar zu aa36932.
- Nachtrag 4. Dezember 2026 (Feinschliff 21): Zwei offene Kriterien per E2E belegt. „Vorhandene Session öffnen“: Im Vollbild einer Session, deren `attach` noch kein Bild hat, steht dieselbe Schrittliste mit genau zwei Schritten, einer läuft. „Weniger Bewegung“: Mit `prefers-reduced-motion: reduce` (emuliert) laufen weder CSS-Animationen noch Übergänge, weder am Rahmen der wartenden Kachel noch am laufenden Schritt im Vollbild; ohne die Einstellung sieht dieselbe Prüfung Bewegung. „Session wird geweckt“ mit einer ruhenden Session ist weiter nicht gesehen.
- Nachtrag 4. Dezember 2026 (Feinschliff 24): Rahmen unter 100 ms gemessen am Paket mit echtem `claude`: 19 Starts, `minimap.sessions.new-frame` im Mittel 21 ms, schlechtester 43 ms (erster Start nach dem Öffnen des Fensters). Bild steht nach 1,7 bis 2,4 s bei laufendem Dienst, 5,5 bis 7,3 s kalt. Aufzeichnung: `quality/assets/feinschliff/24-messung/`.
- Feinschliff 25 (4. Dezember 2026): E2E auf Windows dreimal grün (`quality/06`), `npm run screenshots` neu gelaufen; Bilder der Schritte am Paket mit echtem `claude` unter `quality/assets/feinschliff/abschluss/03-kaltstart-*.png` und `04-warmstart-*.png`. Offen ist nur macOS, darum `ready-for-human`.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die offene Frage zum Anhängen ab der kurzen ID verfolgt [Anhängen ab der kurzen ID](38-anhaengen-ab-der-kurzen-id.md).
