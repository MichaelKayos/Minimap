# 06: Start-Ansicht aus einem Guss

**What to build:** Vom Klick auf „Neue Session“ bis zum bedienbaren Terminal sieht der Nutzer **einen** Rahmen, der sich füllt. Er sieht von Anfang an wie die fertige Session aus: Kopfzeile, Terminal-Fläche mit Hintergrund, Innenabstand und Schrift des Terminals. Die App sagt in jedem Moment, was sie gerade tut.

Heute wechselt die Ansicht mehrmals: eigene Start-Seite (`NewSessionView.vue`) mit einer Zeile Text, dann das leere Terminal mit „Terminal wird verbunden …“, dann „Attaching…“ von `claude`, dann mehrere Neuzeichnungen. Das dauert zusammen rund 10 s (siehe [Recherche](../research.md), 1.2) und wirkt wie vier verschiedene Zustände.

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
- Ein Zustand je Session im Store beschreibt den Aufbau. `NewSessionView.vue` und `LoadingNotice` in der Ecke des Terminals gehen in einer Komponente auf.
- Farben und Abstände aus `App.vue` und `terminal-look.ts`, nichts Neues erfinden.

**Blocked by:** None (can start immediately). Profitiert von 02 und 05, hängt aber nicht daran.

**Status:** ready-for-agent

- [ ] Vom Klick bis zum fertigen Terminal bleibt ein Rahmen stehen. Größe und Lage von Rahmen und Kopfzeile ändern sich nicht (E2E misst die Rechtecke vor und nach)
- [ ] Der Rahmen steht unter 100 ms nach dem Klick (Aufzeichnung)
- [ ] Jeder Schritt aus der Tabelle erscheint mit dem richtigen Zustand: offen, läuft, fertig, gescheitert
- [ ] Das Terminal wird erst gezeigt, wenn das Bild steht. „Attaching…“ und die ersten Neuzeichnungen sind nicht zu sehen
- [ ] Unit-Tests für „das Bild steht“: Ruhe nach 150 ms, Ende einer synchronisierten Ausgabe, Obergrenze 2 s
- [ ] Ein gescheiterter Start zeigt die Meldung am Schritt, mit „Erneut versuchen“. Der Fall „Workspace not trusted“ zeigt den Befehl wie heute
- [ ] Eine vorhandene Session öffnen zeigt dieselbe Ansicht mit den letzten beiden Schritten
- [ ] Die Kachel der neuen Session steht sofort im Raster, mit Status „startet“
- [ ] Vor dem ersten Bild Getipptes kommt in der Session an
- [ ] `prefers-reduced-motion`: kein Überblenden, kein drehender Kreis
- [ ] E2E auf Windows grün, die vorhandenen Fälle zum Start sind angepasst. Screenshots der Schritte liegen bei (`npm run screenshots`)
- [ ] Die Ansicht gilt auf beiden Systemen (E-1 im [Plan](../spec.md)): ein Code-Pfad, keine Verzweigung nach Plattform. Unter macOS bleiben PTY, Tastatur und Aussehen des Terminals unverändert

## Comments

- E-1 entschieden (Nutzer, 3. Dezember 2026): beide Systeme. Unter macOS hält `outputFilter` die Ausgabe der Login-Shell schon zurück, bis `claude` beginnt. Die neue Regel „das Bild steht“ kommt danach und ändert daran nichts.
- Die Wartezeit selbst (2,4 s für `claude --bg`, bis zu 7,6 s Aufbau beim ersten Anhängen) liegt in Claude Code. Dieses Ticket macht sie nicht kürzer.
- Zu prüfen beim Umsetzen: ob `claude attach` schon starten kann, sobald die kurze ID aus `claude --bg` da ist, parallel zum Finden der vollen ID. `attachNow` braucht nur die kurze ID. `mayAttach` und `reserved` in `new-session.ts` müssen dabei weiter verhindern, dass ein anderes Fenster die Session zuerst öffnet.
