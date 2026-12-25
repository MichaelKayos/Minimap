# Prüfung der Qualitätsmerkmale: HTTP auf Loopback und Remote Control auf dem Katalog (Schritt 11)

Unabhängige Prüfung nach dem Skill `review-quality-attributes`, Modus `plan`, nur lesend, von einem Agenten, der den Entwurf nicht geschrieben hat (agenten-zugriff/51, Kriterium 5). Nichts ist ausgeführt oder gemessen.

- **Stand:** Worktree auf `7443239d8`; die Zeilennummern des Plans gelten für diesen Stand. Pull Request #358 auf `484a08d3a` (Fundstellen mit `PR:`).
- **Gegenstand:** E148 bis E150 des Plans, ADR `0054`, die Erhebung [f-http.md](f-http.md), die Tickets agenten-zugriff/49, 51, 52 und 53.

## Empfehlung

**Zurück zum Entwurf: kein P0, sieben P1, sechs P2.** Die Befunde betreffen, was E148 bis E150 offen lassen, nicht ob sie richtig entschieden sind. Die Tickets 49, 52 und 53 behalten `needs-info`, bis P1-1 bis P1-7 im Plan stehen.

## Urteil je Merkmal

| Merkmal | Urteil | Beleg |
| --- | --- | --- |
| Sicherheit | nicht erfüllt | P1-1, P1-2, P1-3, P1-6 |
| Zuverlässigkeit | nicht erfüllt | P1-4, P2-5: A24 hat keinen Fall für `device` |
| Datensicherheit | nicht erfüllt | P2-4: Umzug des Gerätebestands ohne Aussage zur alten Datei |
| Performance | nicht erfüllt | P2-1: keine Zahl für Rumpf, Zeit oder Ströme; A26 nennt nichts für HTTP |
| Bedienbarkeit | nicht geprüft | Der Entwurf beschreibt keine Oberfläche; die Handyseite von #358 ist nicht gelesen |
| Kompatibilität und Flexibilität | nicht erfüllt | P2-6 |
| Wartbarkeit | nicht erfüllt | P1-7: Plan, Tickets und ADRs beschreiben an mindestens zwölf Stellen den Stand vor E148 bis E150 |

## Antworten auf die fünf Fragen

### 1. Bedrohungen je Angreifer

| Angreifer | Gedeckt | Lücke, und wo sie stehen müsste |
| --- | --- | --- |
| Fremde Webseite im Browser | Loopback: `Host`-Prüfung, jeder `Origin` fällt heraus, Token nur als Kopfzeile, kein CORS (`src/main/mcp-endpoint/guard.ts:32-34`, `src/shared/mcp/endpoint.ts:68-72`). Remote: `Host` gleich gebundener Adresse, `POST` nur mit eigenem `Origin`, strenge CSP (`src/main/adapters/remote-control/index.ts:121-126`, `:35-36`) | ADR `0054` nennt `Sec-Fetch-Site` und `Content-Type` nur als „neu zu prüfen“, ohne Regel. Es fehlt der Satz „nichts mit Wirkung über `GET`, kein Token in der Adresse“ (P2-3) |
| Anderes Programm desselben Kontos | Bewusst nicht gedeckt (E84). Das Maschinen-Token gilt für `/api/v1` nicht | Der Gerätebestand macht aus lokalem Zugriff einen dauerhaften Zugang aus dem Netz (P1-3). Ein vorher belegter Port bekommt die Bearer-Tokens der Skripte (P1-6c) |
| Gerät im LAN ohne Kopplung | Bindung an eine private Adresse, Token Pflicht, Code einmalig und 30 Minuten. In #358: Ende nach fünf falschen Codes (`PR:src/main/adapters/remote-control/identity.ts:61`, `:133-138`) | In diesem Stand gibt es keine Grenze für Fehlversuche (`identity.ts:116-118`). E149 sagt „begrenzt und protokolliert“ ohne Zahl. „Privat“ heißt nur RFC 1918 (`identity.ts:8-10`), also auch Hotel-WLAN (P2-1) |
| Gestohlenes oder altes Gerät | Entfernen je Gerät; Remote Control ist nach jedem Start aus; E149 kündigt „Widerruf zuerst im Speicher“ an | Lebensdauer und Fristen der Rechte sind nicht entschieden. Es gibt kein „zuletzt benutzt“ und kein Journal der Handlungen. Ein einzelnes Gerät lässt sich nur entfernen, während Remote Control läuft (P2-1, P2-2) |
| Bösartiges Projekt im Ordner | Was Rechte trägt, liegt im Profil (A14, E149, E150). Die Richtlinie des Anbieters kommt aus dem Profil (`src/main/providers/policy.ts:18-30`) | Die Kette Projekt → Agent führt ein Skript aus → Eintrag im Gerätebestand → Zugang aus dem LAN (P1-3). `mcpEndpointPort` und `mcpEndpointAutoStart` nennt app-rahmen/119 nicht als Rechte tragend |

### 2. Was ein Gerät mit nur der Kopplung auslöst

**Der Auftrag in eine freie Terminal-Session ist mittelbar eine Ausführung von Befehlen.** Was die CLI darf, bestimmt allein ihr eigener Berechtigungsmodus; Minimap kennt ihn auf diesem Weg nicht.

Der Weg im heutigen Code: `POST /prompt` prüft nur die Kopplung, nicht den Schalter (`src/main/adapters/remote-control/index.ts:108-118`); `src/main/ipc/routes/remote-terminal.ts:127-129` prüft den Text, `:99-117` schreibt ihn; `src/main/terminal/deliver-prompt.ts:58` fügt ihn ein, `:63` sendet Enter.

Die drei Grenzen, nach dem, was sie wirklich prüfen:

- **Eingabeprüfung** (`remote-terminal.ts:128`): weist nur ab, wenn das erste Zeichen `!`, `/` oder `#` ist oder ein Steuerzeichen vorkommt. Sie schließt direkte Shell- und Slash-Befehle aus, nicht Aufträge in Sprache.
- **Richtlinie des Anbieters** (`src/main/providers/policy.ts:60-61`): sagt, ob der Anbieter dort laufen darf. Der Weg läuft als `terminal`, nicht als `automation`: Eine Regel „keine autonomen Läufe“ (`src/shared/sessions/provider-policy.ts:41`) hält einen Auftrag vom Handy nicht auf.
- **Schreibreservierung** (`src/main/terminal/terminal-ownership.ts:46-50`): schließt einen zweiten automatischen Schreiber aus. Sie ist keine Rechteprüfung.

Der native Weg hat dagegen Grenzen, die Minimap durchsetzt: nur Lesemodus oder das letzte beaufsichtigte Profil (`src/main/ipc/routes/remote-control.ts:30-54`), und Freigaben brauchen den Schalter (`index.ts:103-104`).

### 3. „Nie zwei Schreiber“ (A24)

- **`external` und `minimap-agent` über `/api/v1`:** hält nach Entwurf, über Tor und Register (sessions/71), solange kein Handler neben dem Tor liegt.
- **`device`:** nicht entscheidbar. A24 und E74 kennen den Fall nicht, E148 widerspricht ihrer Fallliste (P1-4).
- **Nicht bestimmt:** Abbruch der HTTP-Verbindung im Aufruf, und manuelle Tasten während eines Auftrags vom Handy (P2-5).
- **Nicht geprüft:** ob `minimap autopilot` als eigener Prozess (E14, bis Schritt 5) und ein Gerät dieselbe Session treffen können.

### 4. Ein Listener für `/mcp/*` und `/api/v1/*`

- `/api/v1` antwortet nur, solange der Endpunkt läuft; der ist ab Werk aus (`src/shared/settings.ts:290`).
- Die drei Schalter der MCP-Server sind ab Werk an (`settings.ts:301`, `:307`, `:314`). Wer den Endpunkt für HTTP startet, öffnet also `/mcp/extensions`, `/mcp/inbox` und `/mcp/minimap`; dafür reicht das Maschinen-Token, das im Klartext auf der Platte und in der Umgebung jedes Terminals liegt (`src/main/mcp-endpoint/endpoint.ts:225-228`).
- Eine Zulassung bedient alles (`endpoint.ts:131`), Stoppen schließt alles (`:148-156`), „Token erneuern“ trennt alle (`:158-167`).
- Was `minimap serve --http` mit öffnet, sagt der Entwurf nicht (P1-5, P1-6).

### 5. Qualitätsanforderungen ohne messbare Grenze

| Grenze | Heute im Code | Im Entwurf | Wo die Zahl hingehört |
| --- | --- | --- | --- |
| Rumpfgröße `/api/v1` | Loopback: keine (`src/main/adapters/mcp-http/http-host.ts:178-202`). Remote: 32 768 Byte (`index.ts:21`) | „eine Grenze“ | ADR `0054`, Ticket 52 |
| Zeitgrenzen | Loopback: keine gesetzt (`http-host.ts:204-210`). Remote: 10 s, 5 s, 5 s, Leerlauf 15 s (`index.ts:171`, `:177`) | keine | A26 oder ADR `0054` |
| Lebenszeichen im Strom | Remote: 5 s (`stream.ts:25`) | keines | ADR `0054` |
| Zahl der Ströme und Verbindungen | Loopback: keine. Remote: 64 gesamt, keine je Gerät (`index.ts:176`) | keine; Puffer für `missed` (Ticket 38) ohne Größe | A26, Ticket 38 |
| Fehlversuche beim Koppeln | Hier: keine. #358: fünf je Einladung | „begrenzt und protokolliert“ (E149), ohne Zahl | ADR `0053` |
| Lebensdauer Gerätetoken | 90 Tage, nur beim Koppeln gesetzt (`identity.ts:125`); beim Lesen ist `until` unbegrenzt (`:61`) | nicht entschieden | E149, ADR `0053` |
| Aufträge und Starts je Gerät und Zeit | keine | keine | E148 |

## Befunde

### P1

**P1-1 · Sicherheit · Auftrag in Terminal-Sessions ohne benannte Folge**

- **Stelle:** E148, A11, ADR `0053` „Folgen“.
- **Folge:** Mit bloßer Kopplung erreicht ein Gerät jede freie Terminal-Session. In einer Session ohne Rückfragen ist das Ausführung im Konto des Nutzers. Davor stehen seit #358 sechs Ziffern, ein selbstsigniertes Zertifikat und ein Token für 90 Tage. A11 nennt nur „Prompts in native Sessions“.
- **Klärt:** ob der Nutzer das so trägt. Wenn ja, als benannte Folge in E148, A11 und ADR `0053`, mit der Aussage, ob ein Auftrag vom Handy als autonom gilt.

**P1-2 · Sicherheit · „Gurt“ gilt nicht für ein Gerät im LAN**

- **Stelle:** E84, A11, A23, E99.
- **Folge:** E84 begründet „Gurt“ damit, dass jeder Prozess im Konto ohnehin alles erreicht. Ein Gerät im Netz ist kein solcher Prozess: Token, Liste und Rechte sind dort die einzige Grenze. Wer 49 als „Gurt“ baut, prüft weniger streng.
- **Klärt:** ein Satz in E148 oder E84 („für `device` ist das Tor eine Sicherheitsgrenze“) und ein Kriterium in 49: jede Operation ohne ihr Recht direkt aufrufen.

**P1-3 · Sicherheit · Gerätebestand als Weg vom Konto ins Netz**

- **Stelle:** E149, agenten-zugriff/45 Kriterium 2, `identity.ts:61-78`.
- **Folge:** Die Datei wird beim Einschalten ungeprüft übernommen. Ein Eintrag mit beiden Rechten und beliebigem `until` gilt. Aus einmaliger lokaler Ausführung, etwa durch ein Skript eines Projekts, wird ein dauerhafter Zugang aus dem LAN. Das überschreitet A11 („ohne Kopplung nur Loopback“).
- **Klärt:** Abgleich gegen das Journal beim Start, fremde Einträge mit strengstem Wert, Obergrenze für `until` beim Lesen. Dasselbe als Wort für `cert.pem` und `key.pem`.

**P1-4 · Zuverlässigkeit · A24 kennt `device` nicht, E148 widerspricht der Fallliste**

- **Stelle:** A24, E74, E148, sessions/71, Ticket 53 Kriterium 4.
- **Folge:** A24 weist „jeden anderen Aufrufer“ mit `session-busy` ab, und nur der Besitzer unterbricht. E148 gibt dem Gerät mit Kopplung „lenken, unterbrechen“. Heute lenkt ein Gerät in einen fremden Lauf (`src/main/ipc/routes/remote-control.ts:99-104`, `:148-150`). #358 verlangt für Unterbrechen ein Recht und für Strg+C im Terminal den Schalter; E148 ist hier lockerer als der Code, nicht „wie heute“. Ticket 53, Kriterium 4 („nur mit dem Schalter“) widerspricht E148.
- **Klärt:** ob Lenken, Unterbrechen und Antworten eine Reservierung brauchen, ob `device` dabei wie `owner` zählt, und ob „unterbrechen“ Strg+C im Terminal einschließt.

**P1-5 · Sicherheit · `minimap serve --http` ist unbestimmt**

- **Stelle:** E150, ADR `0054`, A3.
- **Folge:** Ein Schalter, der Rechte trägt und nur `owner` gehört (A23, E88), geht über ein Argument an. Der Plan verlangt ein interaktives Terminal nur für `token` und `stop`, nicht für `serve`. Offen ist, was geschieht, wenn schon ein Kern läuft, und ob `/mcp/*` ohne Fenster mit aufgeht.
- **Klärt:** in ADR `0054`: gilt nur, wenn dieser Befehl den Kern startet, schaltet nie einen laufenden Kern um, und welche Familien er einhängt.

**P1-6 · Sicherheit und Wartbarkeit · Gekoppelte Schalter ohne Entscheidung**

- **Stelle:** ADR `0054`, „Folgen“; E150.
- **Folge:** (a) Ob `/api/v1` bei `mcpServerMinimap` aus `server-disabled` antwortet wie die Tür (`src/main/app/agent-api-parts.ts:41-43`), und ob das für `device` gilt, ist nicht entschieden. (b) Was Stoppen und „Token erneuern“ mit Aufrufen und Strömen von `/api/v1` tun, steht nicht da. (c) Ist der Port vorher belegt, meldet Minimap nur `port-in-use` (`endpoint.ts:139-141`); Skripte senden ihre Tokens dann an den fremden Prozess.
- **Klärt:** drei Sätze in ADR `0054`, und die Zustände als Wort in den Einstellungen.

**P1-7 · Wartbarkeit · Plan, Tickets und ADRs auf dem alten Stand**

- **Stelle:** Abschnitt „Ein Tor, ein Rechtemodell“ des Plans (die Zeile `device`: E91, Vorgabe `see`, Ordner des Fensters; „je Ordner“ gegen „liest überall“); A2 (Bildschirm fensterprivat gegen `remote.screen`); die Zeile des Schritts 11 in „Reihenfolge“; die Zeile `A9, A24` in der Tabelle der Schritte; Tickets 49 (Kriterien 1 bis 3), 51 (Kriterium 2), 53 (Kriterien 1, 3, 4); ADR `0054`.
- **Folge:** Wer 49 und 53 aus dem Abschnitt baut, baut das Modell vor E148. Kein ADR trägt E148 und E149.
- **Klärt:** die Stellen nachziehen; festlegen, welcher ADR E148 und E149 trägt.

### P2

- **P2-1 · Performance, Sicherheit · Grenzen ohne Zahl.** Die Tabelle zu Frage 5. Kandidaten aus dem Code: 32 768 Byte, 64 Verbindungen, 10 s / 5 s / 15 s, 5 s Lebenszeichen, fünf Fehlversuche, 90 Tage. Für das Loopback-Gesicht fehlt jede.
- **P2-2 · Sicherheit · Kein Protokoll der Handlungen eines Geräts.** Das Journal aus E84 schreibt Erteilungen, nicht Aufrufe. Ein einzelnes Gerät lässt sich nur entfernen, während Remote Control läuft (`src/main/ipc/routes/remote-control.ts:309-312`).
- **P2-3 · Sicherheit · Regeln gegen Browser nur als Merkposten** in ADR `0054`: `Sec-Fetch-Site`, `Content-Type`, `GET` ohne Wirkung, kein Token in der Adresse.
- **P2-4 · Datensicherheit · Umzug des Gerätebestands** aus `~/.minimap-remote/` (E149). Es fehlt, was mit der alten Datei geschieht; bleibt sie, kennt ein älterer Build widerrufene Geräte weiter.
- **P2-5 · Zuverlässigkeit · Zwei unbestimmte Fälle.** Bricht die HTTP-Verbindung im Aufruf ab, ist offen, wann die Reservierung fällt. Während ein Auftrag vom Handy getippt wird, verwirft der Kern Tasten am Fenster ohne Zeichen (`src/shared/sessions/session-access.ts:418`), bis zu dreimal 30 × 150 ms (`src/main/terminal/deliver-prompt.ts:27-28`); A24 sagt „nichts wird still verworfen“.
- **P2-6 · Kompatibilität.** Der Terminal-Auftrag erkennt nur das Aussehen der Claude-Eingabe (`src/shared/rename/prompt-screen.ts:2-6`). `localhost:<Port>` ist als `Host` erlaubt, gebunden wird nur `127.0.0.1` (`src/shared/mcp/endpoint.ts:8`, `:71`). Ticket 52 nennt keine Kriterien je System, wie A26 sie verlangt.

## Geprüft

- **Plan:** E4, E13 bis E24, E42, E71, E74, E80, E84, E85, E87, E91, E92, E95, E99, E100, E105, E143, E148 bis E150; A1 bis A28; die Abschnitte „Operationskatalog und Tor“, „Ein Tor, ein Rechtemodell“, „Prozess und Headless“, „ADRs“, „Reihenfolge“, „Gates“.
- **ADRs:** `0054` ganz, `0024` Nachtrag vom 18.12., `0053` aus #358 ganz.
- **Erhebungen:** `f-http.md` ganz, `i-ueberschneidung-prs.md` Abschnitt „#358“.
- **Tickets:** agenten-zugriff/49, 51, 52, 53 ganz; die Kriterien von 38 und 45; sessions/71.
- **Code in diesem Stand:** `src/main/adapters/remote-control/` (`index.ts`, `identity.ts`, `stream.ts`), `src/main/ipc/routes/remote-terminal.ts`, `remote-control.ts`, `start-native.ts`, `src/main/terminal/deliver-prompt.ts`, `terminal-ownership.ts`, `src/main/providers/policy.ts`, `src/main/mcp-endpoint/guard.ts`, `switch.ts`, `endpoint.ts` (Zeilen 100 bis 250), `src/main/adapters/mcp-http/http-host.ts`, `src/shared/mcp/endpoint.ts`, `src/shared/settings.ts` (Zeilen 286 bis 316), `docs/remote-control.md`.
- **#358:** `src/main/adapters/remote-control/index.ts` und `stream.ts` ganz, `identity.ts` ab Zeile 55; `src/main/remote-control/terminal.ts` und `native-chat.ts` ganz; `session-start.ts` Zeilen 30 bis 175; `shares.ts`.

## Nicht gelesen

- Die Handyseite von #358 (`src/renderer/src/phone/`), `src/shared/remote/`, die übrigen Dateien unter `src/main/remote-control/`, alle Tests.
- Pull Request #351: Was er an `http-host.ts`, den Aufrufern und den Servern `extensions` und `inbox` ändert, ist nicht geprüft.
- `src/main/agent-api/` (Tor, Register), `src/shared/agent-api/`, die lokale Tür; Aussagen dazu stammen aus der Erhebung.
- **Nicht ausgeführt:** wie die CLI einen Auftrag mit führendem Leerraum oder mehreren Zeilen behandelt; das Verhalten von Browsern; jede Zeit und Last.
