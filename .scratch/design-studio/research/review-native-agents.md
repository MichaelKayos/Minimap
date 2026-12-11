# Review: Design Studio auf nativen Agenten-Sessions (PR 20)

Stand 2026-12-11 · Grundlage: `.scratch/design-studio/` (Spec, Konzept v0.4, Tickets, Clickdummy Runde 1), PR-20-Kopien unter `pr20/`, `GLOSSARY.md`, `PRODUCT.md`, `DESIGN.md`.

**Kurzbefund.** Der Wechsel ist möglich, aber nur als zweiter Zustellweg neben dem Terminal. Er ersetzt das Terminal nicht. Drei Gründe:

- Claude nativ ist rechtlich offen (PR 20, Paket D).
- Die bevorzugte Session-Art ist ab Werk `terminal` (`pr20/spec.md`, „Bevorzugte Session-Art“).
- Die Zielgruppe arbeitet mit Claude Code (`PRODUCT.md`).

Die Auftragsdatei `handoffs/<id>.md` bleibt die Wahrheit, die Zustellung wird ein Transport mit zwei Umsetzungen. Drei Lücken in PR 20 betreffen das Studio direkt:

- Es gibt keine Warteschlange: Ein zweiter Start während eines Laufs „liefert einen belegten Zustand und sendet nichts“.
- Im ersten Umfang gibt es keine Bildanhänge (`ui-discovery.md`, „Start und Arbeitskontext“).
- MCP- und Browserkontext stehen erst unter „Spätere Parität“ (`code-work.md`).

## 1. Was sich ändert

### Entscheidungen

Unverändert bleiben Q1, Q3, Q4, Q11, Q16, Q17 und Q21.

| Q | Urteil | Neue Fassung (kurz) |
|---|---|---|
| Q2 | ändern (klein) | Die rechte Seitenleiste zeigt die Session des Prototyps je nach Art als Chat (Agenten-Session) oder als Terminal (Terminal-Session). |
| **Q5** | ändern | Jeder Prototyp hat genau eine Session beliebiger Art. Neue Sessions aus dem Studio folgen der Einstellung „Bevorzugte Session-Art“. Es gibt keine Abhängigkeit von der Agent Inbox, wohl aber von den nativen Sessions aus PR 20 (B, E, F). |
| Q6 | behalten, ergänzen | Aufnahmen bleiben in den App-Daten. Damit liegen sie außerhalb des geprüften Arbeitsordners einer Agenten-Session und lassen sich in Stufe 1 nicht anhängen (siehe N3). |
| Q7 | ändern | Die Datei `prototypes/<id>.json` enthält keine Session-ID mehr. Die Zuordnung Prototyp → Session liegt lokal in den App-Daten je Umgebung. Native IDs sind an Anbieter und Konto gebunden (`pr20/spec.md`, „Vertrag und Fähigkeiten“) und für das Team wertlos. |
| **Q8** | ändern | Die Vorbelegung über eine verknüpfte Session gilt vorerst nur für Terminal-Sessions, weil das Verknüpfen nativer Sessions am Board erst ein Folgeschritt in PR 20 ist. Die Vorlage „Clickdummy“ gibt es nur für Terminal-Starts, bis PR 20 gemeinsame Vorlagenstarts liefert. Der Dialog „Neue Session“ zeigt die Art mit der Vorauswahl aus der Einstellung. |
| **Q9** | ändern | Ein nativer Chat ist nur ein Abonnement des Renderers. Er darf darum gleichzeitig in der Seitenleiste und in einem Feld stehen, mit einem gemeinsamen Entwurf je Session. „Im Feld öffnen“ statt Verschieben gilt nur für Terminal-Sessions. |
| **Q10** | ändern (aufteilen) | Die Zustellung ist ein Transport je Session-Art. *Terminal*: wie bisher. *Agenten-Session*: Minimap sendet eine Nachricht „Bearbeite den Auftrag …“ mit Datei-Chip `.minimap/studio/handoffs/<id>.md`. Ist die Session *frei*, geht der Auftrag sofort raus; „Zugestellt“ heißt dann, dass der Anbieter den Lauf angenommen hat. Ist sie *läuft* oder *braucht dich*, steht „Wartet“ in einer Studio-eigenen Warteschlange (N4), und „Zurückhalten“ bleibt. Ist sie *beendet*, gibt es „Fortsetzen und senden“ nur bei einer fortsetzbaren Anbieter-Referenz mit passendem Konto, sonst „Neue Session …“. |
| Q12 | ändern | Begriffe gegen PR 20 abgrenzen (N11): „Freigabe“ und „Auftrag“ sind doppelt belegt. |
| Q13 | ändern | Die rechte Seitenleiste zeigt den nativen Chat aus `agent-clickdummy.html`. Ein Prototyp bekommt eine Terminal-Session als Rückfall. |
| Q14 | behalten, ergänzen | Die Auftragsdatei enthält weder Session-, Lauf- noch Konto-IDs. Empfänger und Zustelljournal liegen lokal. |
| **Q15** | ändern | Die Datei bleibt die Wahrheit, mit `## Ergebnis` und der „Agentennotiz“. Auslöser ist bei Agenten-Sessions das Ereignis „Lauf beendet“ plus Dateibeobachtung, bei Terminal-Sessions nur die Beobachtung. Ein erfolgreicher Lauf ohne Ergebnis führt trotzdem zu „Zur Prüfung“ mit „Keine Agentennotiz“. Ein Lauf, der *unterbrochen* oder *unbekannt* endet, lässt die Rückmeldungen auf „Zugewiesen“ und zeigt den Ausgang als Wort. Strukturierte Ergebnisse je Rückmeldung kommen erst mit dem Studio-Werkzeug (N7). |
| Q18 | ändern | Agenten-Sessions enden mit der App (Vorschlag in PR 20), offene Erlaubnisse werden beim Neustart ungültig. Ein Auftrag, der beim Beenden „Wartet“, kommt als „Zurückgehalten“ zurück und wird nie von selbst gesendet. |
| **Q19** | ändern | Stufe 3 braucht je Anbieter einen nachgewiesenen Weg, beim Start oder Fortsetzen einen lokalen MCP-Server von Minimap anzuhängen, ohne die Konfiguration des Anbieters oder des Projekts zu ändern. Terminal: `--mcp-config`; Codex und ACP sind im Spike zu prüfen (unbelegt). Ohne Nachweis entfällt Stufe 3 für diesen Anbieter. |
| Q20 | ergänzen | „In Bearbeitung“ zeigt das Studio, sobald ein Lauf zum Auftrag *läuft*. Das ist das belastbare Signal, das Konzept §6 verlangt. Bei Terminal-Sessions bleibt es aus. |
| Q22 | ändern | Neu sind folgende Szenarien. C06/C07 laufen im nativen Chat. Dazu kommen:<br>– C12: Terminal-Rückfall<br>– C13: Erlaubnis für einen Schreibzugriff in der Seitenleiste<br>– C14: Anbieter nicht bereit<br>– C15: Lauf *unterbrochen*, Ausgang unbekannt |

### Tickets

Unverändert bleiben 03, 04, 05, 10, 11, 12, 13, 15, 19 und 21.

| Ticket | Urteil | Neue Fassung (kurz) |
|---|---|---|
| 01 | behalten | Es kommt ein neues Grilling-Ticket 23 (Runde 2, N1–N14) hinzu. |
| 02 | ändern | Runde 2: Seitenleiste mit nativem Chat (Komponenten aus `agent-clickdummy.html`), Szenarien C12–C15, Breite der Seitenleiste bei 1280, 1030 und 700 px. |
| 06 | ändern | SP-04 je Anbieter (Terminal, Codex, ACP): MCP-Server je Start anhängen. Zusätzlich prüfen, ob der Anbieter Aufrufe von Studio-Werkzeugen zusätzlich als Erlaubnis abfragt, also doppelt neben der Freigabe. |
| 07 | ändern | Neues Kriterium: Arbeitet die Session in einem Worktree, muss die Auftragsdatei im Arbeitsordner der Session liegen (Ordnergrenze der Agenten-Session). Festlegen, welche `.minimap/studio/` das Studio beobachtet. |
| 08 | ändern | Zuordnung zur Session lokal speichern (Q7). „Neue Session“ mit Art; „Clickdummy“-Vorlage nur für Terminal. Blockiert durch PR 20, Paket E. |
| 09 | behalten | Blockiert weiter durch die rechte Seitenleiste aus PR 20. |
| 14 | ergänzen | Aufnahmen werden in Stufe 1 nicht an Agenten-Sessions angehängt. |
| **16** | ändern | Die Seitenleiste zeigt den Chat oder das Terminal je Art. Für Agenten-Sessions gibt es keine Feld-Sperre. Kriterium: Chat, Erlaubnis-Karte und Eingabe sind bei der Mindestbreite der Seitenleiste bedienbar. Blockiert durch PR 20, Paket E. |
| **17** | aufteilen | 17a: Auftrag erstellen (Datei, Vorschau, genau ein Auftrag bei Doppelklick), unabhängig vom Transport. 17b: Zustellung ins Terminal (heutige Kriterien). 17c: Zustellung an eine Agenten-Session (Nachricht mit Chip, Warteschlange „Wartet“, belegter Zustand bleibt „Wartet“, „Zugestellt“ bei angenommenem Lauf, „Fortsetzen und senden“ nur mit Fähigkeit). 17c ist blockiert durch die PR-20-Pakete B, E und F. |
| **18** | ändern | Auslöser „Lauf beendet“ plus Datei. Die Ausgänge *unterbrochen* und *unbekannt* bleiben sichtbar und lösen nie einen neuen Versand aus. Neu ist die Zeile „Beobachtete Änderungen“ aus den Datei-Ereignissen (Paket F), getrennt von der Agentennotiz. |
| **20** | ändern | Blockiert durch 06 je Anbieter und 17c. Die Freigabe im Studio bleibt der einzige Autorisierungspunkt. Entfällt je Anbieter ohne Nachweis. |
| 22 | ändern | Q-05 für beide Transporte; Matrix Anbieter × OS × Fähigkeit. |
| neu 23 | anlegen | Grilling Runde 2 (Abschnitt 5). |
| neu 24 | anlegen | Spike „Auftrag an native Session“ mit Codex: Nachricht mit Datei-Chip, Lauf-Ereignisse, Schreiben von `## Ergebnis` unter „Mit Freigabe“, Chat in Seitenleistenbreite. |
| neu 25 | später | Studio-Werkzeug `report_result` für strukturierte Ergebnisse je Rückmeldung, hinter 06. |

## 2. Neue Möglichkeiten durch strukturierten Chat

- **Auftrag als strukturierte Nachricht.** Statt getipptem Text gehen kurzer Text und ein Datei-Chip auf die Auftragsdatei raus. Es gibt kein Tippen in eine laufende TUI mehr und kein Wettrennen mit der Eingabe des Nutzers, was das größte Risiko von Q10 war. Aufnahmen als Bild-Chips kommen erst mit der Bildstufe von PR 20. Vorher müssten sie im Arbeitsordner liegen, was Q6 und Ticket 14 ausschließen.
- **Verlässliche Zustellung.** „Lauf gestartet“ mit Lauf-ID und Sequenz macht aus `delivered` einen Beleg statt einer Annahme (Konzept §6: `uncertain` nur noch bei Verbindungsverlust). Q-05 wird messbar.
- **Echtes „In Bearbeitung“.** Die Statusprojektion aus PR 20 (*läuft*, *braucht dich*, *frei*, *beendet*) speist Seitenleiste, Reiter „Studio“, Warteschlange und Auftragsstatus aus einer Quelle.
- **Ergebnis.** Das Ereignis „Lauf beendet“ ersetzt das Raten, wann `## Ergebnis` fertig ist. Echte Ergebnis-Ereignisse je Rückmeldung liefert der Port nicht: Er kennt Textteile, Werkzeuge, Fragen und Lauf-Ausgänge, aber keine fachliche Nutzlast. Minimap führt außerdem keine Werkzeuge aus dem Stream selbst aus (`pr20/spec.md`, Rollen). Der saubere Weg ist ein Minimap-eigenes MCP-Werkzeug `report_result(noteId, änderung, dateien, prüfung, offen)`:
  - Es schreibt den Abschnitt selbst, mit Schema.
  - Die Erlaubnis für den Schreibzugriff auf die Auftragsdatei entfällt.
  - Die Datei bleibt die Wahrheit.

  Das ist derselbe Spike wie bei Stufe 3 (06).
- **Erlaubnisse im Verlauf.** Schreibwünsche des Agenten erscheinen als Karte in der Seitenleiste neben der Seite, die sich gerade ändert. Mit Paket F zeigt das Studio die beobachteten Dateiänderungen eines Auftrags als App-Beobachtung, getrennt von der Agentennotiz, die nur eine Behauptung ist.
- **Bezug in die Eingabe.** Später lässt sich eine Rückmeldung als Bezug in den Composer übernehmen, analog zum Zeilenbezug in `code-work.md`.
- **Warteschlange gegen „Wartet“.** PR 20 kennt keine Warteschlange. Das Studio braucht darum eine eigene, schmale Warteschlange (N4). Sie passt zur Regel, nie zwei Schreiber zu haben.
- **Profile.** „Nur lesen“ kann keinen Auftrag umsetzen (N8).

## 3. Risiken und Abhängigkeiten

- **Claude nativ offen (Paket D).** Ohne Claude-Freigabe hätte die Hauptzielgruppe nur Codex oder Google. **Das Studio muss Terminal-Sessions weiter tragen.** Rückfall: Der Transport ergibt sich aus der Art der Session des Prototyps, nicht aus einer Studio-Einstellung. Eine Agenten-Session, deren Anbieter nicht bereit ist, zeigt den Anbieterzustand mit „Einrichten …“ und „Session wechseln …“. Ein stiller Wechsel auf das Terminal findet nie statt.
- **Fähigkeiten je Anbieter** (Fortsetzen, Datei-Bezug, MCP, Bilder, getrennte Erlaubnisse). Das Studio fragt die ausgehandelten Fähigkeiten ab: „Fortsetzen und senden“, der Datei-Chip und Stufe 3 erscheinen nur, wenn sie belegt sind. Ein Datei-Bezug darf erst aktiv sein, wenn seine Bedeutung je Laufzeit geprüft ist (`ui-discovery.md`). Bis dahin trägt der Nachrichtentext den Pfad.
- **Ordnergrenze und Worktree.** Agenten-Sessions binden einen geprüften Arbeitsordner. Läuft die Session des Prototyps in einem Worktree, liest und schreibt sie dort eine andere `.minimap/studio/` als die, die das Studio im Hauptordner beobachtet. Ohne Regel aus 07 geht das Ergebnis verloren.
- **Platz.** PR 20 entwirft den Chat für Feld und Detailansicht. Die rechte Seitenleiste kommt in `pr20/spec.md` nicht vor, und `ui-discovery.md` stellt dauerhafte Paneele zurück. Erlaubnis-Karten mit Diff-Vorschau in schmaler Breite sind ungeprüft.
- **Lebenszyklus.** `PRODUCT.md` sagt, dass Sessions das Schließen überleben; für native Sessions ist das eine offene Produktentscheidung. Wartende Aufträge und laufende Studio-Läufe brauchen eine Regel (Q18).
- **Stand der Codebasis.** Das Studio nennt die Heads `fe279dcd` und `b1958ccd`, die nativen Sessions `eb6241d9`. Die Spec erwähnt den `AgentProvider`-Port der Inbox; ob er mit dem neuen Anbieter-Port identisch ist, ist ungeklärt.

**Was blockiert was (PR-20-Pakete A–F):**

| Paket | blockiert |
|---|---|
| Rechte Seitenleiste (PR 20, `b1958ccd`) | 09, 16 (unabhängig von A–F) |
| A Abos und Laufzeiten | 17c, 18 (nativ), 06 (nativ), 22 |
| B Lauf über Electron (Codex) | 24, 17c, 18 (nativ), 16 (Chat-Darstellung) |
| C ACP | zweiter Anbieter für 17c und 06/20 |
| D Claude | nur Claude nativ; der Terminal-Weg ist nicht betroffen |
| E Session-Rahmen, bevorzugte Art | 08, 16, 17c |
| F Code-Arbeit, Schreibprofil | Abnahme von 17c und 18 (Auftrag ändert Code, Ergebnis schreibt Datei) |
| keines | Studio-MCP und Browserkontext (06, 20, 25) liegen in PR 20 unter „Spätere Parität“ |

**Reihenfolge:**

1. 23 Grilling, dann 02 Runde 2.
2. Die Spikes 03, 04, 05 und 07 parallel, wie bisher.
3. 08–15, 19, 17a und 17b, die keine nativen Sessions brauchen.
4. Nach den Paketen B, E und F: 24, dann 17c und 18 nativ.
5. 06 je Anbieter, dann 20 und 25.
6. Zuletzt 22.

## 4. Widersprüche und Lücken

| Thema | Studio | PR 20 | Vorschlag |
|---|---|---|---|
| **Freigabe** | Freigabe = Grant für den Prüftab | Freigabe = Erlaubnis für eine Aktion; Profil „Mit Freigabe“ | Das Studio behält „Freigabe“. PR 20 nennt Aktionen „Erlaubnis“ (wie im Glossar unter **Status**) und das Profil „Mit Erlaubnis“ (N11). |
| **Auftrag** | Studio-Request; daneben die Nachrichtenart der Inbox | „Benutzerauftrag“ = Lauf | PR 20 nutzt „Lauf“ in Code und Doku und „Nachricht“ in der UI. |
| Rückmeldung, Agentennotiz | Note; Behauptung des Agenten | Rückfrage; Beispiel „Rückmeldungen auswerten“; „Arbeitsnotiz“ | Beispieldaten in PR 20 umbenennen. |
| Session | Glossar: Claude-Code-Unterhaltung; *Avoid: Agent, Chat* | „Agenten-Session“, „Chat“ als Ansicht | Glossar erst nach der Produktentscheidung zu PR 20 anpassen. Der Studio-Text sagt bis dahin „Session“. |
| Zustellstatus | „Wartet“, „Zugestellt“ ohne Glossareintrag (Konzept §6 G3) | belegter Zustand, kein Wort | Studio-Wörter festlegen: *Entwurf, Wartet, Zurückgehalten, Zugestellt, Unklar, Gescheitert*; nie *läuft* oder *frei*. |
| Farbe | Marker „zur Prüfung“ in Amber (README, Ergebnis) | Amber = *braucht dich* in der Seitenleiste daneben | Verstößt gegen „The Colour Is State Rule“ (`DESIGN.md`): Marker in Akzentfarbe mit Wort. |
| Besitz des Verlaufs | Auftrag und Ergebnis als Projektdateien, eingecheckt | Anzeigeverlauf lokal in den App-Daten; Anbieter besitzt den Kontext; Rohprotokolle nie in Projektdateien | Die Datei ist die Wahrheit für Auftrag und Ergebnis, der Chat ist die Spur. Die Zuordnung `handoffId → session, run` liegt lokal. `## Ergebnis` enthält nur Zusammenfassungen, keine Werkzeugausgaben. |
| Verlauf löschen | Der Auftrag verweist auf die Session | lokale Löschaktion | Der Auftrag bleibt und zeigt „Session nicht mehr vorhanden“. |
| Ort des Chats | Seitenleiste (Q2/Q9) | Feld und Detailansicht | Die Seitenleiste in Paket E aufnehmen (N12). |
| Anhänge | Konzept §8: bis 4 Belege, 2 MiB | Stufe 1 nur Text und Ordner | Studio Stufe 1 ohne Bilder. |
| Fortsetzen | `nextAccess` | „Fortsetzen“ mit Referenz und Konto | Die Regel richtet sich nach der Art. |

## 5. Empfehlung: Grilling Runde 2 vor Clickdummy Runde 2

- **N1 Welche Art hat die Session eines Prototyps?** *Empfehlung:* beide Arten. Neue Sessions aus dem Studio folgen der bevorzugten Session-Art, eine eigene Studio-Einstellung gibt es nicht.
- **N2 Bleibt der Terminal-Weg aus Q10?** *Empfehlung:* ja, als gleichwertiger Transport (17b). Der native Weg kommt hinzu (17c), solange D offen und `terminal` die Vorgabe ist.
- **N3 Was enthält die Auftrags-Nachricht?** *Empfehlung:* einen Satz mit Pfad und einen Datei-Chip auf die Auftragsdatei. Keine Chips je Rückmeldung (die Datei listet sie), keine Bilder in Stufe 1.
- **N4 Wer hält „Wartet“?** *Empfehlung:* eine Studio-Warteschlange im Hauptprozess mit höchstens einem Auftrag je Session. Sie sendet bei *frei* über den normalen Start, ein belegter Zustand bleibt „Wartet“, Steering gibt es nie. „Zurückhalten“ bricht ab, nach einem Neustart steht der Auftrag auf „Zurückgehalten“.
- **N5 Was heißt „Zugestellt“?** *Empfehlung:* Bei Agenten-Sessions der vom Anbieter angenommene Lauf, bei Terminal-Sessions „gesendet“ nach Enter. Bei Verbindungsverlust vor der Annahme gilt „Unklar“, ohne automatische Wiederholung.
- **N6 Wann gehen Rückmeldungen auf „Zur Prüfung“?** *Empfehlung:* Nach erfolgreichem Lauf, mit oder ohne `## Ergebnis` („Keine Agentennotiz“). Ein Lauf, der *unterbrochen* oder *unbekannt* endet, lässt sie auf „Zugewiesen“ und zeigt den Ausgang.
- **N7 Bekommt das Studio ein eigenes MCP-Werkzeug?** *Empfehlung:* ja, einen Server „Studio“ je Start mit `report_result` und später den Werkzeugen für den Prüftab. Gate ist 06 je Anbieter, bis dahin gilt der Dateiweg.
- **N8 Welches Profil braucht ein Auftrag?** *Empfehlung:* „Mit Freigabe“ beziehungsweise „Mit Erlaubnis“. Bei „Nur lesen“ zeigt die Vorschau das Profil als Wort und „Senden“ ist aus. Minimap erteilt keine Vorab-Erlaubnis für die Auftragsdatei.
- **N9 Darf ein nativer Chat zugleich in Seitenleiste und Feld stehen?** *Empfehlung:* ja, mit einem Entwurf je Session. „Im Feld öffnen“ nur für Terminal-Sessions.
- **N10 Wo liegt die Zuordnung Prototyp → Session?** *Empfehlung:* lokal in den App-Daten je Umgebung. Die JSON-Datei und die Auftragsdatei enthalten keine Session-, Lauf- oder Konto-IDs.
- **N11 Wie werden Freigabe und Auftrag abgegrenzt?** *Empfehlung:* Das Studio behält Freigabe und Auftrag. PR 20 nutzt „Erlaubnis“ für Aktionen und das Profil sowie „Lauf“ für den Benutzerauftrag. Beides geht als Vorschlag an PR 20.
- **N12 Wird die rechte Seitenleiste Ort des Chats in PR 20?** *Empfehlung:* ja, als Abnahmepunkt in Paket E. Chat, Erlaubnis-Karte, Rückfrage und Eingabe müssen bei der Mindestbreite der Seitenleiste bedienbar sein.
- **N13 Wie verhält sich das Studio bei fehlenden Fähigkeiten?** *Empfehlung:* Die Fähigkeiten steuern die Aktionen. Ohne Fortsetzen gibt es „Neue Session …“ statt „Fortsetzen und senden“, ohne MCP keinen Prüftab für diesen Anbieter. Die Gründe stehen als Wort, ohne Erklärtext.
- **N14 In welcher Reihenfolge wird gebaut?** *Empfehlung:* zuerst den Terminal-Weg (17a, 17b) und die übrigen Studio-Tickets. Nativ intern mit Codex nach B, E und F (Spike 24), Google nach C, Claude nach D.
- **N15 Welche Farbe bekommt der Marker „zur Prüfung“?** *Empfehlung:* die Akzentfarbe mit Wort, kein Amber (`DESIGN.md`).
