# Recherche: Dauerhaft an Hintergrund-Sessions anhängen (`claude attach`)

Ticket: [Was zeigt eine Kachel?](../../issues/09-kachel-inhalt.md)
Stand: 2026-11-28
Version geprüft: Claude Code CLI 2.1.326 (lokal), Doku code.claude.com, GitHub-Issues anthropics/claude-code

Legende: **dokumentiert** = offizielle Doku oder `--help` · **Issue** = von Nutzern berichtet (GitHub) · **abgeleitet** = Schluss aus Quellen · **unbekannt**

## Kurzfazit

- Mehrere Terminals können **gleichzeitig** an derselben Session hängen. Alle spiegeln dieselbe Ansicht, keiner wird rausgeworfen. Aber: die Session hat **eine** Größe, und die setzt das Terminal, das **zuletzt** angehängt oder seine Größe geändert hat (Issue). Für Kacheln mit kleiner Größe ist das ein echtes Problem.
- Angehängt = Session wird **nicht** nach ca. 1 Stunde gestoppt (dokumentiert). Alternative ohne Anhängen: Session **pinnen** (`Ctrl+T`).
- Wird der attach-Prozess hart beendet, läuft die Session weiter (abgeleitet, sehr wahrscheinlich).
- Größenänderung (SIGWINCH) funktioniert, aber nur bei **echter** Größenänderung. Ein bloßes `kill -WINCH` reicht nicht (Issue). Zu sehr schmalen Terminals (30–40 Spalten) gibt es keine Angaben.
- Es gibt **keinen** Nur-Lesen-Modus für `attach`. Zum Mitlesen ohne Übernahme gibt es das Peek-Panel (`Space`) und `claude logs`.
- Ressourcen: keine offiziellen Zahlen für den attach-Client. Es gibt kein festes Limit für die Zahl der Sessions, aber der Supervisor räumt bei Speicherknappheit auf.

## 1. Zwei Clients gleichzeitig an einer Session?

- **Antwort:** Ja. Beide Clients zeigen dieselbe Session, keiner wird rausgeworfen, kein Attach wird abgelehnt. Die Größe des PTY setzt der zuletzt angehängte oder zuletzt in der Größe geänderte Client. Die anderen Clients erfahren davon nichts und zeichnen dann falsch (Zeilen umbrechen oder überlappen), bis ihre eigene Größe sich einmal ändert.
- **Quelle:** Issue #111199 (2.1.328, macOS): „the session's pty takes the size of the last viewer to attach or resize“. Issue #109507 (2.1.323, Linux): „laid out for whichever attached terminal resized last“. Beide Issues sind offen.
- **Status:** Issue (nicht dokumentiert). Die Doku sagt zu mehreren gleichzeitigen Clients nichts. Dokumentiert ist nur eine Ablehnung: Hat ein **anderer Prozess** die Unterhaltung offen (z. B. `claude --resume` im Vordergrund oder `claude -p`), erscheint „Can't open — this session is running in another terminal“. Das betrifft nicht den Fall von zwei `attach`-Clients.
- **Folge für die App:** Kacheln und Vollansicht sollten nicht gleichzeitig mit verschiedenen Größen angehängt sein. Sonst ändert die Kachel die Größe der großen Ansicht.

## 2. Schützt Anhängen vor dem automatischen Stopp?

- **Antwort:** Ja. Ein Prozess läuft weiter, wenn die Session arbeitet, auf einen Dialog wartet oder angehängt ist. Gestoppt wird eine Session, die fertig ist oder auf deine nächste Nachricht wartet **und** ca. 1 Stunde lang nicht angehängt war. Die Unterhaltung bleibt erhalten, und beim nächsten Anhängen startet der Prozess neu. Pinnen (`Ctrl+T`) verhindert den Stopp ebenfalls.
- **„Unattended“ heißt:** Kein Terminal ist angehängt. `/status` zeigt dann `background job · unattended`, sonst `background job · attached` (seit v2.1.221).
- **Ausnahme:** Bei Speicherknappheit stoppt der Supervisor leerlaufende Sessions trotzdem, notfalls auch gepinnte. Ob er auch angehängte stoppt, ist nicht dokumentiert (unbekannt). Issue #110661 zeigt einen Fall mit offenem Tab: „bg retire … [low memory, pinned]“.
- **Quelle:** https://code.claude.com/docs/en/agent-view: „Working, paused on a permission prompt or other dialog, or attached: the process keeps running.“
- **Status:** dokumentiert.

## 3. attach-Prozess wird hart beendet (Fenster zu, SIGHUP)

- **Antwort:** Die Session läuft weiter. Der attach-Client ist nur ein Betrachter. Die Session selbst läuft in einem eigenen PTY-Host-Prozess (`claude bg-pty-host`) unter dem Supervisor. Danach gilt die Session als „unattended“, und die 1-Stunden-Regel greift wieder.
- **Achtung:** SIGHUP an den **PTY-Host** (nicht an den Client) beendet die Session (Issue #99465). Die App darf also nur den attach-Prozess beenden, nie den Host.
- **Quelle:** Doku: „Background sessions don't need any terminal open to keep working.“ Und: „Detaching never stops a background session“. `claude attach --help`: „The session keeps running either way.“ (Das bezieht sich auf `←` und `Ctrl+Z`.) Issue #99465 beschreibt die Host-Architektur.
- **Status:** abgeleitet. Für einen getöteten Client gibt es keine ausdrückliche Aussage, er ist aber durch die Architektur gedeckt.

## 4. Feste Größe, später ändern (SIGWINCH), schmale Terminals

- **Antwort:** Größenänderungen funktionieren grundsätzlich. Seit v2.1.210 wird auch eine Größenänderung während eines langsamen Attach übernommen. Bekannte Probleme:
  - Bei mehreren Clients gewinnt der letzte (siehe Frage 1).
  - `kill -WINCH` ohne echte Größenänderung bewirkt nichts. Hilfreich ist nur eine echte Änderung, z. B. eine Spalte mehr und wieder zurück (#111199).
  - Windows: Nach einem Neustart der Session durch den Daemon bleibt eine alte Breite aus `roster.json` stehen, bis die Größe von Hand geändert wird (#110661, gemeldet mit 2.1.326).
  - Angehängte Sessions zeigen immer den Vollbild-Modus (dokumentiert).
- **Schmale Terminals (30–40 Spalten):** Weder Doku noch Issues sagen dazu etwas. Ob die Oberfläche bei dieser Breite benutzbar ist, ist unbekannt. Das muss getestet werden.
- **Quelle:** Doku-Versionshistorie v2.1.210: „applies a terminal resize made during a slow attach“. Issues #111199, #109507, #110661.
- **Status:** dokumentiert (Grundfunktion), Issue (Fehler), unbekannt (schmale Breite).

## 5. Nur-Lesen-Modus oder Beobachten ohne Übernahme?

- **Antwort:** Es gibt keinen Nur-Lesen-Modus für `attach`. `claude attach --help` kennt keine Optionen dafür. Möglichkeiten zum Mitlesen:
  - **Peek-Panel** in `claude agents` (`Space`): zeigt die letzte Ausgabe oder die offene Frage, aber nicht den Live-Bildschirm. Man kann von dort auch antworten.
  - **`claude logs <id|name>`**: gibt die letzte Ausgabe aus („Print the session's recent output“).
  - Beim Anhängen an eine gestoppte Session wird kurz das Ende des Transkripts angezeigt.
- Offene Wünsche dazu: #109379 (geteilte Ansicht: Liste plus Live-Session) und #101252 (Live-Link nur zum Lesen).
- **Abgeleitet:** Ein zweiter `attach` spiegelt den Live-Bildschirm zwar (Frage 1), ist aber nicht nur-lesend: Tastendrücke gehen an die Session, und die Größe kann sich ändern.
- **Quelle:** https://code.claude.com/docs/en/agent-view, Abschnitt „Peek and reply“. `claude attach --help`.
- **Status:** dokumentiert (kein solcher Modus, Peek, logs).

## 6. Ressourcen

- **attach-Client:** Keine offiziellen Zahlen (unbekannt). Lokal lief beim Prüfen kein CLI-attach-Prozess. Zum Vergleich: Die vom Desktop gestarteten `claude`-Session-Prozesse belegen hier je ca. 420–530 MB RSS bei fast 0 % CPU im Leerlauf. Das sind die Sessions selbst, nicht attach-Clients. Der Client ist dasselbe Programm, also ist eher mit einigen hundert MB als mit wenigen MB zu rechnen (abgeleitet). Das muss gemessen werden.
- **Anzahl Sessions:** Die Doku nennt kein festes Limit. Begrenzt wird durch:
  - das Nutzungskontingent: „ten agents in parallel uses quota roughly ten times as fast“
  - das Aufräumen bei Speicherknappheit (Meldung „possibly low memory“, Issues #103421, #96246)
  - ein Issue zu einem Daemon-Dateideskriptor-Sturm unter macOS (#79920)
- **Quelle:** Doku, Abschnitte „Limitations“ und „Supervisor“. Lokale Prozessliste (`ps`).
- **Status:** dokumentiert (kein Limit, Kontingent, Speicher-Aufräumen), unbekannt (Kosten des Clients).
