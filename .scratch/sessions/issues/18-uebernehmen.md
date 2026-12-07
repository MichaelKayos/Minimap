# 18: Übernehmen

**Früher:** `session-app/29`

**What to build:** Eine Session, die in einem fremden Terminal läuft, holt der Nutzer in die App: Er tippt dort `/bg`, die App hängt sich danach selbst an. [Spezifikation](../specs/session-app.md) Abschnitt 9.2 und 9.6.

**Blocked by:** 12 (Session im Vollbild bedienen), 16 (Leseansicht)

**Status:** resolved

- [x] Knopf „Übernehmen“ in der Leseansicht bei Ort *Terminal*
- [x] Der Knopf öffnet einen Hinweis: im anderen Terminal `/bg` tippen oder `←` bei leerer Eingabe; mit Kopier-Knopf und „Abbrechen“
- [x] Sobald der Ort *Hintergrund* meldet, hängt sich die App automatisch mit `claude attach <id>` an (auch ohne offenen Hinweis, wie in Ticket 24)
- [x] Sessions aus der Claude-Desktop-App oder aus VS Code: kein „Übernehmen“, dafür ein kurzer Hinweis, warum
- [x] Abschnitt 11 geklärt und im Ticket notiert: Erscheinen Desktop- und VS-Code-Sessions in `claude agents --json` als `interactive`, und woran erkennt die App sie?

## Comments

### Antwort zu Abschnitt 11: Desktop und VS Code (2026-11-29, Claude Code 2.1.326, Desktop-CLI 2.1.331)

- **Gelistet:** Ja, `claude agents --json` nennt sie als `kind: interactive`.
  - Desktop-App: an drei echten laufenden Sessions beobachtet (nur gelesen).
  - Ohne Terminal über stream-json mit `CLAUDE_CODE_ENTRYPOINT=claude-vscode` (oder `claude-desktop`): mit eigenen Wegwerf-Prozessen nachgestellt, ebenfalls gelistet; nach dem Ende verschwinden sie aus der Liste.
  - **Ungeprüft:** die echte VS-Code-Erweiterung (auf diesem Mac nicht installiert). Also auch, welchen `entrypoint` sie wirklich setzt und ob ihr Prozess so lange läuft wie die Unterhaltung offen ist.
  - Der Code der CLI filtert die Liste nicht nach `entrypoint`.
- **Erkennen:** Je laufendem Prozess gibt es `~/.claude/sessions/<PID>.json` mit `entrypoint`. Die PID steht in `claude agents --json`. Die App liest daraus nur `sessionId` und `entrypoint`. `claude-desktop`, `claude-desktop-3p` und `claude-vscode` gelten als „kein Terminal“. Das Format ist undokumentiert.
  - Nicht der Desktop-Datensatz oder das Transkript: Beide sagen nicht, wo die Session **gerade** läuft. Eine in der Desktop-App begonnene Session, die jetzt im Terminal läuft, lässt sich übernehmen.
  - Lässt sich die Datei nicht lesen, bleibt „Übernehmen“ stehen (der Knopf zeigt nur einen Hinweis). Die nächste Abfrage liest sie erneut. Andere Ursprünge, etwa `sdk-cli` (`claude -p`), nennt die Spezifikation nicht; sie bekommen den Knopf ebenfalls.
  - Ein Terminal innerhalb von VS Code meldet `cli` und lässt sich übernehmen.
- **Gefahr aus Ticket 28:** Solange der Prozess läuft, ist die Session gelistet; die App hält sie dann nicht für beendet. Am Fortsetzen ändert sich dafür nichts. Läuft kein Prozess mehr, gilt sie als beendet, auch wenn sie in der Desktop-App noch in der Seitenleiste steht (hier: 3 laufende Prozesse bei deutlich mehr Datensätzen). Öffnet die Desktop-App oder VS Code sie **nach** dem Fortsetzen wieder, kann die App das nicht verhindern. Wie sich die beiden dann verhalten, ist ungeprüft.

### `/bg` gibt der Session eine neue ID

Nur mit eigenen Wegwerf-Sessions beobachtet, bei `/bg` wie bei `←`:

- Die Session läuft im Hintergrund unter einer **neuen ID** weiter. Die alte ist nicht mehr gelistet.
- Das alte Transkript bekommt eine Zeile `{"type":"continued-in","continuedInSessionId":…}`.
- Das neue Transkript enthält zuerst nur den Titel. Den ganzen Verlauf schreibt erst der nächste Turn hinein.
- Hat die neue ID Nachrichten, lässt `listSessions` die alte weg (wie `/resume` in der CLI). Ohne die Angabe `dir` nennt es für ein Transkript ohne Nachrichten keinen Arbeitsordner.

Ohne Behandlung stünde die alte Session als *beendet* mit „Fortsetzen“ im Raster, neben einer neuen Kachel. Darum gilt:

- Der JSONL-Leser liest `continued-in`. Die Zeile gilt, bis danach wieder jemand spricht.
- Eine so abgelöste ID zählt nirgends mehr, solange sie nicht selbst läuft (Raster, Archiv, Zählzeile, Startseite). Frühere IDs sucht die App auch unter den Nachbar-Transkripten im Projektordner.
- Die neue ID erbt den Platz im Raster und, solange sie keine Nachricht hat, Model und letzte Nachrichten.
- Eine offene Leseansicht folgt der neuen ID.
- **Fortsetzen** lehnt ab, wenn die Session unter einer neuen ID läuft (für den Moment, in dem ein Fenster noch die alte Liste zeigt).

### Beim Bauen festgelegt

- Läuft eine Session aus der Leseansicht auf einmal im Hintergrund, wechselt die Ansicht ins Vollbild, mit oder ohne offenen Hinweis. Das gilt auch, wenn sie woanders fortgesetzt wurde. Aus dem Raster heraus wird nur die Kachel live.
- Die Kachel einer Desktop- oder VS-Code-Session zeigt statt des `/bg`-Hinweises „Läuft in … Hier nur zum Lesen.“ Der Ort bleibt *Terminal*.

### Grenzen

- **Ohne Turn beendet:** Endet die neue Session, bevor sie im Hintergrund eine Nachricht bekam (etwa durch `claude stop` oder den Hintergrund-Dienst nach etwa einer Stunde), hat ihr Transkript keinen Arbeitsordner. Dann steht wieder die alte ID als *beendet* da, mit dem Verlauf und „Fortsetzen“. Es geht nichts verloren. `claude attach` auf die neue ID brächte den Verlauf ebenfalls zurück.
- Die Archiv-Marke der alten ID geht nicht auf die neue über.
- Ob die Zahl der Subagents von der alten ID mitzählen soll, ist offen (Ticket 32); sie zählt nicht mit.
- Den Kopier-Knopf prüfte nur eine nachgestellte Zwischenablage, um die echte nicht zu überschreiben.

