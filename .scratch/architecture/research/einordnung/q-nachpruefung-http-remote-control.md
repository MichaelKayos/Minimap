# Schmale Nachprüfung: HTTP und Remote Control (Schritt 11, Geräte am Tor)

Bericht der schmalen Nachprüfung nach E230, vom 25. Dezember 2026, unverändert abgelegt. Geprüft hat ein eigener, nur lesender Agent ohne den Verlauf des Entwurfs, nur gegen die fünf P1 der [dritten Prüfung](n-dritte-pruefung-http-remote-control.md) (B1 bis B5) und die dafür geänderten Tickets. Stand der Prüfung: `2158ef949` bis `4a9be60c5`. Wie die elf P2 eingearbeitet sind, steht in der [Erhebung](f-http.md), Teil 19.7.

Empfehlung: bestanden — kein P0, keiner der fünf P1 ist „nicht behoben“ und keiner hat einen Rest der Stufe P1; alle Reste und alle neuen Befunde sind P2 und brauchen keine Entscheidung des Nutzers.

Stand: Worktree `C:\Projects\Minimap\.claude\worktrees\feature-zielarchitektur-umbau-tickets`, begonnen bei `2158ef949`, am Ende HEAD `4a9be60c5` (E237, Schritt 10). Dieser Commit und die offenen Änderungen im Arbeitsbaum berühren keine meiner Quellen. Nichts im Repository geändert, nichts gestartet. Der zweite Aufruf des Beraters vor dem Abschluss lief in eine Zeitüberschreitung; das Urteil ist ohne zweite Gegenlesung.

## Die fünf P1

| Befund | Urteil | Beleg | Was fehlt |
| --- | --- | --- | --- |
| B1 Leseweg eines Terminals | behoben | 60, Kriterium 8: „`remote.screen` ist eine Operation der Art Strom: Sie antwortet mit einer Momentaufnahme (Zeilen, Cursor, Fassung, ob ein Auftrag geschrieben werden kann) und meldet danach jede Änderung mit einer neuen Fassung. Die Fassung ist die, gegen die `remote.input` prüft.“ Dasselbe Kriterium stellt die zwei Routen um. 53 hängt jetzt an 60 und nennt im Hinweis, dass `sessions.timeline` Terminals abweist. ADR `0054`, Punkt „Die Fassung“ und „Offen“ (Form als Vorschlag) | Rest P2: N3, N4 |
| B2 Aufrufe ohne Session oder Projekt | behoben | E235. 49, Kriterium 1: „Auch `remote.projects` nimmt das Tor von einem Gerät ohne Umgebung an“. 53, Kriterium 3: „`/pulls` ruft je offenem Projekt `pullRequests.list` mit dieser Kennung und fasst die Antworten zusammen“. ADR `0054`, „Umgebung eines Geräts“, dritter Punkt. Alle übrigen Adressen nennen Session oder Projekt (`/offer/<Projekt>`, `/start` mit `project`; `/pull/<id>` und `/pull-sessions/<id>` über die Zuordnung, die der Adapter aus der Liste hält) | Rest P2: N5, N8 |
| B3 „In neuem Chat fortsetzen“ | behoben | E236. sessions/73, Kriterium 1 (`source` als Eingabe für jeden Aufrufer mit `control`). 49, Kriterium 2. 61, Kriterium 1: „Test je Eingabe von `/start` (neuer Worktree, Worktree eines Pull Requests, `source`)“. ADR `0054`, Punkt „Eingaben von `sessions.start`“. Erhebung, Teil 13.3, letzte Zeile | Rest P2: N7 |
| B4 „Kein Weg am Tor vorbei“ nur durch Namenssuche | behoben als Kriterium | 61, Kriterium 8: „`src/main/remote-control/` und `src/main/adapters/remote-control/` importieren aus dem Hauptprozess nur noch das Tor, den Gerätebestand, das Protokoll der Geräte und ihre eigenen Dateien“, mit Gegenprobe. ADR `0054`, „Geräte im LAN“, dritter Punkt | Rest P2: N1, N2. Die Regel deckt nicht, was der Zusammenbau hineinreicht. Die fünf betroffenen Wege fangen andere Kriterien einzeln |
| B5 Vorgemerkter Auftrag in vier Lagen | behoben | E234. (a) und (b): 61, Kriterium 6; 49, Kriterium 6; 62, Kriterium 2. (c): 61, Kriterium 2: „mit einem geschlossenen Grund abgewiesen und nicht vorgemerkt, wie heute“; am Code bestätigt. (d): 61, Kriterien 5 und 6: „die Folgenummer wird beim Zustellen nicht noch einmal verglichen“. Je Lage ein Testfall in der Prüfzeile | Rest P2: N6 |

## Neue Befunde (Punkte 2 bis 4)

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| N1 | P2 | 61, Kriterium 8: „importieren aus dem Hauptprozess nur noch …“; `src/main/remote-control/sources.ts:1-4`, `:20-33`, `:47-64` | Remote Control bekommt seine Dienste hineingereicht, nicht über Importe („hier stehen nur Typen“). Fünf Felder tragen Typen, die nicht aus `src/main` kommen: `ChatWorktrees` (lokal), `pulls` und `pullSessions` (`ImplOf` aus `src/shared/capabilities`), `permitted`, `start.account`, `recentEnvironments`. Der Adapter importiert schon heute keinen Dienst und ruft doch alles über `RemoteChat` | Regel und Gegenprobe können bestehen, während ein hineingereichter Weg bleibt. Für Worktrees und Pull Requests gibt es heute keinen Import, den die Gegenprobe nachstellt. Aufgefangen durch 61, Kriterium 1 (Test je Eingabe von `/start`), 53, Kriterium 6 (Suche) und 60, Kriterium 6 | Ein Satz in 61, Kriterium 8: Die Regel zählt `import type` mit und prüft auch die Felder, die der Zusammenbau hineinreicht (`RemoteSources`, Parameter von `remoteShares` und `serveRemote`) |
| N2 | P2 | 61, Kriterium 8: „erlaubt sind dort nur die Wege vor der Anmeldung“ | Hinter der Anmeldung braucht der Code weiter `ports/remote-control` (liegt außerhalb beider Ordner), `ports/host-platform` (`adapters/remote-control/index.ts:24`), `ports/logger`, `ports/disposable`. `chatWorktrees` liegt im Ordner und dient dem Fenster (`src/main/ipc/routes/all.ts:32`, `:222`) | Wörtlich gelesen ist das Kriterium nicht erfüllbar; der Bauende legt „eigene Dateien“ aus | Ports ohne Fachdienst in der Regel nennen; `worktrees.ts` zieht aus dem Ordner |
| N3 | P2 | 60, Kriterium 8: „kein Weg von Remote Control ruft danach noch `connection.screen()` …“; 61, Kriterium 1 (Eingabe ins Terminal) | Der Schreibweg ruft `connection.screen()` selbst (`terminal.ts:146-151`), und Lesen und Schreiben teilen die Fassung (`tickets`, `:55`, `:98-101`, `:154-155`). Stellt 60 nur das Lesen um, antwortet jede Eingabe vom Handy bis 61 mit `changed`, und die Suche aus 60 trifft. Dasselbe Muster: Die Suche nach `sessions.folders` in 53, Kriterium 6, trifft bis 61 den Startpfad (`session-start.ts:97`) | 60 muss `/prompt` für Terminals und `/action` mit Taste oder Text mit umstellen; 61, Kriterium 1, ist dann für `remote.input` schon erfüllt | Ein Satz in 60, Kriterium 8, oder „nach 61“ in beiden Suchen |
| N4 | P2 | 53, Kriterium 1: „die zwei Ströme der Handyseite kommen aus `sessions.list`, `get`, `read`, `watch` und `timeline`“ gegen den Hinweis desselben Tickets | Der Text des Kriteriums widerspricht dem Hinweis für Terminals. Woher `/events/<id>` für ein Terminal ohne verbundenes Fenster Änderungen nimmt (heute Liste und Übersicht, `directory.ts:141-148`), sagt keine Stelle | Zwei Lesarten im Kriterium; der Hinweis löst sie | Halbsatz in 53, Kriterium 1 |
| N5 | P2 | 49, Kriterien 1 bis 3 und 5, Prüfzeilen; Blocker von 49 | Die Tests in 49 rufen Operationen, die 53 und 60 bauen (beide hängen an 49) und solche aus sessions/72, sessions/73, agent-harness/11 und 12, git/14, die keine Blocker von 49 sind. Ein Blocker auf 53 oder 60 gäbe einen Kreis. 49 hat keinen Test für die Auflösung über ein Projekt; die Kennung eines Projekts nennt erst 53 | 49 ist nur gegen Stellvertreter abnehmbar. Die echten Tests je Recht stehen in 53, Kriterium 3, 60, Kriterium 3, und 61, Kriterium 3 | Satz im Hinweis von 49; ein Testfall „Aufruf mit Projekt-Kennung“ |
| N6 | P2 | 61, Kriterium 6, Prüfzeile: „das Recht des Auftrags vor dem Zustellen entzogen“; „Der Kern hält ihn, solange er läuft“ | Ein Auftrag verlangt nur die Kopplung (49, Kriterium 2). Ein eigenes Recht, das sich entziehen ließe, gibt es nicht; der Testfall fällt mit „Gerät entfernt“ zusammen. Ein abgelaufenes Token nennt das Kriterium nicht. Das Ende des Kerns ist nur mitgemeint und hat keinen Testfall (sessions/93 hat einen). Der vorgemerkte Auftrag muss die Kennung des Geräts tragen; E216 sagt „Einen gespeicherten Aufrufer gibt es nicht“ | Jede Lesart scheitert geschlossen | Testfall auf „Token abgelaufen“ umschreiben; ein Testfall nach Neustart |
| N7 | P2 | sessions/73, Kriterium 1: „Heute gibt es die drei nur am Weg des Handys“ | Stimmt nicht: Das Fenster hat `sessions.handover` (`src/main/ipc/routes/sessions.ts:134-135`) und den neuen Worktree (`src/main/ipc/routes/new-session.ts:212-225`). Das Kriterium nennt nicht: `parts`, die Gründe `empty`, `too-large`, `no-history`, die Kennung des Aufrufs (`request`, `session-start.ts:93-99`), `unlinked`, den gebliebenen Worktree, und dass die Quelle aus derselben Umgebung kommen muss (`session-handover.ts:22`, `continuation.ts:30`) | Für das Gerät hält 53, Kriterium 2, die Antworten fest. Für andere Aufrufer mit `control` sagt nichts, welche Session als `source` gelten darf | Satz in sessions/73, Kriterium 1; Wiederverwendung von `sessionHandover` nennen |
| N8 | P2 | 61, Kriterium 4: „fällt auf genau einen der sechs Gründe der Seite“ gegen 53, Kriterium 2 | `sessions.start` ist eine schreibende Operation der Liste, aber `/start` hat 14 eigene Gründe und das Feld `worktree` (`src/shared/remote/index.ts:247-266`) | Wörtlich gebaut ändert sich die Antwort von `/start` | „für `/prompt` und `/action`“ ergänzen; für `/start` die Gründe des Starts |
| N9 | P2 | Plan, Zeilen E235, A24, E200 | E235 nennt E200 nicht als ersetzt (dort die offenen Projekte unter „Sessions starten“). A24 nennt die Ausnahmen aus E234 nicht. Die Tickets folgen E235 und E234 | Wer aus E200 oder A24 allein baut, baut gegen die Tickets | Zwei Zeilen im Plan |
| N10 | P2 | 62, Kriterium 2: „Ein Aufruf, den das Tor mangels Recht abweist, steht ebenfalls darin“ gegen Kriterium 1: „Lesende Aufrufe schreiben nichts“ | Offen, ob ein abgewiesener lesender Aufruf (`/offer` ohne Recht) oder einer außerhalb der Liste eine Zeile schreibt | Zwei Lesarten, beide baubar | Halbsatz in 62, Kriterium 2 |
| N11 | P2 | agenten-zugriff/51, Kriterium 5; Blocker von 49 und 53 | 49 und 53 hängen am Grilling-Ticket 51 (`ready-for-human`). Sein Kriterium 5 verlangt eine bestandene Prüfung mit `review-quality-attributes plan`; E230 ersetzt das durch die schmale Nachprüfung | Nach dem Statuswechsel bleiben 49 und 53 gesperrt, bis der Nutzer 51 schließt | Kriterium 5 von 51 an E230 angleichen |

## Baubarkeit der fünf Tickets (Punkt 3)

- **Blocker:** kein Kreis im Abschluss der fünf (45 Tickets, gerechnet mit `blocker.mjs`); jeder Blocker existiert. Reihenfolge 49 → 60 → 53 → 61 → 62. Blocker in Ticket und Plan (Zeilen 1039, 1269, 1275 bis 1277) sind gleich.
- **Zahl der Kriterien:** 49: 7, 53: 6, 60: 8, 61: 8, 62: 4.
- **Prüfzeilen:** alle in der Form `Prüfung: <Art> · … · manual`, keine mit Befehl.
- **Offene Antworten:** Kein Kriterium hängt an einer. Was als Vorschlag bleibt, legt das Kriterium als Verhalten fest: 49, Kriterium 7; 60, Kriterium 8; 61, Kriterien 5 und 6; 62, Kriterien 2 und 4. „Nicht festgelegt“ für `interrupt` und `answer` bei einem nicht abgeglichenen Lauf prüft keines der fünf Tickets.
- **Zu den Entscheidungen:** kein Widerspruch der fünf Tickets und sessions/73, Kriterium 1, zu E148, E167, E168, E199 bis E201, E203, E207, E219 bis E224, E234 bis E236, A23; A24 und E200 siehe N9. Die Liste in 49, Kriterium 2, und die Tabelle in ADR `0054` sind gleich.

## Die sieben freigegebenen Tickets (Punkt 4)

- Kein Blocker von 52, 55, 56, 57, 58, 59, 63 zeigt auf eines der fünf, auch nicht mittelbar.
- Kein Kriterium verlangt Verhalten aus B1 bis B5. 59, Kriterium 7 („beendet offene Ströme des Geräts sofort“), gilt schon am heutigen Adapter. 55, Kriterium 1, braucht `device` am Tor nicht.

## Stichprobe am Code

| Aussage | Stelle | Ergebnis |
| --- | --- | --- |
| 61, Kriterium 2: Auftrag in einen unbeaufsichtigten Lauf „abgewiesen und nicht vorgemerkt, wie heute“ | `native-chat.ts:16-23`, `:105-107` | stimmt (`unsuited`, auch wenn der Anbieter lenken kann) |
| 61, Kriterium 2: erster Auftrag und erster nach unbeaufsichtigtem Profil im Lesemodus | `native-chat.ts:22`, `:29-39` | stimmt |
| 61, Hinweis: gelenkt in aktiven Lauf; ohne Lenken abgewiesen | `native-chat.ts:58-63`, `:104`, `:109-110` | stimmt |
| 61, Kriterium 5: `messageVersion`; laufender Text entwertet nicht | `src/shared/remote/native-state.ts:11-18` | stimmt |
| 61, Kriterium 4: sechs Gründe der Seite | `src/shared/remote/index.ts:115-117` | stimmt; `/start` hat eigene (N8) |
| 60, Hinweis: Anfänge im Handler; Kürzen und 4 000 Zeichen nur im Schema | `terminal.ts:182-185`; `src/shared/remote/index.ts:84` | stimmt |
| E220, 60, Kriterium 5: heute `busy`, während getippt wird | `terminal.ts:136-144` | stimmt |
| E221, 60, Kriterium 4: Entwurf weist den Auftrag ab; Taste und Text gehen | `terminal.ts:27-32`, `:161-162` | stimmt; heute zusätzlich nur am Ort `background` (`:31`) |
| 60, Kriterium 2: Strg+C gilt dem Lauf | `terminal.ts:115-130` | stimmt |
| 60, Kriterium 8: direkte Aufrufe `connection.screen()` und `terminals.observeOutput` | `terminal.ts:78-79`, `:148`; `directory.ts:138` | stimmt; `:148` ist der Schreibweg (N3) |
| 60, Kriterium 4: Kern erkennt nur die Eingabe von Claude Code | `src/shared/rename/prompt-screen.ts:1-7` | stimmt |
| 49, Hinweis: Angebot liest Anmeldung und Fähigkeiten | `offer.ts:30`, `:33` | stimmt |
| 49, 53: Pull Requests nur für offene Projekte; `/pulls` nennt kein Projekt | `pulls.ts:62-80` | stimmt |
| 53, Hinweis: `/pull-sessions` gibt „Kennungen von Sessions und zwei Wahrheitswerte“ | `pull-sessions.ts:75-79`; `src/shared/remote/pulls.ts:46-52` | stimmt nicht ganz: ein Wahrheitswert (`worktree`) und `startIn`, die Kennung eines Projekts |
| 53, Hinweis: Adapter gibt in Strömen nur „geändert“ weiter | `adapters/remote-control/stream.ts:10`, `:23` | stimmt |
| 53, Hinweis: Ansicht trägt Name und Spalte der Tickets | `src/main/ipc/plugins/pull-requests/view.ts:27-38` | stimmt |
| Erhebung 13.2: `/projects` verlangt heute „Sessions starten“ | `adapters/remote-control/index.ts:170-180` | stimmt; E235 ändert es |
| E168: Unterbrechen mit einem der zwei Rechte | `adapters/remote-control/index.ts:144`, `:253-261` | stimmt |
| 61, Hinweis: `source` liest den Verlauf und schickt ihn als ersten Auftrag | `continuation.ts:37-51`; `src/main/sessions/session-handover.ts:15-27` | stimmt; heute nur für eine nicht native Quelle im selben offenen Projekt (`continuation.ts:27-31`) |
| sessions/73, Kriterium 1: die drei Eingaben „nur am Weg des Handys“ | `src/main/ipc/routes/sessions.ts:134-135`; `new-session.ts:212-225` | stimmt nicht (N7) |
| 59, Kriterium 7: Entzug beendet Ströme sofort | `adapters/remote-control/index.ts:128-141`; `stream.ts:34-37` | stimmt schon heute |

## Gelesen und nicht gelesen

- **Ganz gelesen:** der Bericht der dritten Prüfung; agenten-zugriff/49, 53, 60, 61, 62; sessions/73; ADR `0054` ab Zeile 110; Erhebung `f-http.md`, Teile 6.5, 13 und 19; die genannten Zeilen des Plans, dazu E105, E114, E146, E161, E188, E197, E204 bis E206, E208, E216, E226, A26, „Reihenfolge“ und „Bauauftrag“.
- **Kopf, Blocker und Kriterien:** agenten-zugriff/52, 55 bis 59, 63; dazu 51, 54, git/14, sessions/71, 72, 81, agent-harness/11, 12 (Kriterien und Zeilen mit „Gerät“); Regeln der Prüfzeile in `docs/agents/issue-tracker.md`.
- **Code:** `src/main/remote-control/` (`terminal.ts`, `native-chat.ts`, `session-start.ts`, `continuation.ts`, `phone-ids.ts`, `sources.ts`, `index.ts` ganz; `pulls.ts`, `pull-sessions.ts`, `directory.ts`, `offer.ts`, `starts.ts`, `visible-sessions.ts` in Teilen); `src/shared/remote/index.ts`, `native-state.ts`, `pulls.ts`; aus dem Adapter `stream.ts` und `index.ts:118-310`; `src/main/app/remote-host.ts`; `src/main/sessions/session-handover.ts`; alle Importe beider Ordner.
- **Nicht gelesen, zählt als unbelegt:** ADR `0054`, Zeilen 1 bis 109; die Erhebung außerhalb der Teile 6.5, 13 und 19; ADR `0053`; `docs/remote-control.md`; die Berichte der ersten und zweiten Prüfung; Pull Request #351 (`gate.ts`); die Handyseite; alle Tests; `reading.ts`, `shares.ts`, `worktrees.ts`, `history.ts`, `identity.ts`. Ob `pullRequests.list` und `native.connection` ein Feld für das Projekt bekommen, liegt in git/14 und sessions/81 („nimmt die Umgebung vom Aufrufer oder als Argument“) und ist nicht tiefer geprüft.
- **Hilfsskript:** `nachpruefung-11/blocker.mjs` im Scratchpad der Sitzung (Abschluss der Blocker, Kreise, Zahl der Kriterien, Form der Prüfzeilen).
