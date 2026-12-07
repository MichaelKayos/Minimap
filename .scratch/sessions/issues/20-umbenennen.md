# 20: Umbenennen

**Früher:** `session-app/31`

**What to build:** Über ✎ auf der Kachel oder in der Kopfzeile gibt der Nutzer einer Session einen neuen Titel. Was ✎ tut, hängt vom Ort ab. [Spezifikation](../specs/session-app.md) Abschnitt 9.5.

**Blocked by:** 12 (Session im Vollbild bedienen)

**Status:** resolved

- [x] ✎ auf der Kachel, in der Kopfzeile und im Rechtsklick-Menü, überall gleiches Verhalten
- [x] Ort *App*: tippt `/rename <name>` in die eigene PTY, nur bei Status *frei*; sonst gesperrt mit „Geht, sobald die Session frei ist.“
- [x] Ort *nirgends*: Agent SDK `renameSession(id, titel, { dir })`
- [x] Ort *Terminal*: gesperrt mit „Im Terminal `/rename` tippen.“
- [x] Ort *Hintergrund*: gesperrt bis zum Anhängen
- [x] Der neue Titel erscheint in der Kachel (`customTitle` aus `listSessions`)
- [x] Abschnitt 11 ausprobiert nach [research/14-umbenennen.md](../research/session-app/14-umbenennen.md) und im Ticket notiert

## Comments

### Versuche zu Abschnitt 11 (2026-11-29, Claude Code 2.1.326, macOS arm64, nur eigene Wegwerf-Sessions mit Haiku)

**Überschreibt eine laufende Session einen von außen gesetzten Titel?** Ja, aber nicht sofort.

- `/rename A`, dann `renameSession(id, "B")`: Während vier Turns blieb B der `customTitle`; die Session hängte sogar selbst B erneut an. Prompt-Leiste und `name` in `claude agents --json` zeigten weiter A.
- Nach `claude stop` und Wecken mit `claude attach` schrieb die Session wieder A. Der Titel in `listSessions` sprang zurück.

**Läuft `/rename` sofort oder erst nach dem Turn?** Sofort, auch während ein Turn läuft („Session renamed to: …“, `customTitle` und `name` ändern sich gleich). Die App tippt trotzdem nur bei *frei* (Spezifikation 9.5).

**Ort *nirgends*: hält `renameSession()` über das Fortsetzen?** Nicht immer:

| Session | Titel in der Kachel nach dem Wecken |
|---|---|
| nie im Hintergrund gelaufen, mit `claude --bg --resume` fortgesetzt | bleibt der neue |
| im Hintergrund gestoppt, Name automatisch vergeben | bleibt der neue (Prompt-Leiste zeigt den alten) |
| im Hintergrund gestoppt, Name selbst gesetzt (`--name` oder `/rename`) | **springt auf den alten zurück**, mit `attach` wie mit `--bg --resume` |

> ⚠️ **Offen, Entscheidung des Nutzers:** Den letzten Fall behebt `renameSession()` nicht. Der Hintergrund-Dienst hat den Namen in `~/.claude/jobs/<kurze ID>/state.json` (`nameSource: user`, undokumentiert) und setzt ihn beim Wecken wieder. Gebaut ist, was die Spezifikation sagt; die App ändert dort nichts. Dazu gehört auch eine Session, die in der App umbenannt, beendet und noch einmal umbenannt wurde.

**Was `/rename` sonst treffen würde.** Status und Ort genügen als Prüfung nicht. `claude agents --json` meldet die angehängte Session auch dann als `idle`, wenn

- in der Eingabe schon Text steht (er würde mit abgeschickt),
- die Eingabe im Shell-Modus `!` ist (der Text liefe als Befehl in der Shell),
- `attach` die Agent-Ansicht zeigt (dort legt die Eingabe eine **neue Session** an),
- von dort eine andere Session geöffnet wurde (sie würde umbenannt).

`/model` und ähnliche Auswahlen meldet es dagegen als `waiting` („dialog open“).

Weitere Beobachtungen: Ein langer Text mit Enter im selben Schreibvorgang gilt als eingefügt; das Enter macht dann nur eine neue Zeile. Ein `\` am Ende tut dasselbe. `@…` im Namen öffnet Vorschläge, Enter schickt trotzdem den Befehl ab. claude kürzt auf 200 Zeichen und macht aus unsichtbaren Zeichen (auch dem Verbinder in Emojis) Leerzeichen. In der Agent-Ansicht trennt Ctrl+Z nicht, sondern hält `attach` an.

### Beim Bauen festgelegt

- **Eingabe:** ✎ öffnet einen Dialog mit dem bisherigen Titel, markiert. Gesperrt nennt ✎ den Grund als Hinweis; im Rechtsklick-Menü steht er ausgegraut als „Umbenennen: …“. ✎ steht auf der Kachel und in der Kopfzeile des Vollbilds, nicht in der Leseansicht.
- **Name:** Der Hauptprozess macht aus Steuerzeichen (auch Zeilenumbruch und Escape), Zeilentrennern und unsichtbaren Zeichen Leerzeichen, fasst Leerraum zusammen, kürzt auf 200 Zeichen und entfernt `\` am Ende (`src/shared/session-name.ts`).
- **Prüfung im Hauptprozess** (`src/main/rename/`), in dieser Reihenfolge:
  1. neue Abfrage `claude agents --json`: Ort *App* und Status *frei*;
  2. Bildschirm des Terminals: leere Eingabe zwischen zwei Linien, in der oberen steht der Name dieser Session aus derselben Abfrage;
  3. `/rename <name>` tippen, noch ohne Enter;
  4. Enter erst, wenn genau dieser Befehl in der Eingabe steht;
  5. Erfolg erst, wenn die Eingabe wieder leer ist.
  Passt etwas nicht, erklärt der Dialog das. Nach Schritt 3 bleibt der getippte Text dann stehen. Den Bildschirm liest das Fenster aus xterm.js; entschieden wird im Hauptprozess. Das Aussehen ist undokumentiert: Ändert claude es, lehnt die App ab, statt falsch zu tippen.
- **Ort *nirgends*:** neue Abfrage, auch für jede ID, unter der `/bg` die Session weitergeführt hat. Nennt sie die Session (auch aus Desktop-App oder VS Code), schreibt die App nicht. Ebenso, während sie fortgesetzt oder beendet wird. Eine frühere ID aus einem Fenster mit alter Liste führt zur heutigen.
- **Desktop-App und VS Code:** Statt „Im Terminal /rename tippen.“ steht dort „Läuft in …, dort umbenennen.“, wie beim Beenden (Hinweis aus Ticket 29).

### Offene Fälle

- Zwei Sessions **mit demselben Namen** (oder beide ohne Namen): Wer in der Agent-Ansicht von der einen zur anderen wechselt, bei dem würde die andere umbenannt. Die Prüfung kann sie nicht unterscheiden.
- **Vim-Modus:** nicht ausprobiert. Ergeben die Tasten einen anderen Text, drückt die App kein Enter; was sie im Normal-Modus in der Eingabe anrichten, ist ungeprüft.
- **Zweites Terminal:** Tippt dort jemand genau zwischen Blick und Enter, verhindert nur der Blick vor dem Enter Falsches. Zwischen diesem Blick und dem Enter liegen Millisekunden.
- Ein langer Name, den die Linie mit „…“ abschneidet, wird nur an seinem Anfang erkannt; bei einem Namen mit Emoji ohne die Emojis, mit je höchstens einem Zeichen Rest dahinter. Besteht ein Name nur aus Emojis, sind sich alle solchen gleich. Bleiben mitten im Namen Reste stehen, lehnt die App ab.
- **Nach Emojis im Namen** (in der gebauten App gesehen): xterm.js misst sie schmaler als claude. Zeichnet claude danach nur die geänderten Zeichen neu, steht der Name in der Linie verschoben, auch im sichtbaren Terminal. Der Befehl kommt an, aber das **nächste** Umbenennen lehnt die App ab, bis claude neu zeichnet (Fenstergröße ändern, oder neu anhängen). Die Meldung sagt das. Beheben würde es das Zusatzpaket `@xterm/addon-unicode11` (neue Abhängigkeit, nicht eingebaut).
- Ist das Terminal so schmal, dass die Linie den Namen nicht zeigt, lehnt die App ab.
- **Ungeprüft:** `renameSession()` bei einer Session, die in der Desktop-App noch in der Seitenleiste steht (ob diese den Titel übernimmt); die echte VS-Code-Erweiterung; das Aussehen des nativen Rechtsklick-Menüs.

### Geprüft

Unit-Tests für Filter, Bildschirm und Ablauf (mit Bildschirmen aus den Versuchen). Ende zu Ende mit nachgebautem `attach`. Die gebaute App mit echtem `claude`, eigenem Profil und nur dem Testordner: Umbenennen über ✎ auf Kachel und Kopfzeile (lang, Emoji, `@`, leere Session, nie im Hintergrund gestartete), Zeilenumbrüche und Escape-Folgen direkt an den Hauptprozess, Ablehnung bei Entwurf, Shell-Modus, Agent-Ansicht, direkt nach dem Abschicken einer Nachricht und bei Ort *Terminal*, Umbenennen bei Ort *nirgends*.
