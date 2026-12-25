# Dritte Prüfung: HTTP und Remote Control (Schritt 11)

Bericht der Nachprüfung der zweiten Fassung des Entwurfs zu Schritt 11 ([ADR 0054](../../../../docs/adr/0054-http-auf-loopback-als-gesicht-des-katalogs.md), [Erhebung](f-http.md)), vom 25. Dezember 2026, unverändert abgelegt. Geprüft hat ein eigener, nur lesender Agent ohne den Verlauf des Entwurfs. Frühere Prüfungen: [erste](j-pruefung-http-remote-control.md), [zweite](l-zweite-pruefung-http-remote-control.md).

Empfehlung: nicht erfüllt — N1, N2 und N5 sind behoben, aber N3 und N4 nur zum Teil, P1-7 nur zum Teil, und die zweite Fassung lässt fünf Punkte der Stufe P1 für Geräte am Tor offen; ein P0 gibt es nicht.

## Stand und Umfang der Prüfung

- **Stand:** Worktree `C:\Projects\Minimap\.claude\worktrees\feature-zielarchitektur-umbau-tickets`, HEAD `ca5517e0c`. Pull Request #351 gelesen als `origin/feature/ein-server-minimap` (`ea9aeed8d`) über `git show`.
- **Gelesen, ganz:** ADR `0054`, ADR `0053`, die Erhebung `f-http.md` (Teile 1 bis 19), der Bericht der zweiten Prüfung (`l-…`), die Tickets agenten-zugriff/49 bis 63, sessions/71, 72, 73, agent-harness/11, mcp-server/18. In Teilen: der Plan (A2 bis A4, A9, A11, A23, A24, A26, A28, die Zeilen E42 bis E217, „Session-Kern“, „ADRs“, „Reihenfolge“, die Tabelle Anforderung zu Schritt), sessions/81, 93, git/14, agenten-zugriff/45, 50, 54.
- **Code:** `src/main/adapters/remote-control/` (`index.ts`, `identity.ts`, `stream.ts`), `src/main/remote-control/` (13 Dateien), `src/shared/remote/index.ts`, `native-state.ts`, der Loopback-Endpunkt (`guard.ts`, `http-host.ts`, `endpoint.ts`, `mcp-json.ts`), aus #351 `gate.ts`, `caller.ts`, `token-hold.ts`, `door-connection.ts`, `define-operation.ts`.
- **Modus:** `review-plan` (Modus `loesung`) und `review-quality-attributes` (Modus Plan). Nur gelesen und auf Loopback gemessen; im Repository ist nichts geändert.
- **Teil 19 der Erhebung** habe ich nicht übernommen, sondern jede Stelle selbst nachgelesen.

## Qualitätsmerkmale

| Merkmal | Urteil | Beleg |
| --- | --- | --- |
| Sicherheit | nicht erfüllt | Die Regeln gegen Browser tragen (ADR `0054`, Regeln 1 bis 4; 55, Kriterium 2; 52, Kriterien 3 und 4; `fetch` von Node gemessen). Für `device` ist das Tor aber noch nicht als Grenze belegt: B1 bis B5 |
| Zuverlässigkeit | nicht erfüllt | Frist, Abbruchsignal, Stoppen und Strom-Ende stehen (E197, E202; 55, Kriterien 4 und 7; 56, Kriterien 3, 5, 6). Ein vorgemerkter Auftrag vom Gerät ist bei Entzug, Fensterschluss und Neustart unbestimmt (B5) |
| Datensicherheit | erfüllt | Bestand, Abgleich, Frist, Umzug mit Sicherung, unlesbare Ablage: 59, Kriterien 3 bis 8. Protokoll nur angehängt und begrenzt: 62, Kriterium 3. Zertifikat und Fingerabdruck: 63, Kriterien 1 bis 6. Journal behält gedrehte Dateien: 45, Kriterium 3. Nicht gemessen: Zugriffslisten unter Windows |
| Performance | nicht geprüft | Grenzen stehen als Startwerte (ADR `0054`, „Grenzwerte“); keine Zahl ist gemessen, auch von mir nicht |
| Bedienbarkeit | nicht geprüft | Zustände als Wort in 55, Kriterium 7; 59, Kriterium 3; 63, Kriterium 2. Die Handyseite habe ich nur auf ihre Adressen und `writable` gelesen (P2-2) |
| Kompatibilität und Flexibilität | erfüllt | Kriterien je System in 55, Kriterium 8; 56, Kriterium 7; 57, Kriterium 4; 59, Kriterium 8; 63, Kriterium 6; mcp-server/18. Anbieter: E205, 60, Kriterium 4. Rest: P2-5 (Ordner mit Umlaut, gemessen) |
| Wartbarkeit | nicht erfüllt | Kein struktureller Nachweis für „kein Weg am Tor vorbei“ (B4); veraltete Stellen im Plan und in der Erhebung (P1-7, P2-9) |

## P1 der zweiten Prüfung

| Befund | behoben? | Beleg | Was fehlt |
| --- | --- | --- | --- |
| N1 Aufrufe länger als der Leerlauf | ja | E197; ADR `0054`, „Dauer eines Aufrufs“; 55, Kriterium 4; 56, Kriterium 2. Passt zu `signal` in `PR351:gate.ts:69-74` und `doorAnswerWithin` in `PR351:door-connection.ts:20-23`. Nachgemessen: Mit ausgesetztem Leerlauf antwortet ein Handler nach 20 s | P2-4: Die Klasse des Grundes für die abgelaufene Frist steht in keinem Kriterium |
| N2 Ordner eines Tokens mit Lauf | ja | E198; ADR `0054`, „Ordner des Aufrufs“; 52, Kriterien 1 und 6; 55, Kriterium 1; 57, Kriterium 2. Passt zu `GateCall.folder` (`PR351:gate.ts:114-122`) und `inside` (`PR351:token-hold.ts:72-74`) | P2-5: Ein Ordner mit Umlaut kommt über `curl` verändert an und ergibt `outside-scope` |
| N3 Umgebung eines Geräts; Liste als Kennungen | teils | E199, E200; ADR `0054`, Zeilen 130 bis 149; 49, Kriterien 1, 2, 4, 5; 54, Kriterium 1; sessions/72, Kriterium 1; Erhebung, Teil 13 | B2: Aufrufe ohne Session oder Projekt in der Eingabe. B3: „In neuem Chat fortsetzen“ hat keine Kennung und steht nicht unter „Offen“. P2-7: Zwei Einträge der Liste sind noch Verweise auf sessions/81 |
| N4 und P1-4 Fenster und Gerät in derselben Session | teils | E201, E204; A24 im Plan nennt E201 (Zeile 92); ADR `0054`, zwei Tabellen (Zeilen 155 bis 177); sessions/71, Kriterien 2, 3, 6; agent-harness/11, Kriterium 4; 60, Kriterium 5; 61, Kriterien 4 und 5. Die Zeilen der Terminal-Tabelle stimmen mit `terminal.ts` überein, bis auf die zwei benannten Vorschläge | B5: Die Zeile „vorgemerkt“ ist für Entzug, Fensterschluss und den unbeaufsichtigten Lauf nicht eindeutig. P2-1, P2-3. Einen Weg, auf dem zwei Prozesse zugleich schreiben, habe ich nicht gefunden |
| N5 Beide Loopback-Adressen, `Host`, fremder Halter | ja | E196; ADR `0054`, Regel 1 und „Beide Loopback-Adressen“; mcp-server/18, Kriterien 1 bis 5; 55, Kriterien 2 und 8; 57, Kriterien 1 und 2. Nachgemessen unter Windows 11 | macOS und Linux bleiben ungemessen; 55, Kriterium 8, prüft sie |
| P1-7 Veraltete Stellen | teils | Tickets und ADR sind nachgezogen; im Plan A23, A24, A3, die Zeile A28 (983), die Zeile der ADRs (923) | P2-9: fünf Stellen im Plan, drei in der Erhebung |

## Neue Befunde

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| B1 | P1 | 60 (alle Kriterien); 53, Kriterien 1 und 5; 61, Kriterium 1; agent-harness/11, Kriterium 4; Erhebung, Teil 13.2, Zeilen 539 und 541 | Der Leseweg eines Terminals hat kein Kriterium. 60 sagt nicht, was `remote.screen` antwortet, woher die Fassung kommt und ob es Änderungen als Strom gibt. 53 legt beide Ströme auf `sessions.watch` und `sessions.timeline`, aber `timeline` weist Terminals ab. 53 hängt nicht an 60, und 61 nennt nur schreibende Wege. Heute: `terminal.ts:78-79` (`connection.screen()`), `directory.ts:131-140` (`terminals.observeOutput`) | `/chat/<id>` und `/events/<id>` für ein Terminal bleiben nach 53 und 61 entweder direkt am Dienst, oder jemand baut sie ohne Vorgabe. Die Fassung, gegen die `remote.input` prüft (60, Kriterium 2), hängt daran | Kriterium in 60 für Antwort, Fassung und Änderungen von `remote.screen`; ein Ticket, das die zwei Routen umstellt |
| B2 | P1 | ADR `0054`, Zeilen 132 und 133; 49, Kriterien 1 und 2; 53, Kriterium 3; `pulls.ts:62-88` | Nur `sessions.list` und `sessions.watch` antworten einem Gerät ohne Umgebung. `/pulls` fasst aber alle offenen Projekte zusammen und nennt kein Projekt. Die offenen Projekte liefert `remote.projects`, das „Sessions starten“ verlangt; ein Gerät mit bloßer Kopplung liest `/pulls` heute. Auch `remote.projects` selbst hat keine Umgebung. Das Tor aus #351 wählt den Handler einer Erweiterung nach der Umgebung (`PR351:gate.ts:209`, `:264`) | 53, Kriterium 3, lässt sich nicht bauen, ohne dass jemand eine Rechtefrage auslegt: offene Projekte für die Kopplung, oder ein Aufzählen am Tor vorbei | Entscheidung (Frage 2); danach ein Satz in ADR und 49, Kriterium 1 |
| B3 | P1 | `src/shared/remote/index.ts:237` (`source`); `continuation.ts:49`; Erhebung, Teil 13.2 und 13.3; ADR `0054`, „Offen“; `i-ueberschneidung-prs.md:184` | `POST /start` mit `source` setzt eine Session in einem neuen Chat fort: Der Rechner liest ihren Verlauf (`sessionHandover`) und schickt ihn als ersten Auftrag. Das steht in keiner Zeile von Teil 13, nicht unter „Offen“ und in keinem Kriterium. Der Fenstereintrag `sessions.handover` fehlt in der Erhebung der Sessions. Die Überschneidungsliste verlangte dafür eine eigene Zeile in der Liste für `device` | Die Probe „jede Adresse hat eine Kennung oder ist als offen benannt“ besteht nicht. 61 baut den Weg ohne Vorgabe, oder er bleibt direkt | Zeile in Teil 13.3 und unter „Offen“; Entscheidung (Frage 3) |
| B4 | P1 | ADR `0054`, Zeile 126; 61, Kriterium 1; 53, Kriterien 1, 3, 6; 50, Kriterium 1 | „Hinter der Anmeldung ruft kein Weg einen Dienst am Tor vorbei“ wird durch Suchen nach wenigen Namen belegt: vier in 61, drei in 53, dazu drei in 53, Kriterium 6. Diese Wege bestehen alle Suchen: `terminal.ts:78-79` und `:161` (Bildschirm, Schreiben ins PTY), `deliverPrompt` (`terminal.ts:163`), `directory.ts:138`, `session-start.ts:112` (Worktree anlegen) und `:128` (`sessions.open`), `pull-sessions.ts:102` (Verknüpfen), `continuation.ts:49`, `offer.ts:30-33`. Ticket 50 verbietet nur den Import von Handlern und nennt Remote Control nicht als Gesicht | Ein Weg, der direkt bleibt, läuft ohne Liste, Protokoll (62) und Grenze je Minute (49, Kriterium 7). E167 nennt das Tor für Geräte eine Sicherheitsgrenze | Strukturelle Regel als Kriterium: Was Adapter und `src/main/remote-control/` nach 61 noch importieren dürfen |
| B5 | P1 | ADR `0054`, Zeilen 158, 163, 248; 61, Kriterien 2 und 4; 49, Kriterien 5 und 6; A24 | Ein vorgemerkter Auftrag eines Geräts ist in vier Lagen unbestimmt. (a) Das Gerät wird entfernt oder verliert das Recht, bevor zugestellt wird: 49, Kriterium 6, sagt „auch für einen, der schon wartet“, A24 „nichts wird still verworfen“. (b) Das Fenster schließt vor dem Zustellen: 49, Kriterium 5, erlaubt Schreiben nur in offenen Umgebungen. (c) Unbeaufsichtigter Lauf: Das ADR merkt vor, heute weist der Rechner ab (`native-chat.ts:20-21`); 61, Kriterium 2, sagt nur „lenkt nie“, kein Kriterium nennt das Ergebnis. (d) Wann die Folgenummer geprüft wird, bei der Annahme oder beim Zustellen | Ob der Auftrag eines entfernten Geräts noch in die Session geht, entscheidet, wer 61 baut | Entscheidung (Frage 1); je Lage ein Testfall in 61 |
| P2-1 | P2 | ADR `0054`, Zeile 164; 61, Kriterium 5; agent-harness/11, Kriterium 5; `native-state.ts:11-18` | Der Verweis trägt nicht: Kriterium 5 gibt `sessions.steer` eine erwartete Lauf-Kennung, keine Folgenummer. Die Folgenummer des Handys ist `messageVersion`: Laufender Text entwertet sie nicht. Kein Kriterium hält das fest | Vergleicht `sessions.send` mit der Folgenummer des Schnappschusses, ist jeder Auftrag in einen laufenden Lauf veraltet | Ein Satz und ein Testfall in 61, Kriterium 5 |
| P2-2 | P2 | 53, Kriterium 2; `native-chat.ts:58-63`, `:74`; `src/renderer/src/phone/session-dock.ts:15` | Die Seite zeigt die Eingabe nur bei `writable`. Heute ist das falsch, wenn der Anbieter nicht lenken kann. Kein Kriterium sagt, wie `writable` nach E201 entsteht und wie die neuen Gründe des Tors auf die sechs Gründe der Seite fallen | Vormerken wäre gebaut, aber von der Seite nie erreichbar | Ein Kriterium in 61 |
| P2-3 | P2 | 60, Kriterium 5; ADR `0054`, Zeile 175; ADR-Tabelle Zeilen 155 bis 159 | (a) Der Testfall „Fenster tippt und Gerät sendet eine Taste (geht durch)“ widerspricht Zeile 4 der Tabelle: Hat das Fenster seit dem Lesen geschrieben, ist die Fassung veraltet. (b) Die Tabelle für native Sessions hat keine Zeile für den Halter `plugin` (Autopilot, E73, E161) und für `unreconciled` (E105); beides folgt nur aus A24 | Zwei Auslegungen im Test | Testfall genauer fassen; zwei Zeilen |
| P2-4 | P2 | ADR `0054`, Zeile 238; 52, Kriterium 2; Erhebung, Teil 5.3; `PR351:define-operation.ts:47` | Der Grund für die abgelaufene Frist soll eine Klasse bekommen, deren Status kein Werkzeug von selbst wiederholt. Kein Kriterium trägt das. Von den sechs Klassen fallen `other` auf 500 und `app` auf 503; beide wiederholt `curl --retry` (Handbuch von curl 8.12.1). Dazu: „Status folgt allein der Klasse“ stimmt nicht, `access` hat 401 und 403 | Ein schreibender Aufruf, dessen Frist ablief, kann doppelt wirken | Satz in 52, Kriterium 2 |
| P2-5 | P2 | 52, Kriterium 1 („unverändert“); 57, Kriterium 2; Erhebung, Teil 19.4 | Gemessen: `curl` sendet `C:\Users\Jörg\Projekt` aus einer Datei als UTF-8, Node liest `JÃ¶rg`; `fetch` von Node sendet `ö` richtig und weigert sich bei `Ł`. Ein Token mit Lauf bekommt dann `outside-scope` | Für Nutzer mit Umlaut im Pfad geht der Weg aus dem Rezept nicht; es scheitert geschlossen | Kodierung der Kopfzeile festlegen; Testfall mit einem solchen Pfad |
| P2-6 | P2 | 49, Kriterien 2 und 3; sessions/73, Kriterium 1; 61, Notiz | `sessions.start` gilt für ein Gerät nur für native Sessions. Kein Test ruft den Start einer Terminal-Session als Gerät mit „Sessions starten“. Für neuen Worktree und Verknüpfung mit einem Pull Request hat 61 kein Kriterium, sessions/73 (`ready-for-agent`) kennt die Eingaben nicht | Die Einschränkung ist nur Daten, nicht geprüft | Ein Testfall in 49; Kriterium in 61 nach Frage 5 |
| P2-7 | P2 | 49, Kriterium 2 und Blocker | Die Liste nennt für zwei Einträge „die Operationen der Einträge `native.connection` und `native.capabilities` aus sessions/81“, keine Kennung. 49 hängt nicht an sessions/81; der Regeltest „genau die Kennungen dieses Kriteriums“ hat dafür nichts zu vergleichen | Rest von N3 (b) | Kennungen nennen oder Blocker setzen |
| P2-8 | P2 | 53, Kriterien 2 und 6 | Die Antwort „die Seite zeigt sie nicht mehr“ aus Kriterium 6 widerspricht Kriterium 2 („die Seite braucht keine Änderung“). git/14 (`ready-for-agent`) nennt die zwei Felder nicht, die der Vorschlag dort ablegt | Die Tickets halten nicht mit jeder Antwort | Nach der Antwort 53 und git/14 anpassen |
| P2-9 | P2 | Plan, Zeilen 281, 554, 561, 934, 942; Erhebung, Teil 19.2, 19.1 und 17 | Rest von P1-7. Plan: E171 sagt weiter, „Token erneuern“ beende Aufrufe; E202 (Zeile 312) ersetzt nur einen Absatz des ADR. Zeile 554: Ein Gerät „wartet“ bei einem Entwurf (benannt, Vorschlag 3). Zeile 561: `send`, `steer`, `interrupt` „alle Gesichter mit `control`“. Zeile 934 führt `device` in Schritt 3, Zeile 942 endet bei E171. Erhebung: Teil 19.2 nennt A24 und A23 „offen im Plan“, beide sind nachgezogen; Teil 17 nennt alte Zeilen (siehe Stichprobe) | Wer aus E171 baut, baut gegen 55, Kriterium 7 | Die Stellen nachziehen |

## Tickets

- **Zahl der Kriterien:** keines über acht (49: 7, 52: 7, 53: 6, 55: 8, 56: 7, 59: 8, 60: 7, 61: 8, übrige darunter).
- **Blocker:** Schritt, Status und Blocker sind in Ticket und Plan gleich, für alle 20 Tickets. Kein Zyklus unter den Tickets von Schritt 11. Der einzige Zyklus im Tracker liegt außerhalb (`native-agent-sessions/58` und `59`).
- **Verweise „Kriterium n“:** In ADR `0054` und Erhebung, Teile 13 bis 19, stimmen alle, die ich nachgeschlagen habe (rund 30), bis auf agent-harness/11, Kriterium 5 (P2-1).
- **Prüfbarkeit:** Schwach sind die Suchkriterien in 53 und 61 (B4) und der Testfall in 60, Kriterium 5 (P2-3).

## Die sechs offenen Vorschläge

| Vorschlag | Hält der Entwurf mit jeder Antwort? | Versteckte Abhängigkeit |
| --- | --- | --- |
| 1 Drei Angaben als Felder | nein, siehe P2-8 | git/14 und, bei eigenen Operationen, 49, Kriterium 2 |
| 2 Eingabe, während getippt wird | ja; 60, Kriterium 5, nennt den Vorschlag | bei „vormerken“ wächst sessions/71, Kriterium 6 |
| 3 Entwurf in der Eingabe | ja; 60, Kriterium 4 | Plan, Zeile 554 |
| 4 Worktree und Verknüpfung als Eingaben von `sessions.start` | teils, siehe P2-6 | sessions/73 ist `ready-for-agent` und nennt die Eingaben nicht; bei „nein“ ändert sich die Seite, gegen 53, Kriterium 2 |
| 5 `serve --http` gilt bis zum Ende des Kerns | ja; 55, Kriterium 6 | keine |
| 6 Startwerte und Namen | ja; `no-window` steht wörtlich in 49, 53 und 60 | Klasse des Fristgrundes (P2-4) |

## Stichprobe am Code

| # | Aussage | Fundstelle | Ergebnis |
| --- | --- | --- | --- |
| 1 | Endpunkt bindet nur `127.0.0.1`, exklusiv | `src/shared/mcp/endpoint.ts:8`; `http-host.ts:89` | stimmt |
| 2 | `Host` nur `127.0.0.1:<Port>` oder `localhost:<Port>` | `endpoint.ts:68-72` | stimmt |
| 3 | Jede Anfrage mit `Origin` fällt heraus | `guard.ts:33` | stimmt |
| 4 | Token als `Bearer`, Hashes in fester Zeit | `guard.ts:18-21` | stimmt |
| 5 | Folge `Host`, `Origin`, Token, Pfad | `guard.ts:31-38` | stimmt |
| 6 | Keine Kopfzeile `Access-Control-*`; keine Grenzen | `http-host.ts:70-73`, `:178-210` | stimmt |
| 7 | Sechs Wörter des Zustands | `endpoint.ts:39` | stimmt |
| 8 | `mcpServerMinimap` schaltet die lokale Tür | `src/main/app/agent-api-parts.ts:41-43` | stimmt |
| 9 | „Token erneuern“ erneuert das Maschinen-Token | `src/main/mcp-endpoint/endpoint.ts:158-167` | stimmt |
| 10 | `X-Minimap-Folder` in Minimaps Einträgen und am Endpunkt | `mcp-json.ts:42-43`; `http-host.ts:33`, `:134` | stimmt |
| 11 | `GateCall.folder`; Token mit Lauf ohne Ordner gilt nicht | `PR351:gate.ts:114-122`, `:149`; `token-hold.ts:72-74` | stimmt |
| 12 | Handler nach Umgebung des Aufrufers; genau eine Umgebung | `PR351:gate.ts:162-163`, `:209`; `caller.ts:45-47` | stimmt |
| 13 | `signal` in `OperationRequest`; `doorAnswerWithin` | `PR351:gate.ts:69-74`; `door-connection.ts:20-23` | stimmt. Das Signal wirkt nur, wenn der Handler es beachtet (`gate.ts:219`); „kein Aufruf läuft unbemerkt weiter“ ist damit stärker als der Code |
| 14 | `no-window` ist kein allgemeiner Grund; längste Wartezeit 30 s | `PR351:define-operation.ts:32-43`; `interaction.ts:39` | stimmt |
| 15 | Rumpf 32 768 Bytes, nur mit `Content-Length` | Teil 17: `remote-control/index.ts:19-21` | stimmt nicht (Zeile); heute `:62-64` |
| 16 | 64 Verbindungen, 10 s, 5 s, 15 s | Teil 17: `index.ts:176`, `:171`, `:177` | stimmt nicht (Zeilen); heute `:351`, `:346`, `:352`. Der Nachtrag nennt `:351` richtig |
| 17 | Lebenszeichen alle 5 s; Zeile fällt aus bei langsamem Leser | Teil 17: `stream.ts:25`; Nachtrag `:24` | `:25` stimmt nicht (heute `:32`); `:24` stimmt |
| 18 | Fünf Fehlversuche; 30 Minuten; 90 Tage; 16 Geräte | Teil 17: `identity.ts:61`, `:133-138`; `:86`, `:125`, `:117` | die ersten zwei stimmen; die übrigen nicht (heute `:95`, `:147`, `:134`) |
| 19 | Adressen der Handyseite | `src/shared/remote/index.ts:12-31` | stimmt; die Seite ruft keine andere (`src/renderer/src/phone/api/`) |
| 20 | `shownTo`, `mayInterrupt`, `act`, `post`, `readStarts`, `readPulls`, `readPullSessions`, `start` | `remote-control/index.ts:154-162`, `:144`, `:253-261`, `:263-275`, `:170-180`, `:183-191`, `:194-203`, `:205-215` | stimmt |
| 21 | Gerät lenkt in einen aktiven Lauf; sonst abgewiesen | `native-chat.ts:58-63`, `:104-110` | stimmt |
| 22 | Während getippt wird, bekommt das Gerät `busy` | `terminal.ts:136-144` | stimmt |
| 23 | Entwurf in der Eingabe: abgewiesen | `terminal.ts:27-32`, `:162` | stimmt |
| 24 | Anfänge `!`, `/`, `#`; Kürzen nur im Schema | `terminal.ts:182-185`; `src/shared/remote/index.ts:84` | stimmt |
| 25 | Sessions geschlossener Projekte aus dem Verzeichnis | `visible-sessions.ts:62-76` | stimmt |
| 26 | Pull Requests nur für offene Projekte | `pulls.ts:59`, `:66` | stimmt |
| 27 | Angebot liest Anmeldung und Fähigkeiten; „neuer Worktree“ | `offer.ts:27-36`; `starts.ts:54-57` | stimmt |
| 28 | `native.connection`, `native.capabilities`, `native.folders` | `src/shared/contract/native.ts:142`, `:147`, `:165` | stimmt |
| 29 | Checks tragen nur Name, Zustand, Dauer | `src/shared/pull-request-view.ts:82-84` | stimmt |
| 30 | Tasten des Nutzers werden heute still verworfen | `src/shared/sessions/session-access.ts:418` | stimmt |

## Messungen

| Was | Womit | Ergebnis |
| --- | --- | --- |
| Leerlauf gegen arbeitenden Handler | `pruefung-11/messung.mjs` im Scratchpad der Sitzung, Node v24.20.0, Windows 11 | Leerlauf 15 s unverändert: `ECONNRESET` nach 15 s. Leerlauf für den Aufruf ausgesetzt: Antwort 200 nach 20 s; `requestTimeout` 10 s trennt nicht |
| Beide Loopback-Adressen | dasselbe Skript | `::1` lässt sich auf dem Port binden, den `127.0.0.1` hält. Ein zweiter Bind auf jede der zwei scheitert mit `EADDRINUSE` (selbes Konto) |
| Kopfzeilen von `fetch` | dasselbe Skript | weder `Origin` noch `Sec-Fetch-Site`, `sec-fetch-mode: cors`; für `GET` und `POST` |
| Ordner mit Umlaut in `X-Minimap-Folder` | `pruefung-11/kopfzeile.mjs` im Scratchpad der Sitzung, Node-Server, curl 8.12.1 | siehe P2-5 |
| Status, die `curl --retry` wiederholt | `curl --manual` | 408, 429, 500, 502, 503, 504 |
| Blocker, Zyklen, Zahl der Kriterien | `pruefung-11/blocker.mjs` im Scratchpad der Sitzung | siehe „Tickets“ |

- **Abweichung von der Regel:** Der erste Lauf von `kopfzeile.mjs` hing durch einen Fehler in meinem Skript. Ich habe die zwei Prozesse beendet, die ich gestartet hatte (`node`, `curl`), mit einem PowerShell-Aufruf ohne das vorgeschriebene `cd`. Der Aufruf hat nichts im Repository berührt.
- **Nicht gemessen:** macOS und Linux; ein fremder Benutzer am selben Port; die Zugriffslisten unter Windows; ob ein Verbindungsabbruch das Signal auslöst (mein Wert dazu war ein Fehler im Skript).

## Fragen, die nur der Nutzer entscheidet

1. **Vorgemerkter Auftrag eines Geräts (B5).** Wird er noch zugestellt, wenn das Gerät inzwischen entfernt ist oder das Fenster zu ist? Und wird ein Auftrag überhaupt in einen unbeaufsichtigten Lauf vorgemerkt? Heute weist der Rechner ihn ab. Der Punkt steht im ADR unter „Offen“, aber nicht unter den sechs Vorschlägen.
2. **Pull Requests mit bloßer Kopplung (B2).** Woher kommen die offenen Projekte für `/pulls`: `pullRequests.list` ohne Umgebung für ein Gerät, oder `remote.projects` schon mit der Kopplung? E200 gibt die offenen Projekte nur mit „Sessions starten“.
3. **„In neuem Chat fortsetzen“ vom Handy (B3).** Bleibt es, als Eingabe von `sessions.start`, und mit welchem Recht?
4. **Terminal lesen (B1).** Liefert `remote.screen` auch die Änderungen, oder meldet ein anderer Strom sie?
5. **Zu Vorschlag 4.** Als Eingaben von `sessions.start` gelten neuer Worktree und Verknüpfung für jeden Aufrufer mit `control`, also auch für `minimap-agent` und `external`, wenn nichts sie einschränkt.
6. **Ende des Kerns zählt wie Stoppen.** Das Beenden wartet dann bis zur Frist des längsten begonnenen Aufrufs, heute bis zu 60 s. Auch das steht nur unter „Offen“.
7. **Zu 49, Kriterium 7.** Text und Enter mit „Zusatzrechte“ zählen nicht zu den 30 Aufträgen je Minute; das Ticket nennt die Zählweise als Vorschlag.

## Geprüft ohne Befund

- **Browser auf demselben Rechner:** DNS-Rebinding (`Host`), fremde Seite (`Origin`, `Sec-Fetch-Site`, `Content-Type`, kein CORS, `OPTIONS` abgewiesen), `GET` ohne Wirkung, nichts in der Adresse, 401 vor Pfad und Schalter.
- **Fremder Prozess im Konto, fremder Benutzer:** als Grenze benannt (E84; ADR `0054`, Zeilen 229 bis 232); Regel bei belegtem Port und Token nie in der Befehlszeile (57, Kriterium 2).
- **Angreifer im LAN ohne Token:** fünf Fehlversuche, feste Vergleichszeit, 8 Verbindungen je Absender (58, Kriterien 2, 3, 5); `/pair`, `/health` und die Seite als benannte Ausnahmen (E206; 50, Kriterium 2).
- **Gestohlenes Gerätetoken:** Liste und Test je Recht (49, Kriterien 2 bis 4), Felder nach Recht auch in Strömen (53, Kriterium 4), Grenze je Minute, Protokoll und „zuletzt gesehen“ (62), Widerruf beendet Ströme (59, Kriterium 7). Der Auftrag in ein freies Terminal mit bloßer Kopplung ist entschieden und benannt (E167).
- **Operationen nur für Geräte:** für andere unsichtbar und abgewiesen (60, Kriterium 1); `mcpServerMinimap` aus ändert nichts für Geräte (49, Kriterium 1).
- **Stoppen, Schalter, „Token erneuern“, Zustände:** E202; 55, Kriterien 5 bis 7; 56, Kriterium 3.
- **Gerätebestand, Journal, Protokoll, Zertifikat:** 59, 62, 63.

## Nicht gelesen

- Der Bericht der ersten Prüfung (`j-…`); ihre Befunde kenne ich nur aus der Tabelle der zweiten.
- `docs/remote-control.md`, ADR `0024`, ADR `0034`, sessions/91 und 94, agent-harness/12, agenten-zugriff/33, 38, app-rahmen/119.
- Die Abschnitte „Prozess und Headless“, „Offen“ und „Gates“ des Plans über die genannten Zeilen hinaus.
- Die Handyseite außer `api/`, `session-dock.ts` und den Stellen mit `writable`; `worktrees.ts`, `sources.ts` und `history.ts` unter `src/main/remote-control/` nur in Auszügen.
- Alle Tests. Keine App gestartet, kein Profil und keine Konfiguration eines Agenten-Werkzeugs berührt.
