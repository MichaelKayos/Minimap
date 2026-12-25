# Schmale Nachprüfung: Host-Dienste (Schritt 10)

Bericht der schmalen Nachprüfung nach E230, vom 25. Dezember 2026, unverändert abgelegt. Geprüft hat ein eigener, nur lesender Agent ohne den Verlauf des Entwurfs, nur gegen die drei P1 der [dritten Prüfung](o-dritte-pruefung-host-dienste.md) und die dafür geänderten Tickets. Stand der Prüfung: `2158ef949`.

Empfehlung: nicht bestanden — Befund 1 und 2 sind behoben, Befund 3 nur teils: Der neue Weg zum Zurücknehmen (`sessions.withdrawPrompt`, nur der Mensch) widerspricht `studioHandoffs.hold` und `discard` mit `control`, und agenten-zugriff/42 trägt ein Kriterium, das ohne agenten-zugriff/48 nicht baubar ist.

Kein P0. Beide P1 lassen sich ohne den Nutzer beheben, wenn der Autor die Variante wählt, die entschiedene Rechte nicht ändert (siehe „Klärt sich durch“).

Stand: Worktree `feature-zielarchitektur-umbau-tickets` auf `2158ef949`, Arbeitsbaum sauber. Nur gelesen: keine Datei im Repository geändert, kein Commit, kein Test, keine App.

## Die drei P1 der dritten Prüfung

| Befund | Urteil | Beleg | was fehlt |
| --- | --- | --- | --- |
| 1 · Die Probe ruft, was `calls` nicht nennt | behoben | erweiterungen/95, Kriterium 3: „nennen `sessions.processes` und `sessions.showTerminal` unter `calls`, sonst nichts“. Kriterium 2: „liest die Prozessbäume über die Operation `sessions.processes`“. Entwurf Z. 1065 (Zeile „Takt ohne Aufrufer“) nennt die Operation beim Namen. Kriterium 1 passt zu Regel 2 (Z. 403): „nur der Mensch“ ist im Weiterruf mit Aufrufer `owner` erreichbar. | Rest nur P2: neuer Befund 4. |
| 2 · „Zeigen“ gegen E137 und A2, V14 nur „Entwurf“ | behoben | E231 (Plan Z. 341), Spalte „ersetzt“ nennt E137 und A2. A2 (Z. 70): „Fokus (bis auf `sessions.showTerminal`, E231)“. sessions/95, Kriterium 3. erweiterungen/95, Kriterium 1. erweiterungen/65, Kriterium 1: „ein Fenster nach vorn holt der Dienst nicht (E231)“. Entwurf: `WindowsService` (Z. 452–461) ohne Methode für den Fokus; Z. 1064; V14 „entschieden: E231“ (Z. 1218). `c-uebrige.md:72` ist nachgeführt. V13 ist mit E225 entschieden (sessions/95, Kriterium 2), die Probe ruht auf keinem offenen Vorschlag. Am Code: Außer `system-monitor` ruft keine Kern-Erweiterung `focusPage`. | nichts auf Stufe P1. Hinweise: neue Befunde 5 und 6. |
| 3 · Gehaltener Auftrag, V12 offen | teils | Behoben ist, was der Bericht verlangte: E226 (Plan Z. 336) ersetzt V12. sessions/93, Kriterium 4 (sofort „Wartet“, Text und Session ohne Aufrufer, Ereignis, kein `wait`, nichts gespeichert). erweiterungen/78, Kriterium 1 („der Handler antwortet dem Fenster damit sofort, wie heute; keine Anfrage bleibt offen“); der Hinweis sagt, dass Kriterium 6 ohne Ausnahme gilt und keine längste Wartezeit nötig ist. agenten-zugriff/48, Kriterium 5 (letzter Satz). Entwurf Abschnitt 10 (Z. 1153–1165), Plan Z. 460. | Rest auf Stufe P1: Der Weg, den die Fassung für „Zurückgehalten“ und „Gesendet“ neu einführt, hält nicht zu den Tickets daneben: neue Befunde 1 und 2. Dazu P2: 3, 7, 8, 9, 10. |

## Neue Befunde (aus Punkt 2 und 3)

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| 1 | P1 | erweiterungen/78, Kriterium 2: „Zurückhalten und Verwerfen eines wartenden Auftrags nehmen ihn beim Kern über `sessions.withdrawPrompt` zurück“. sessions/93, Kriterium 1 (`sessions.withdrawPrompt` „mit dem Merkmal ‚nur der Mensch‘“) und Kriterium 4. Entwurf Z. 1160 und V16 (Z. 1220, „Entwurf“). Dagegen design-studio/31 (Einträge `studioHandoffs.hold`, `studioHandoffs.discard`; Kriterium 4: „Jede Operation verlangt `control`“; „gehen über Fenster, CLI und MCP“) und `c-studio.md:80-81` (`control`, „Ändert nur das Journal im Profil“). Regel 2 (Z. 403): „Sie trägt nicht das Merkmal ‚nur der Mensch‘, außer der Aufrufer ist `owner`“. | `hold` und `discard` erreicht nach Schritt 9 auch ein Agent mit `control`. Ihr Handler soll in Schritt 10 eine Operation weiterrufen, die das Tor nur von `owner` annimmt. Was gilt, wenn ein Agent einen wartenden Auftrag zurückhält oder verwirft, sagt weder erweiterungen/78 noch sessions/93 noch Abschnitt 10; dort steht nur „Hält der Nutzer …“. | Entweder wird der Aufruf des Agenten abgewiesen (das verengt eine mit E127 bestätigte Einordnung, ohne Entscheidung), oder das Journal sagt „Zurückgehalten“ oder „Verworfen“, und der Kern tippt den Auftrag später doch. erweiterungen/78 ist so nicht ohne Rückfrage baubar. | Ohne den Nutzer: `sessions.withdrawPrompt` verlangt `control` statt „nur der Mensch“. Sie schreibt in kein Terminal, E92 und ADR `0034` bleiben unberührt, die Einordnung von `hold` und `discard` bleibt. Soll ein Agent einen wartenden Auftrag nicht mehr zurücknehmen dürfen, braucht es die Antwort des Nutzers und eine neue Zeile in `c-studio.md`. In beiden Fällen ein Satz und ein Test je Art von Aufrufer in erweiterungen/78, Kriterium 2. |
| 2 | P1 | agenten-zugriff/42, Kriterium 1 (in dieser Runde ergänzt): „Auch der Haupt-Teil einer Erweiterung abonniert so: als `plugin` …, wenn der Strom in seinen `calls` steht“; Prüfzeile: „Ein Abonnent der Art `plugin` bekommt ein Ereignis seiner Umgebung, ohne den Strom in `calls` wird er abgewiesen“. Blocker: 38, 39, 44. Status `ready-for-agent`, Schritt 1. | Die Art `plugin` und das Feld `calls` baut erst agenten-zugriff/48 (Schritt 3, `needs-info`). 48 ist kein Blocker von 42, auch nicht über die Kette (Skript). In 38, 39, 43 und 44 kommt weder `plugin` noch `calls` vor (Suche ohne Treffer). | Ein Agent, der 42 nimmt, kann Kriterium 1 nicht erfüllen oder baut einen Teil von 48 vorweg. 42 ist als einziges der geprüften geänderten Tickets jetzt schon baubar. | Den Satz und den Test für `plugin` aus 42 nehmen und in agenten-zugriff/48 oder sessions/93 legen; oder 48 als Blocker von 42 setzen. Der zweite Weg schiebt 42 hinter Schritt 3, und erweiterungen/54, 81 und 84 und agents-actors-and-personas/78 hängen an 42. |
| 3 | P2 | sessions/93, Kriterium 4, Prüfzeile: „das Ereignis ‚Gesendet‘ kommt bei einem Abonnenten der Umgebung an, auch bei der Art `plugin`“. Blocker: sessions/69, sessions/77, agenten-zugriff/44, agenten-zugriff/48, erweiterungen/95. | Den Strom baut agenten-zugriff/42. 42 steht nicht in den Blockern von sessions/93, auch nicht über die Kette (Skript). erweiterungen/78 nennt 42. | Der Test ist formal vor dem Strom fällig. Praktisch gering, weil 42 in Schritt 1 liegt. | agenten-zugriff/42 als Blocker von sessions/93, im Ticket und in der Tabelle des Plans. |
| 4 | P2 | erweiterungen/95, Kriterium 2, Prüfzeile: „Eine Operation eines Ordners antwortet demselben Aufruf mit einem geschlossenen Grund“; Kriterium 3: „… unter `calls`, sonst nichts“. Regel 2 (Z. 403) prüft `calls` vor Umgebung und Stufe. | Eine Operation eines Ordners steht nicht in `calls` des Monitors und wird schon deshalb abgewiesen. Der Test zeigt die Regel aus Kriterium 3, nicht „ohne Umgebung antworten nur profilweite Operationen“ (E217). | Das Kriterium ist erfüllbar, prüft den Fall aber doppelt. Die Regel selbst prüft agenten-zugriff/48, Kriterium 5. | Den Test streichen oder auf agenten-zugriff/48 verweisen. |
| 5 | P2 | sessions/95, Kriterium 2: `sessions.processes` „erreicht genau zwei Aufrufer“; `external` wird abgewiesen. A4 (Plan Z. 72) mit vier Ausnahmen; Plan Z. 455: profilweite Operationen „lesend für jeden gültigen Aufrufer, der in mindestens einem Ordner `view` hat“. Kriterium 4: „`catalog.list` nennt sie“. | Die Operation ist lesend, nicht „nur der Mensch“ und an der CLI nicht erreichbar; A4 nennt dafür keine Ausnahme. Für `sessions.showTerminal` nennt E231 A4 und A2, E225 nennt nichts. Kriterium 4 sagt nicht, welchem Aufrufer `catalog.list` die Operation nennt. | Anforderung und Kriterium stehen nebeneinander. Die Entscheidung des Nutzers ist eindeutig, der Bau hängt nicht daran. | Ausnahme in A4 und Z. 455 mit Verweis auf E225; in Kriterium 4 ein Halbsatz je Art von Aufrufer. |
| 6 | P2 | sessions/95, Kriterium 1 („die Seite, der es gehört, als `PageRef`“) und Kriterium 3 („holt das Fenster eines Terminals nach vorn“). Blocker sessions/77, Kriterium 2: „`holder: 'core'` und ohne Fenster `lifecycle: 'detached'`“. | Nach sessions/77 gibt es eine direkte Terminal-Session ohne Fenster. Beide Kriterien und ihre Tests (Session, Shell, Start-Terminal, geschlossenes Terminal, Fenster im Tray) kennen den Fall nicht. | Der Bauende legt selbst fest, ob die Seite `null` ist und was „Zeigen“ dann antwortet. | Ein Halbsatz und ein Testfall je Kriterium. |
| 7 | P2 | sessions/93, Hinweis: „ob der Kern ihn dann weiter hält oder ‚Zurückgehalten‘ meldet, legt dieses Ticket fest“ (Session endet oder kein Terminal hängt an ihr). Kriterium 4: „‚Zurückgehalten‘ meldet er in genau zwei Fällen“. Entwurf Z. 1158. | Hinweis und Kriterium widersprechen sich. Das Kriterium schließt die Wahl, die der Hinweis lässt: weiter halten, wie heute (`src/shared/studio/handoff.ts:304-309`). | Baubar nach dem Kriterium; der Hinweis führt in die Irre. | Den Satz im Hinweis und in Z. 1158 streichen oder an das Kriterium angleichen. |
| 8 | P2 | sessions/93, Kriterium 4: „höchstens einen Auftrag je Session (ein zweiter bekommt einen geschlossenen Grund)“. erweiterungen/78, Kriterium 1: der Handler von `deliver` „ruft die Operation“. | Heute darf derselbe wartende Auftrag erneut zugestellt werden („Fortsetzen und senden“: `handoff-queue.ts:392-399`; `waitingFor` nimmt die eigene Kennung aus, `:271-275`). Der Kern hält nur Text und Session. Was ein zweiter Aufruf mit demselben Text antwortet, steht nicht da. | „Verhalten im Fenster unverändert“ (erweiterungen/78, Kriterium 6) hängt an einer Abbildung, die kein Kriterium nennt. | Ein Satz in sessions/93, Kriterium 4, oder in erweiterungen/78, Kriterium 1. |
| 9 | P2 | sessions/93, Kriterium 4. | Ein Kriterium trägt rund zehn Beobachtungen (Antwort, Halten, Recht, ein Auftrag je Session, Fenster schließt, Ereignis, zwei Fälle, kein `wait`, Zurücknehmen, Neustart) und sieben Tests. Das ist die Form von Befund 16 der dritten Prüfung. | Nicht einzeln abhakbar; die Grenze von acht hält nur der Form nach (das Ticket hat vier Kriterien). | Teilen: Halten, Ereignis, Zurücknehmen, Neustart. |
| 10 | P2 | erweiterungen/78, Kriterium 2: „abonniert … als `plugin` je offener Umgebung“; Test „auch bei geschlossenem Fenster“. agenten-zugriff/48, Kriterium 1 (eine nicht offene Umgebung antwortet mit einem geschlossenen Grund). sessions/77, Kriterium 5: „Ohne Fenster tippt er nichts“. Entwurf Z. 1159. | Kein Kriterium sagt, woran der Beobachter des Studios merkt, dass eine Umgebung schließt oder wieder öffnet. `WindowsService` (Z. 452–461) hat keinen Wächter. Schließt das letzte Fenster der Umgebung, endet das Abo; getippt wird erst, wenn wieder ein Fenster anhängt. | Verpasst der Beobachter das Wiederöffnen, bleibt „Wartet“ im Journal, obwohl getippt wurde, und gilt nach einem Neustart als „Zurückgehalten“. | Ein Satz in erweiterungen/78, Kriterium 2 (neu abonnieren mit Folgenummer, agenten-zugriff/42, Kriterium 2), und der Testfall „Fenster zu, Fenster wieder auf“. |
| 11 | P2 | erweiterungen/57, Kriterium 5: „Dazu gelten die drei Zeilen der Tabelle aus der dritten Prüfung (Vorschlag V19 der Einordnung)“. Entwurf Z. 1223: „Nutzer: (a) ändert, was die App für ihn tut“; Z. 567: „Kein Ticket hängt an seiner Antwort“. | Ein Kriterium des Piloten ruht auf einem Vorschlag, der beim Nutzer liegt. Der Rückfall steht da: je Fall die strengere Regel. Das stammt aus P2-Befund 8 und nicht aus den drei P1; aufgefallen an der gelesenen Stelle. | Baubar; lockert der Nutzer (a), fällt eine Zeile aus Funktion und Test. | Antwort des Nutzers zu V19 (a). |
| 12 | P2 | agenten-zugriff/48, Kriterium 5: „Hält der Kern einen Auftrag über das Ende der Anfrage hinaus (`sessions.typePrompt`) …“; Prüfzeile: „Suche: kein Feld für einen Aufrufer an einem … gehaltenen Auftrag“. | sessions/93 hängt an agenten-zugriff/48. Beim Bau von 48 gibt es den gehaltenen Auftrag noch nicht; denselben Test trägt sessions/93, Kriterium 4. | Der Satz ist in 48 nicht prüfbar. | Als Verweis kennzeichnen oder streichen. |
| 13 | P2 | Plan Z. 468: „drei neue P1 betreffen die zweite Probe und zwei Vorschläge, die der Nutzer entscheidet“. | Der Absatz nennt weder die vierte Fassung noch E225 bis E233. | Nur der Stand im Fließtext ist alt; die Tabellen stimmen. | Satz nachführen. |

Geprüft ohne Befund:

- Blocker der neun Tickets sind in Ticket und Plan-Tabelle gleich, kein Blocker fehlt als Datei, kein Zyklus.
- Höchstens acht Kriterien je Ticket, jedes mit Prüfzeile, kein Befehl in einer Prüfzeile.
- In keinem der Tickets steht noch „beim Nutzer“ zu V12, V13 oder V14; ein Feld `wait` kommt nur als „entfällt“ vor.
- E210, E211 und E216 gegen agenten-zugriff/48 (Kriterien 4, 5, 7) und sessions/93 (Kriterium 2) halten.
- E233 und E213 gegen erweiterungen/65, Kriterium 2, und Plan Z. 463 halten.
- A24 gegen sessions/93, Kriterium 3: Die Tippsperre ist die von heute.
- V16 und V22 stehen als „Entwurf“. V22 legt E226 am heutigen Verhalten aus und hält am Code. V16 hält bis auf Befund 1.

## Stichprobe am Code

| Aussage | Stelle | Ergebnis |
| --- | --- | --- |
| „Zeigen“: `terminalToShow` in Z. 131, `focusPage` in Z. 134, Melden in Z. 135–136 (erweiterungen/95, sessions/95) | `src/main/system-monitor/monitor.ts:130-138` | stimmt |
| „Zeigen“ ist eine Anfrage des Fensters, das Messen nicht | `monitor.ts:140-142` (`outsideRequests(…, ['watch'])`) | stimmt |
| Takt und `terminals.processTrees()` | `monitor.ts:92-117`; `src/main/system-monitor/measure.ts:58-59` | stimmt |
| Je Terminal `terminalId`, `kind`, `owner`, `label`, `processes`; `terminalToShowOf` mit `owner` und `target` | `src/main/terminal/terminal-trees.ts:57-70,73-80` | stimmt |
| Die Prozessliste trägt unter macOS und Linux die ganze Befehlszeile | `src/main/adapters/node-pty/process-list.ts:31-58` (`-ww`, `args=`) | stimmt |
| Erst die Erweiterung kürzt, auf 1 000 Zeichen | `measure.ts:36`; `src/shared/system-monitor/snapshot.ts:34` | stimmt |
| `publish` braucht die Verbindung der Seite | `src/main/page/publish.ts:7-14` | stimmt |
| Der Kern zeigt eine Session in einem anderen Fenster schon selbst | `src/main/ipc/routes/terminal-focus.ts:85-86` | stimmt |
| Das Studio reicht `terminalForInput`, `beginPrompt`, `endPrompt` weiter | `src/main/ipc/plugins/design-studio/studio-handoffs.ts:116-119` | stimmt |
| `send` und `apply` sind die einzigen Aufrufer von `queue.send` | `studio-handoffs.ts:150-158` | stimmt |
| Tippen mit Sperre, Enter getrennt | `src/main/studio/handoff-queue.ts:162-180` | stimmt |
| Was wartet, hält nur dieser Lauf der App | `handoff-queue.ts:5-9,117` | stimmt |
| „`send` antwortet sofort mit `waiting` (`:347-354`)“ | `handoff-queue.ts:342-361` | teils: Z. 347–354 legen den Eintrag an; die Antwort steht in Z. 360–361 nach einem abgewarteten Versuch. Bei belegter Session endet er ohne Tippen (`:194`), bei freier dauert er bis zum Tippen |
| „Belegt“: nicht frei, ein anderer tippt, Eingabe nicht leer | `handoff-queue.ts:169-175,194` | stimmt; dazu „die App ändert die Session gerade“ (`isChanging`, `:169`) |
| Getippt, aber Enter ging nicht hinaus: zurückgehalten, kein zweites Tippen | `handoff-queue.ts:178,205` | stimmt; `stuck` gilt auch, wenn der Text nicht in der Eingabe erscheint, wie sessions/93, Kriterium 3 es nennt |
| Zurückhalten nimmt einen wartenden Auftrag zurück, sonst `gone` | `handoff-queue.ts:403-407` | stimmt |
| Endet die Session oder hängt kein Terminal an ihr, wartet der Auftrag weiter (Schritt `resume`) | `src/shared/studio/handoff.ts:304-309`; `handoff-queue.ts:194` | stimmt |
| Ein Takt stellt später zu | `handoff-queue.ts:256-268` | stimmt |
| Kein anderer braucht „Fenster nach vorn holen“ als Dienst | Suche nach `focusPage` unter `src/main` | stimmt: unter `src/main/ipc/plugins` nur `system-monitor` und `switch-off.ts` (Host) |
| `monitor.show` ist nachgeführt | `.scratch/architecture/research/einordnung/c-uebrige.md:72` | stimmt |

## Gelesen und nicht gelesen

- **Ganz gelesen:** der Bericht der dritten Prüfung; erweiterungen/95, 78, 65, 57; sessions/95, 93; agenten-zugriff/48, 42; design-studio/39; die sechs genannten Code-Dateien.
- **Entwurf `e-host-dienste.md`:** Z. 3, 164, 325–468 (Abschnitt 3 bis `windows`), 549–570 (Tabelle der Sperre), 1058–1237 (Abschnitt 9 ab „Die zweite Probe“, Abschnitt 10, Fragen, Entscheidungen, „Offene Vorschläge“), 1282–1326. Der Rest nicht.
- **Plan:** A1 bis A28 (Z. 65–96); die Zeilen E80, E86, E92, E117, E127, E137, E146, E161 bis E163, E183, E192, E194, E200, E209 bis E218, E225 bis E233; Z. 414–488 („Operationskatalog und Tor“, „Ein Tor, ein Rechtemodell“, „Plugin-Modell“); die Zeilen der neun Tickets in „Tickets des Umbaus“. Der Rest nicht.
- **In Auszügen:** design-studio/31 (Kopf und Kriterien), sessions/77 (Kopf und Kriterien), sessions/71 (zwei Zeilen), agenten-zugriff/44 (Kriterien), `c-studio.md` (Z. 30–81, 130–131 per Suche), `c-uebrige.md` (Z. 43, 72), `src/shared/studio/handoff.ts:270-309`, `snapshot.ts:30-40`, `terminal-focus.ts:80-90`, `publish.ts:1-16`, `tests/lint/core-glieder-erlaubt.ts` (nur per Suche).
- **Nur per Suche:** agenten-zugriff/38, 39 und 43 (nach `plugin` und `calls`); alle Tickets unter `.scratch/*/issues/` (nach „beim Nutzer“, V12 bis V14, `wait: true`).
- **Nicht gelesen, zählt als unbelegt:**
  - der Code auf #351; ADR `0021`, `0027`, `0034`, `0047`.
  - Ob der Ereigniskatalog das neue Ereignis für Aufrufer von außen freigibt. Der Entwurf nennt das selbst ungeprüft (Z. 1159), und erweiterungen/78 trägt dafür einen Haltepunkt.
  - sessions/69, 78, 79 und 92; agenten-zugriff/47 und 54 (wann eine Umgebung „offen“ ist, kenne ich nur aus Entwurf Z. 389).
  - Die übrigen Tickets von Schritt 10 und die P2 der dritten Prüfung außerhalb der gelesenen Stellen.
- **Hilfsskript** (nur lesend; Blocker, transitive Hülle, Kriterienzahl, Prüfzeilen): `nachpruefung-10/blocker.mjs` im Scratchpad der Sitzung

## Zweiter Blick auf die zwei neuen P1 (Stand `df74fc47b`)

Derselbe Prüfer hat nach der Überarbeitung nur die zwei neuen P1 und die dafür geänderten Stellen erneut gelesen. Sein Bericht, unverändert:

Empfehlung: bestanden — Beide P1 der schmalen Nachprüfung sind auf `df74fc47b` behoben, und die Änderungen haben an den geprüften Stellen keinen neuen P0 oder P1 erzeugt.

Nur gelesen: keine Datei geändert, kein Commit, kein Test, keine App.

### Befund 1 · `sessions.withdrawPrompt` gegen `studioHandoffs.hold` und `discard` mit `control`

| Urteil | Beleg |
| --- | --- |
| behoben | sessions/93, Kriterium 1: „`sessions.withdrawPrompt` steht daneben, schreibend, mit der Stufe `control` und ohne das Merkmal: Sie schreibt in kein Terminal (E92 und ADR `0034` bleiben unberührt)“. |
| | sessions/93, Kriterium 7: „Sie verlangt `control` in der Umgebung der Session und erreicht damit jeden Aufrufer, der im Studio zurückhalten oder verwerfen darf (E127 …)“; Test je Art: `owner`, `minimap-agent` mit `control` und mit `see`, `external` mit `control`. |
| | erweiterungen/78, Kriterium 2: „… über `sessions.withdrawPrompt` zurück, mit dem Aufrufer der Anfrage …: Die Operation verlangt `control`, darum gilt das auch, wenn ein Agent mit `control` zurückhält oder verwirft“; Test „aus dem Fenster und als Agent mit `control`, danach wird nichts getippt“. |
| | Entwurf Abschnitt 10, Z. 1160 („Sie verlangt `control` und trägt das Merkmal ‚nur der Mensch‘ nicht“) und V16, Z. 1220 („mit der Stufe `control`“, „Entwurf“). |
| | Die Einordnung von `hold` und `discard` (E127, design-studio/31) bleibt. Regel 2 des Weiterrufs prüft nur noch `calls` und die Stufe. `sessions.typePrompt` bleibt „nur der Mensch“ (Kriterien 1 und 2), also kein Widerspruch zu E92, E211 oder A24. |

### Befund 2 · agenten-zugriff/42 verlangte die Art `plugin` vor agenten-zugriff/48

| Urteil | Beleg |
| --- | --- |
| behoben | agenten-zugriff/42, Kriterium 1 ist wieder ohne `plugin` und `calls`: „Der Strom liefert nur Ereignisse des Ordners des Aufrufers …; Stufe `see`“, Test nur mit zwei Ordnern. Die Entscheidungszeile nennt wieder 31 und 107. Mit den Blockern 38, 39 und 44 ist das baubar. |
| | sessions/93, Kriterium 6 trägt den Satz jetzt: „Er abonniert als `plugin` mit seiner Kennung je Umgebung, wenn der Strom in seinen `calls` steht (E161, E183); ohne den Eintrag wird er abgewiesen“, mit dem Test dazu. |
| | sessions/93, Blocker: „69, 77, agenten-zugriff/44, agenten-zugriff/48, erweiterungen/95, agenten-zugriff/42“; die Zeile im Plan (Z. 1265) nennt dieselben. Art `plugin` (48) und Strom (42) liegen damit vor dem Ticket; kein Zyklus (Skript). Damit ist auch mein P2 3 erledigt. |

### Neue Befunde an diesen Stellen

Kein P0, kein P1.

Geprüft ohne Befund:

- sessions/93 hat 8 Kriterien, jedes mit Prüfzeile ohne Befehl. Die Verweise zwischen den Kriterien 3, 4 und 6 stimmen.
- Kriterium 5 (derselbe Text erneut, anderer Text abgewiesen) hält zu Kriterium 4 („höchstens einen Auftrag je Session“) und zu erweiterungen/78, Kriterium 1 (`deliver` ruft erneut).
- sessions/95, Kriterien 1 und 3 nennen die Terminal-Session ohne Fenster; Kriterium 4 und A4 (Plan Z. 72) und Z. 456 nennen die Ausnahme nach E225.
- erweiterungen/95, Kriterium 2 ist ohne den doppelten Test.
- agenten-zugriff/48, Kriterium 5 verweist auf sessions/93.
- Blocker der sechs Tickets sind in Ticket und Plan-Tabelle gleich (für sessions/93 und agenten-zugriff/42 am Plan nachgelesen, sonst per Skript).

P2, nur als Liste:

- Entwurf Z. 1010 (Tabelle in Abschnitt 9, Zeile `design-studio · terminals`) sagt weiter „`sessions.typePrompt` und `sessions.withdrawPrompt` (V16), nur `owner`“. Das widerspricht Z. 1160, V16 und den Kriterien; die Kriterien sind eindeutig.
- Zwei Verweise sind seit der Teilung von Kriterium 4 alt: erweiterungen/78, Hinweis („prüft sessions/93 (Kriterium 4)“, jetzt Kriterium 6) und Entwurf Z. 1165 („sessions/93 (… Kriterien 1, 3 und 4)“).
- erweiterungen/78, Kriterium 2 trägt jetzt fünf Regeln und fünf Tests (zustellen, Ereignis ins Journal, Abo endet und holt nach, zurücknehmen, Neustart). Das ist die Form, die in sessions/93 gerade geteilt wurde; das Ticket hat 6 Kriterien, also Platz.
- Verwerfen eines wartenden Auftrags: Der Kern meldet nach dem Zurücknehmen „Zurückgehalten“ (sessions/93, Kriterium 7), und der Beobachter des Studios schreibt Ereignisse ins Journal (erweiterungen/78, Kriterium 2). Kein Satz sagt, dass ein „Verworfen“ im Journal dabei nicht zu „Zurückgehalten“ wird; der Test prüft nur „danach wird nichts getippt“.
- Unbelegt, weil nicht gelesen: Dass der Strom einen Abonnenten der Art `plugin` trägt, steht als Kriterium jetzt nur in sessions/93. Ob andere Tickets, die als `plugin` abonnieren und nur an agenten-zugriff/42 und 48 hängen, vor sessions/93 laufen können, habe ich nicht geprüft.

Gelesen: sessions/93, erweiterungen/78, agenten-zugriff/42, sessions/95, erweiterungen/95 und agenten-zugriff/48 ganz. Entwurf Z. 1010, 1158–1160, 1165, 1220 und 1328–1346. Plan Z. 72, 347, 456, 1026 und 1265. Sonst nichts.
