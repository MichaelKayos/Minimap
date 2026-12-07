# 19: Beenden, Rechtsklick-Menü und App beenden

**Früher:** `session-app/30`

**What to build:** Der Nutzer lässt eine laufende Session aufhören, über das Rechtsklick-Menü einer Kachel oder die Kopfzeile des Vollbilds. Cmd+Q fragt nach, wenn noch etwas läuft. [Spezifikation](../specs/session-app.md) Abschnitt 5.3, 5.4, 9.4 und 9.7.

**Blocked by:** 12 (Session im Vollbild bedienen)

**Status:** resolved

- [x] Rechtsklick-Menü der Kachel zeigt nur, was gerade geht: Öffnen, Umbenennen, Fortsetzen (nur bei *beendet*), Beenden (nicht bei *beendet*)
- [x] Bei Ort *Terminal* steht ausgegraut „Erst übernehmen, dann beenden“
- [x] ■ Beenden in der Kopfzeile des Vollbilds; nicht direkt auf der Kachel
- [x] Beenden per `claude stop <id>`, auch für Sessions im Hintergrund; Rückfrage nur bei Status *läuft*
- [x] Danach bleibt die Kachel mit Status *beendet* im Raster, an der Stelle, die dieser Status vorgibt ([Spezifikation](../specs/session-app.md) Abschnitt 5.2), und öffnet die Leseansicht mit „Fortsetzen“
  > **Überholt durch [Beendete Sessions hinter einem Button verstecken](25-beendete-sessions-hinter-button-verstecken.md):** Beendete Sessions stehen nicht mehr im Raster, sondern hinter dem Button „Beendet (N)“.
- [x] Cmd+Q bei mindestens einer Session mit *läuft*: „N Sessions laufen weiter im Hintergrund.“ mit [Weiterlaufen lassen] [Alle beenden] [Abbrechen]; sonst ohne Rückfrage
  > „Umbenennen“ fehlt im Menü noch: Es kommt mit Ticket 31. Bis dahin geht es nicht, und das Menü zeigt nur, was geht.

## Comments

### Gemessen (2026-11-29, Claude Code 2.1.326, macOS arm64, eigene Wegwerf-Session)

- `claude stop <kurze ID>` endet mit 0. Danach fehlt die Session sofort in `claude agents --json` und steht in `--all` mit `state: stopped`.
- Ein angehängtes `claude attach` beendet sich dabei selbst mit Code 0 („Session … has exited.“).
- Ein zweites `stop` endet wieder mit 0, eine unbekannte ID mit 1.
- Die Session war beim Stoppen untätig. Das Stoppen einer arbeitenden Session ist mit echtem `claude` nicht geprüft.

### Entschieden vom Nutzer

Welche Sessions bei Cmd+Q zählen, was „Alle beenden“ stoppt und was bei einem Fehler passiert: [Spezifikation](../specs/session-app.md) Abschnitt 9.7.

### Beim Bauen festgelegt

- **Nicht wieder wecken:** Vor `claude stop` zeigt die Liste für diese Session keinen Ort, dann endet das eigene `attach` (auch in einem anderen Fenster), erst danach läuft `claude stop`. Jedes Anhängen wartet so lange und fragt danach neu ab.
- **Neue ID nach `/bg`:** Läuft die ID einer Kachel nicht mehr, folgt die App `continued-in` bis zur laufenden.
- **Ohne neuen Turn beendet** (Hinweis aus Ticket 29): Die Leseansicht wechselt zur früheren ID. Eine Session ganz ohne Nachricht hinterlässt keine Kachel; die Ansicht geht ins Raster.
- **Vollbild:** Wer dort beendet (oder die dort gezeigte Session bei „Alle beenden“), sieht ihre Leseansicht. Aus dem Raster heraus bleibt man im Raster.
- **Fortsetzen aus dem Menü** öffnet die Leseansicht und setzt fort, damit eine Fehlermeldung zu sehen ist.
- **Ort unbekannt:** weder „Beenden“ noch „Fortsetzen“.
- **Cmd+Q während eines Beendens** wartet es ab. Scheitert es, bleibt die App offen. Eine noch offene Rückfrage zum einzelnen Beenden zählt nicht dazu.
- **Nach der Rückfrage** sucht die App die laufende ID noch einmal.

### Für spätere Tickets

- Ticket 31: „Umbenennen“ gehört in `showMenu` in `stores/terminals.ts`; `SessionMenuAction` in `shared/session.ts` bekommt den Wert dazu. Native Rückfragen laufen über `main/message-box.ts`.

### Geprüft

Die gebaute App mit nachgebautem `claude` über `ZDOTDIR`, eigenem `HOME` und Claude-Ordner. Native Menüs und Dialoge wurden im Hauptprozess abgefangen und von dort bedient; ihr Aussehen und die echte Tastenfolge Cmd+Q sind nicht von Hand geprüft (Cmd+Q lief als `app.quit()`).
