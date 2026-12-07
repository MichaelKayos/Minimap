# 12: Session im Vollbild bedienen

**Früher:** `session-app/23`

**What to build:** Klick auf eine Kachel mit Ort *Hintergrund* hängt die App an die Session an und zeigt sie im **Vollbild** als echtes Terminal, das man bedienen kann wie `claude` selbst. Der Ort wird dann *App*. [Spezifikation](../specs/session-app.md) Abschnitt 3.1, 5.4, 9.1, 9.4 und 9.6.

**Blocked by:** 11 (Status und Ort live)

**Status:** resolved

- [x] Klick startet `claude attach <id>` in einem node-pty-Prozess (Login-Shell), angezeigt mit xterm.js (WebGL, anklickbare Links, Größenanpassung); kein Zwischendialog
- [x] Das Terminal füllt den Hauptbereich, der Explorer bleibt links
- [x] Kopfzeile mit Statusstreifen: ◀ Raster, Titel, Status, Model, Zahl der Subagents, Wechsel-Kästchen für die anderen Sessions
- [x] ◀ führt zurück ins Raster (Esc geht an die Session); die Session bleibt angehängt; kein Knopf „Schließen“
- [x] Jede Session ist höchstens einmal offen; ein zweiter Klick springt zur offenen Session
- [x] Schließt das Fenster oder die App, beendet die App nur ihre eigenen `attach`-Prozesse, ohne Rückfrage; die Sessions laufen weiter (Ort *Hintergrund*)
- [x] Abschnitt 11 ausprobiert und im Ticket notiert: Verhält sich `claude attach` wie direktes `claude` (Scrollen, Größenänderung)? Kann sich ein zweites Terminal gleichzeitig anhängen?

## Comments

### Ergebnisse zu Abschnitt 11 (2026-11-28, Claude Code 2.1.326, macOS arm64)

Nur mit eigenen Wegwerf-Sessions (`claude --bg --model haiku`) ausprobiert, in eigenen PTYs und in der gepackten App.

**Verhält sich `claude attach` wie direktes `claude`?** Beim Scrollen und bei Größenänderungen ja.

- Dieselbe Folge (Mausrad hoch und runter, Bild-auf, Bild-ab, 100×30 → 60×20 → 130×40) zeigte bei `attach` und bei direktem `claude` nach jedem Schritt dieselben Zeilen.
- Beide nutzen den alternativen Bildschirm und die Maus. Gescrollt wird in Claude Code selbst, nicht im Verlauf des Terminals.
- Die Scroll-Position gehört zur Session: Wer sich neu anhängt, sieht sie so, wie sie zuletzt stand.

Unterschiede zu direktem `claude`:

- `←` bei leerer Eingabe, zweimal Ctrl+C und `/exit` beenden `attach` **nicht**. Es zeigt dann im selben Terminal die Agent-Ansicht von `claude`; die Session läuft weiter. Von dort lässt sich im selben Terminal eine andere Session öffnen. Das merkt die App nicht.
- Ctrl+Z trennt: `attach` endet mit Code 0. Ebenso bei `claude stop <id>` von außen.
- `attach` nimmt nur die kurze ID (Feld `id` in `claude agents --json`) oder einen Namen, **nicht** die volle Session-ID. Eine unbekannte ID endet mit Code 1.
- SIGHUP an die PTY beendet nur `attach`; die Session läuft weiter.

**Kann sich ein zweites Terminal gleichzeitig anhängen?** Ja, auch während die Session in der App offen ist. Beide zeigen dieselbe Session und sehen die Eingaben des anderen, keines wird abgelehnt. Die Session hat nur eine Größe: Es gilt die des Terminals, das sich zuletzt angehängt oder seine Größe geändert hat. Das andere ist dann verzerrt, bis sich seine eigene Größe ändert.

### Beim Bauen festgelegt

- **Esc** geht im Vollbild an die Session, wie bei `claude` selbst. Zurück ins Raster führt in v1 nur der Button „◀ Raster“. Das hat der Nutzer so entschieden; vorher sah die Spezifikation auch Esc als Weg zurück vor. Dateivorschau und Leseansicht (ohne Terminal) sind davon nicht berührt.
- **`attach` endet von selbst:** Bei Code 0 geht es zurück ins Raster. Sonst bleibt die Meldung stehen, bis man das Vollbild verlässt.
- **Anklickbare Links** öffnen mit einfachem Klick im Browser. Claude Code selbst öffnet bei diesem Klick nichts, die Links gehen also nicht doppelt auf.
- **Wechsel-Kästchen** zu Sessions mit Ort *Terminal* oder *nirgends* sind ausgegraut, bis es die Leseansicht gibt (Ticket 27). Dasselbe gilt für den Klick auf ihre Kacheln.
- **Zahl der Subagents:** Anzahl der Dateien `subagents/agent-*.meta.json` der Session. Namen und Status folgen in Ticket 32.
- **node-pty 1.1.0** liefert `spawn-helper` ohne Ausführrecht aus; `scripts/fix-node-pty.mjs` setzt es nach `npm install`. Für die App nutzt electron-builder die mitgelieferten Binärdateien (`npmRebuild: false`) und entpackt `node-pty` aus dem asar-Archiv.
