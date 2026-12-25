# Einordnung F: HTTP als Gesicht und Remote Control auf dem Katalog

Zuarbeit für agenten-zugriff/51 (Schritt 11 des Plans `.scratch/architecture/specs/zielarchitektur.md`). Teil 1 bis 4 sind Fakten aus dem Code, Teil 5 bis 9 sind ein **Vorschlag**, über den ein Mensch entscheidet. Teil 11 bis 18 führen die Erhebung nach den Entscheidungen E148 bis E150 und E167 bis E171 und nach der ersten Prüfung nach. Teil 19 führt sie nach der zweiten Prüfung und nach E195 bis E208 nach; Teil 13 ist dabei neu gefasst, und die Teile 6.1, 6.2, 11 und 14 bis 17 tragen je einen Nachtrag vom 25. Dezember 2026.

- Stand: Worktree `feature-zielarchitektur-umbau-tickets`, Commit `8b1e8e39f`. Fundstellen als `Datei:Zeile` in diesem Stand.
- PR #351 (`origin/feature/ein-server-minimap`, `3e7f36104`) ist nur an zwei Dateien angesehen (Teil 3).
- Was nicht gelesen ist, steht in Teil 10.
- Nachgeführt am 25. Dezember 2026 auf `ecd6c7411` (dieser Branch enthält `main` mit Pull Request #358). Fundstellen der Nachträge vom 25. Dezember ohne Vorsatz meinen diesen Stand; `PR351:` meint `origin/feature/ein-server-minimap` (`256db9c39`).
- Nachgeführt am 24. Dezember 2026 auf `f0bb7a073`. Teil 1 bis 10 stehen, wie sie waren; was davon überholt ist, nennt Teil 11. Fundstellen mit `PR:` meinen Pull Request #358 (`origin/feature/remote-control-ausbauen`, `484a08d3a`).

## Kurzfassung

1. Remote Control ruft heute nichts durch das Tor. Es ist ein eigener HTTPS-Server im privaten Netz (Port 47831) mit sechs fachlichen Routen, einem eigenen Gerätebestand unter `~/.minimap-remote/` und eigenen Prüfungen.
2. Der Plan beschreibt den Ist-Stand an drei Stellen anders, als der Code ist. Jede braucht eine Entscheidung:
   - `/prompt` schreibt auch in eine **Terminal-Session**, und zwar ohne den Schalter je Gerät. E92 sagt „nur mit `control`, wie heute“.
   - Das Gerät liest den **Bildschirm** eines Terminals. E100 nennt den Bildschirm fensterprivat.
   - Es gibt keine Route, die eine Session **startet** oder einen nativen Lauf **unterbricht**. `sessions.start` und `sessions.interrupt` wären neue Rechte für ein Gerät, keine Abbildung.
3. Für HTTP auf Loopback ist fast alles da: der Listener auf `127.0.0.1:47615` mit Prüfung von `Host` und `Origin`, die Erkennung des Aufrufers aus Client-Token oder Token je Session, die Hülle der Tür. Es fehlen die Pfadfamilie, die Ströme (agenten-zugriff/38) und der Schalter.
4. Empfehlung in einem Satz: **ein** HTTP-Gesicht als reine Funktion (`Anfrage → Tor → Antwort`), eingehängt an zwei Listenern: am bestehenden Loopback-Endpunkt mit Client-Token und am Remote-Control-Server mit Gerätetoken und fester Liste.

## 1. Remote Control heute

### 1.1 Server und Netz

| Punkt | Ist | Fundstelle |
| --- | --- | --- |
| Protokoll | HTTPS, `minVersion: 'TLSv1.2'`; Fristen 10 s Anfrage, 5 s Kopfzeilen, 5 s Handschlag; Leerlauf 15 s | `src/main/adapters/remote-control/index.ts:170-177` |
| Port | 47831, fest | `index.ts:156` |
| Bindung | genau **eine** private IPv4-Adresse des Rechners, nie `0.0.0.0` | `index.ts:187`, `identity.ts:12-25` |
| „Privat“ | nur `10.`, `192.168.`, `172.16–31.`; kein IPv6, kein `100.64/10`, kein Link-Local; virtuelle Adapter zuletzt | `identity.ts:8-10`, `identity.ts:19-22` |
| Zertifikat | eigenes `cert.pem` und `key.pem` in `~/.minimap-remote/`, sonst selbstsigniert (RSA 2048, SAN mit der IP) in `local.pem`, Datei 0600; Gültigkeit 365 Tage (Vorgabe von `selfsigned`) | `identity.ts:27-57` |
| Absender | `remoteAddress` muss `127.0.0.1` oder privat sein | `index.ts:122-123` |
| `Host` | muss genau `<gebundene IP>:<Port>` sein; das schließt DNS-Rebinding aus | `index.ts:124`, `index.ts:137` |
| `Origin` | **nur bei POST** geprüft: genau `https://<IP>:<Port>` | `index.ts:125` |
| CORS | kein `Access-Control-*`, nirgends | `index.ts:28-40` |
| Kopfzeilen der Antwort | `Cache-Control: no-store`, `nosniff`, `Referrer-Policy: no-referrer`, strenge CSP (`default-src 'none'`, `connect-src 'self'`, `frame-ancestors 'none'`) | `index.ts:30-37` |
| Grenzen | Rumpf höchstens 32 768 Byte mit `Content-Length`; 64 Verbindungen | `index.ts:19-21`, `index.ts:176` |
| Einschalten | nur aus dem Fenster, je Lauf der App neu; der Zustand liegt im Speicher (`slot`), nicht in den Einstellungen | `src/main/ipc/routes/remote-control.ts:292-345`, `src/shared/contract/native.ts:120-123`, `src/renderer/src/components/sessions/RemoteControl.vue:42` (Abfrage des Stands: `:25`) |
| Zweiter Einstieg | Paketprobe `--test-remote-control`: ein eigenes kleines Fenster, das `RemoteChat` selbst erfüllt (eine Testsession, kein Projekt) und `remoteHost` ruft | `src/main/index.ts:35-36`, `src/main/app/test-remote-control.ts:9-45` |
| Ohne Fenster | nicht verdrahtet (`headless.ts` nennt weder Remote Control noch Tür noch Endpunkt) | `src/main/app/headless.ts` (Suche ohne Treffer) |

### 1.2 Routen

Jede Anfrage geht zuerst durch `trusted()` und `chat.current()` (`index.ts:138`), sonst 403.

| Route | Was sie tut | Ruf in den Kern | Anmeldung | Fenster nötig |
| --- | --- | --- | --- | --- |
| `HEAD /health` | Selbsttest vor dem QR-Code | – | keine | nein |
| `GET /`, `/phone.js`, `/manifest.webmanifest`, `/worker.js`, `/icon-192.png`, `/icon-512.png` | Seite, Skript, PWA-Teile | – | keine | nein |
| `POST /pair` | tauscht den Einmalcode gegen ein Gerätetoken (Klartext als `text/plain`) | `devices.exchange` (`identity.ts:116-129`) | Einmalcode als `Bearer` | nein |
| `GET /sessions` | Liste aller sichtbaren Sessions aller offenen Projekte | `chat.list()` → `sessions.overview.list(root)` und `list.environmentList(root)` (`remote-control.ts:211-229`) | Gerätetoken | **ja**: nur Umgebungen mit offener Seite (`remote-control.ts:178`) |
| `GET /chat/<id>` (nativ) | Status, letzte 12 Beiträge (4 000 / 16 000 Zeichen), `sequence`, `writable`, offene Anfragen | `nativeAccess.read` (`remote-control.ts:106-117`) | Gerätetoken; `requests` nur mit Schalter (`index.ts:88`) | ja (über `live()`) |
| `GET /chat/<id>` (Terminal) | **Bildschirm** mit Schreibmarke, sonst die letzten Nachrichten | `connection.screen()` (`remote-terminal.ts:52-61`) | Gerätetoken, **ohne** Schalter | ja: das Fenster muss das Terminal besitzen (`remote-terminal.ts:37-44`) |
| `GET /events/` und `/events/<id>` | SSE, meldet nur „geändert“ | `item.subscribe`, `terminals.observeOutput`, `overview.onChanged`, `list.onListed` (`remote-control.ts:257-276`) | Gerätetoken; endet, wenn Token oder Schalter sich ändern (`index.ts:79-80`) | ja |
| `POST /prompt` (nativ, frei) | neuer Lauf in einer **bestehenden** nativen Session | `startNative(item, …)` (`remote-control.ts:151-164`) | Gerätetoken, **kein** Schalter (`index.ts:108-118`) | ja |
| `POST /prompt` (nativ, läuft) | Nachricht in den laufenden Lauf | `item.steer({ sessionId, runId, text })` (`remote-control.ts:150`) | Gerätetoken, kein Schalter | ja |
| `POST /prompt` (Terminal) | Text in die leere Eingabe von Claude Code, mit Prüfung vor Enter | `deliverPrompt` → `connection.write` (`remote-terminal.ts:99-130`) | Gerätetoken, **kein** Schalter | ja |
| `POST /action` `approve`, `deny`, `reply` | Freigabe oder Antwort auf eine Rückfrage | `item.answer(…)` (`remote-control.ts:118-141`) | Gerätetoken **und** Schalter, sonst 403 (`index.ts:103-104`) | ja |
| `POST /action` `key`, `type` | Taste oder Text in ein Terminal | `connection.write(keys[…])`, `bracketedPaste` (`remote-terminal.ts:106`, `122-126`) | Gerätetoken und Schalter | ja |

Dazu:

- **Kein Start, kein Abbruch nativ.** `startNative` startet einen Lauf in einer vorhandenen Session (`src/main/ipc/routes/start-native.ts:8-41`), keine neue Session. Abbrechen geht nur als Taste `interrupt` (Strg+C) in einem Terminal, mit Schalter.
- **Vorbedingung `sequence`.** `/prompt` und `/action` tragen die zuletzt gelesene Fassung; passt sie nicht mehr, antwortet der Server 409 (`remote-control.ts:73-83`, `144-147`; `remote-terminal.ts:63-97`).
- **Regel für Optionen.** Das Gerät wählt nie Modell oder Profil. Der erste Auftrag und der erste nach einem unbeaufsichtigten Profil laufen im Lesemodus, sonst gelten Modell, Aufwand und Profil des letzten Laufs (`remote-control.ts:30-54`).
- **Kennungen.** Das Handy sieht je Session eine zufällige UUID, die nur für die Dauer der Freigabe gilt (`remote-control.ts:196-201`), nie die Kennung des Anbieters.
- **Schreibschutz.** Im Terminal reserviert `terminals.beginPrompt` / `endPrompt` (`remote-terminal.ts:101`, `119`); nativ entscheidet `writable()` (`remote-control.ts:99-104`). Ein Register dafür an einer Stelle gibt es nicht.

### 1.3 Kopplung und Gerätetoken (`identity.ts`)

| Punkt | Ist | Fundstelle |
| --- | --- | --- |
| Einmalcode | 16 Zufallsbytes als Hex (128 Bit), 30 Minuten, einmal verwendbar; entsteht beim Start, wenn kein Gerät gekoppelt ist, sonst über „Weiteres Gerät koppeln“ | `identity.ts:84-88`, `118` |
| Weg des Codes | QR-Code mit `https://<IP>:47831/#<Code>`; die Seite liest das Fragment und löscht es aus der Adresse | `RemotePanel.vue:16`, `page.ts:206-208` |
| Vergleich des Codes | `input !== invitation()`, nicht in fester Zeit | `identity.ts:117` |
| Versuche | **keine Grenze**, kein Zähler, kein Protokoll | `index.ts:69-74` |
| Gerätetoken | 32 Zufallsbytes als Hex (64 Zeichen); der Server hält nur `sha256` | `identity.ts:119-125` |
| Ablage am Rechner | `~/.minimap-remote/<sha256('minimap-app:' + Profil)>.json`, 0600, Liste aus `{ id, name, control, hash, until }` | `identity.ts:62-72`, `remote-control.ts:251` |
| Ablage am Handy | `localStorage` unter `minimap-<scope>` | `page.ts:178`, `191` |
| Ablauf | 90 Tage ab Kopplung, fest; keine Verlängerung, kein „zuletzt benutzt“ | `identity.ts:125`, `81` |
| Höchstzahl | 16 aktive Geräte | `identity.ts:117` |
| Schalter | `control: false` bei der Kopplung; das Fenster setzt ihn je Gerät; er gilt ohne Frist bis zum Ablauf des Tokens | `identity.ts:123`, `130-136` |
| Widerruf | je Gerät (`manage(id)`), alle (`forget()`), Pause (Server aus, Kopplungen bleiben) | `identity.ts:130-140`, `remote-control.ts:316-326` |
| Reihenfolge beim Widerruf | **erst die Datei, dann der Speicher** (`phones = next` nach dem Schreiben). Scheitert das Schreiben, gilt das Gerät in diesem Lauf weiter | `identity.ts:90-103` |
| Bindung | an das Profil, an **keinen** Ordner: alle offenen Projekte | `docs/remote-control.md:3` |
| Erkennung am Server | `Authorization: Bearer <32–64 Hex>` | `index.ts:141` |

### 1.4 Ströme zum Gerät

- **SSE von Hand**, ohne Daten: `data: changed` nach 120 ms Bündelung, alle 5 s ein Kommentar als Lebenszeichen; bei jedem Senden prüft der Strom Token und Schalter neu (`stream.ts:5-32`).
- Die Seite liest den Strom **nicht** mit `EventSource` (das kann keine `Authorization`-Kopfzeile), sondern mit `fetch` und einem eigenen Leser (`phone-controls.ts:46-74`).
- Nach jeder Meldung holt die Seite den Stand neu (`/sessions` oder `/chat/<id>`), dazu alle 15 s, ohne Strom alle 2,5 s (`page.ts:131-177`).
- Kein WebSocket.

## 2. MCP über HTTP heute

| Punkt | Ist | Fundstelle |
| --- | --- | --- |
| Adresse | `127.0.0.1`, exklusiv gebunden; Port 47615, einstellbar 1024–65535 | `src/shared/mcp/endpoint.ts:8-12`, `src/main/adapters/mcp-http/http-host.ts:89` |
| Schalter | Endpunkt ab Werk aus (`mcpEndpointAutoStart: false`), Start von Hand oder mit der App; je Server ein Schalter (`mcpServerMinimap` ab Werk an) | `src/shared/settings.ts:290-314`, `src/main/mcp-endpoint/switch.ts:24-46` |
| Pfade | `/mcp/extensions`, `/mcp/inbox`, `/mcp/minimap`; der Pfad muss **genau** passen | `endpoint.ts:32-36`, `78-81` |
| Prüfung je Anfrage | 1. `Host` ist `127.0.0.1:<Port>` oder `localhost:<Port>`; 2. **jeder** `Origin` wird abgewiesen; 3. Maschinen-Token als `Bearer`, Vergleich über `sha256` und `timingSafeEqual`; 4. Pfad | `src/main/mcp-endpoint/guard.ts:18-39`, `endpoint.ts:68-72` |
| Maschinen-Token | `mm_` + 32 Bytes base64url; **Klartext** in einer Datei 0600 in den Nutzerdaten; steht als `MINIMAP_MCP_TOKEN` in der Umgebung jedes Terminals und jeder Session | `src/main/mcp-endpoint/endpoint.ts:28`, `110-121`, `225-228`; `src/main/adapters/mcp-http/token-file.ts` |
| Aufrufer | Das Maschinen-Token ergibt **nie** einen Aufrufer. Dazu kommt `X-Minimap-Agent` (Token je Session → `minimap-agent`) oder `X-Minimap-Client` (Client-Token → `external`); das Token je Session hat Vorrang | `http-host.ts:128-137`, `src/main/agent-api/callers.ts:47-63` |
| Ordner | kommt aus dem Token; `X-Minimap-Folder` ändert ihn nicht | `callers.ts:10-11` |
| Tor | `minimapMcpServer.call` → `gate.answer({ operation, caller, input })` | `src/main/agent-api/mcp-server.ts:27-36` |
| Abweisung | Status und `{ reason }`, nie ein CORS-Header | `http-host.ts:70-73`, `endpoint.ts:50-56` |
| Transport | je MCP-Sitzung ein `StreamableHTTPServerTransport` des SDK; `handle()` gibt nach `admit` **alles** an das SDK | `http-host.ts:155`, `178-202` |
| Leerlauf | Sitzung endet nach 30 Minuten ohne Anfrage und Strom | `endpoint.ts:18` |

Was das für ein HTTP-Gesicht heißt: `admit` und der Port `McpHttpHost` kennen nur MCP-Server (`McpAdmission = { server, handler }`, `src/main/ports/mcp-endpoint.ts:103`). Eine zweite Pfadfamilie am selben Listener ändert Port, Prüfung und Adapter.

## 3. Die lokale Tür

| Punkt | Ist | Fundstelle |
| --- | --- | --- |
| Transport | Windows: benannte Pipe `\\.\pipe\minimap-agent-api-<uuid>` mit Zugriffsliste nur für das eigene Konto (das Verbot für NETWORK nennt ADR `0024`, Zeile 125; `pipe-access.ts` ist nicht gelesen); macOS, Linux: Socket 0600 in einem Ordner 0700 | `src/main/adapters/agent-api-door/host.ts:5-10`, `74-77` |
| Adresse finden | Datei `agent-api/door.json` (0600) in den Nutzerdaten oder `MINIMAP_AGENT_DOOR` | `src/shared/agent-api/door-frames.ts:19`, `src/main/adapters/agent-api-door/client.ts:95-102` |
| Rahmen | je Zeile ein JSON, je Anfrage eine Zeile Antwort; höchstens 8 MiB je Zeile | `src/main/adapters/pipe-lines.ts:1-4`, `door-frames.ts:22` |
| Anfrage | `{ apiVersion, operation, input, tokens: { agent?, client? }, folder? }` | `door-frames.ts:39-45` |
| Antwort | `{ apiVersion, ok: true, result, text?, images? }` oder `{ apiVersion, ok: false, reason }` | `door-frames.ts:65-75` |
| Fassung | andere Hauptnummer → `api-version-mismatch`, vor allem anderen | `door-frames.ts:54-60` |
| Ablauf | Rahmen lesen → Aufrufer aus den Tokens (`callerOfTokens`, Weg `cli`) → `gate.answer` → `doorReplyOf` | `src/main/agent-api/door.ts:24-35`, `src/main/app/agent-door-parts.ts:48-51` |
| CLI | liest Tokens aus der Umgebung, baut `doorRequest`, eine Verbindung je Aufruf, 30 s Frist; `--json` gibt nur die Hülle aus; Exitcode aus der Klasse des Grundes | `src/main/app/minimap-cli.ts:84-94`, `client.ts:19`, `60-85`, `src/shared/agent-api/define-operation.ts:53-63` |
| Schalter | `mcpServerMinimap` aus → jede Antwort der Tür ist `server-disabled` | `src/main/app/agent-api-parts.ts:41-43` |
| Ströme | **gibt es nicht**: eine Zeile hin, eine zurück. PR #351 bringt einen Rahmen `list` mit Warten (`known`), `detail?` in der Hülle und ein Abbruchsignal, aber keinen Strom; den bringt agenten-zugriff/38 | PR #351: `door-frames.ts`, `door.ts` |

**Was ein HTTP-Gesicht wiederverwenden kann, ohne Änderung:**

- `callerOfTokens(parts, { agentToken, clientToken }, connection)` (`callers.ts:47-63`): derselbe Aufrufer wie an Tür und MCP.
- `gate.answer(…)` und `doorReplyOf(answer)` (`door-frames.ts:98-109`): dieselbe Hülle, dieselbe Obergrenze `reply-too-large`.
- `reasonClass` (`define-operation.ts:56-63`): heute Exitcode, für HTTP der Status.
- `hostAllowed` und die Regel „jeder `Origin` fällt heraus“ (`guard.ts:31-34`).
- Die Rahmen des Stroms aus agenten-zugriff/38 (Momentaufnahme mit `seq`, Änderungen, `missed`), sobald es sie gibt.

Nicht wiederverwendbar ist der Zeilen-Transport selbst (`pipe-lines.ts`): Er ist an `node:net` gebunden.

## 4. Tokens

| | Client-Token | Token je Session | Maschinen-Token | Gerätetoken |
| --- | --- | --- | --- | --- |
| Form | `mmc_` + 43 Zeichen base64url | `mma_` + 43 Zeichen | `mm_` + 43 Zeichen | 64 Hex-Zeichen |
| Fundstelle | `src/shared/agent-api/caller-tokens.ts:27-42` | ebenda | `src/shared/mcp/endpoint.ts:24` | `identity.ts:119` |
| Gespeichert | nur `sha256` (hex) in `agent-api/clients.json`, 0600, mit `clientId`, `name`, `environment`, `hint`, `createdAt` | nur `sha256` im Speicher des Hauptprozesses, nie auf der Platte | **Klartext** in einer Datei 0600 | nur `sha256` in `~/.minimap-remote/` |
| Fundstelle | `src/main/ports/client-tokens.ts:11-22`, `src/main/app/agent-api-host-parts.ts:36` | `src/main/agent-api/callers-session-tokens.ts:42-59` | `token-file.ts` | `identity.ts:62-72` |
| Bindung | ein Ordner (`environment`), fest seit dem Anlegen | Agent, Session, innerste offene Umgebung des Startordners | keine; ergibt allein keinen Aufrufer | Profil, kein Ordner |
| Ende | Widerruf: **zuerst im Speicher**, dann die Datei, dann endet jeder Zugriff (`endAllOf`) | mit dem Prozess der Session; ein neues Token derselben Session beendet das alte; beendete bleiben als `access-revoked` erkennbar (4 096 Stück) | „Token erneuern“ trennt alle Verbindungen | 90 Tage oder Widerruf |
| Fundstelle | `callers-client-tokens.ts:106-113` | `callers-session-tokens.ts:39-66`, `src/main/mcp-endpoint/environment.ts:58-108` | `endpoint.ts:158-168` | `identity.ts:125-140` |
| Vergleich | `timingSafeEqual` über die Hashes | Suche in einer Map über den Hash | `timingSafeEqual` über die Hashes | `===` über die Hashes |
| Anlegen | heute nur eine Route des Fensters; agenten-zugriff/35 bringt `minimap token create` (höchstens `see`, E85) | Minimap beim Start einer Session | beim ersten Start des Endpunkts | `/pair` mit Einmalcode |

Die Stufe hängt nie am Token: Sie kommt aus dem Register (`src/main/agent-api/access-register.ts`, Fristen `15m`, `1h`, `app`) oder aus `agentApiAccess`. `Caller` kennt heute zwei Arten mit je **einem** Ordner (`src/shared/agent-api/caller.ts:31-33`); `accessFor` verlangt, dass Ordner des Aufrufers und Ordner des Ziels gleich sind (`src/shared/agent-api/access.ts:126`).

## 5. Vorschlag: HTTP auf Loopback

> Alles ab hier ist ein Vorschlag. Was der Nutzer davon angenommen und was er anders entschieden hat, steht in Teil 11.

### 5.1 Ein Listener oder zwei

| | Routen am bestehenden Endpunkt (47615) | Eigener Server |
| --- | --- | --- |
| Dafür | Ein Port, eine Prüfung von `Host` und `Origin` (`guard.ts`), ein Zustand mit Wort in den Einstellungen, eine Stelle im Nachtrag zu ADR `0024`. `MINIMAP_MCP_PORT` steht schon in jeder Session. `mountWhileOn` schaltet eine Familie über eine Einstellung (`switch.ts:24-46`). | Der Adapter bleibt, wie er ist: `handle()` reicht heute alles an das MCP-SDK (`http-host.ts:178-202`). Kein Umbau von `McpAdmission`. |
| Dagegen | Port und Adapter heißen und denken MCP: `admit` gibt `{ server, handler }` zurück, `serverOfPath` kennt nur drei Pfade. Das wird ein Umbau des Ports, nicht nur eine Zeile. Das Maschinen-Token ist heute Pflicht vor jedem Pfad. | Zweiter Port, zweiter Schalter, zweite Kopie der Prüfungen, zweiter Zustand in der Oberfläche; zwei Stellen, an denen ein fremdes Programm den Port vorher belegen kann. |

**Empfehlung:** ein Loopback-Listener mit zwei Pfadfamilien, `/mcp/*` und `/api/v1/*`. Der Kern prüft `Host` und `Origin` einmal für beide und danach je Familie die Anmeldung. Der Port `McpHttpHost` wird zu einem Host mit Familien; der MCP-Teil bleibt dahinter unverändert.

### 5.2 Das Gesicht als reine Funktion

Ein Modul `src/shared/agent-api/http-face.ts` (rein, wie `cli-face.ts` und `mcp-face.ts`):

- liest Methode, Pfad und Rumpf zu `{ operation, input }` oder einem Grund,
- bildet eine Antwort des Tors auf Status und Rumpf ab (`doorReplyOf`, `reasonClass`),
- kennt keinen Listener und kein Token.

Der Listener gibt ihm den erkannten Aufrufer. So trägt **dieselbe** Funktion Loopback (Client-Token) und Remote Control (Gerätetoken, Teil 6).

### 5.3 Pfade

| Zweck | Anfrage | Antwort |
| --- | --- | --- |
| Aufruf | `POST /api/v1/call/<bereich>.<verb>`, Rumpf: die Eingabe als JSON-Objekt | die Hülle `{ apiVersion, ok, result \| reason, detail? }`, dazu `text` und `images` wie an der Tür |
| Katalog | `GET /api/v1/catalog` und `GET /api/v1/catalog/<id>` | dieselbe Hülle; **kein eigener Handler**, sondern `catalog.list` und `catalog.describe` (agenten-zugriff/39) durch das Tor |
| Strom | `POST /api/v1/stream/<bereich>.<verb>`, Rumpf: Eingabe, darin `since` für die Wiedergabe | fortlaufend, eine Zeile JSON je Rahmen (5.5) |

- `v1` ist die Hauptnummer von `AGENT_API_VERSION`. Eine andere Hauptnummer im Pfad antwortet `api-version-mismatch`, wie an der Tür.
- Alles mit Wirkung ist `POST`. Kein Token, keine Eingabe in der Abfragezeile.
- Status aus der Klasse des Grundes, der Rumpf ist immer die Hülle: `ok` 200, `input` 400, `no-caller` 401, übrige `access` 403, `absent` 404, `conflict` 409, `app` 503, `other` 500. So arbeitet `curl --fail`, und wer nur den Rumpf liest, sieht dasselbe wie mit `minimap … --json` (Kriterium 1 von agenten-zugriff/52).

### 5.4 Anmeldung

- `Authorization: Bearer <mmc_…>` ergibt `external`, `Bearer <mma_…>` ergibt `minimap-agent`; die Vorsilbe entscheidet, erkannt wird mit `callerOfTokens`.
- **Kein Maschinen-Token** für `/api/v1`. Es liegt im Klartext auf der Platte und in der Umgebung jeder Session und ergibt nie einen Aufrufer; neben einem Client-Token (256 Bit, nur als Hash gespeichert, je Ordner) schützt es nichts zusätzlich. Für `/mcp/*` bleibt es, wie es ist.
- Reihenfolge wie in `guard.ts`: `Host`, `Origin`, Token, dann der Pfad. Wer kein gültiges Token hat, erfährt nicht, welche Pfade es gibt.
- Tokenverwaltung, `stop` und die Rückfrage zur Stufe gehen **nie** über HTTP (agenten-zugriff/35, Kriterium 4).
- `owner` und `device` kann dieser Listener nicht erzeugen.

### 5.5 Form der Ströme

**Empfehlung: zeilenweises JSON** (`application/x-ndjson`), je Zeile ein Rahmen aus agenten-zugriff/38.

- Die Tür spricht schon Zeilen-JSON (`pipe-lines.ts`), und 38 verlangt für die CLI „mit `--json` zeilenweise“. Mit derselben Form gilt „dieselbe Hülle wie die CLI“ auch für Ströme, und es gibt eine Beschreibung der Rahmen statt zweier.
- SSE bringt hier keinen Vorteil: `EventSource` kann keine `Authorization`-Kopfzeile setzen. Die Handyseite liest ihren Strom deshalb schon heute mit `fetch` und eigenem Leser (`phone-controls.ts:46-74`); für sie ist ein Zeilen-Leser kleiner als der SSE-Leser.
- Für Skripte: `curl -N … | jq -c`.
- Nötig über 38 hinaus: ein Rahmen als Lebenszeichen (heute der SSE-Kommentar alle 5 s, `stream.ts:25`), weil der Remote-Server Verbindungen nach 15 s Leerlauf schließt (`index.ts:177`).
- Das Tor beendet den Strom mit einem geschlossenen Grund als letzter Zeile, wenn Erteilung, Token oder Schalter enden (38, Kriterium 4).
- Der heutige Strom von Remote Control trägt absichtlich keine Daten (`stream.ts:4`). Mit Strömen des Katalogs fließen Daten im Strom; die Prüfung „noch berechtigt“ muss darum je Rahmen im Tor liegen, nicht in der Seite.

### 5.6 Schalter und Vorgabe

- Eine Einstellung für die Familie `/api/v1`, **ab Werk aus**, mit dem Merkmal „trägt Rechte“ (app-rahmen/119). Der Endpunkt selbst bleibt ab Werk aus (`mcpEndpointAutoStart`).
- **Ein Listener koppelt die Schalter.** `/api/v1` antwortet nur, solange der Endpunkt läuft. Wer ihn für HTTP startet, öffnet damit auch `/mcp/*` für jeden Server, dessen Schalter an ist; `mcpServerMinimap` ist ab Werk an (`settings.ts:314`). Das ist der Preis der Empfehlung aus 5.1.
- Ist `mcpServerMinimap` aus, antwortet heute die Tür `server-disabled` (`gateWhileOn`, `agent-api-parts.ts:41-43`). Ob das auch für `/api/v1` und für ein Gerät gelten soll, ist Frage 18. Vorschlag: für `/api/v1` ja (derselbe Kreis von Aufrufern wie CLI und MCP), für `device` und `owner` nein; sie rufen das Tor ohne diese Hülle, sonst schaltet der MCP-Schalter das Handy ab.
- Ohne Fenster: `minimap serve --http` schaltet die Familie für diesen Lauf ein, ohne die Einstellung zu schreiben. Das ist eine Handlung am Terminal im Sinn von A3.

### 5.7 Prüfungen

| Prüfung | Stand |
| --- | --- |
| Bindung nur an `127.0.0.1`, exklusiv | da (`http-host.ts:89`) |
| `::1` | nicht bedient; Vorschlag: so lassen und in Beispielen `127.0.0.1` schreiben |
| `Host` gegen DNS-Rebinding | da (`hostAllowed`) |
| Jeder `Origin` fällt heraus | da für `/mcp`, für `/api/v1` übernehmen |
| `Sec-Fetch-Site` vorhanden → abweisen | **fehlt**; ein Browser schickt bei einem einfachen `GET` ohne CORS keinen `Origin` |
| `POST` nur mit `Content-Type: application/json` | in Minimaps eigenem Code am Loopback-Endpunkt nicht geprüft (was der Transport des MCP-SDK prüft, ist nicht gelesen); Remote Control hat es (`index.ts:110`) |
| Kein `OPTIONS`, kein CORS-Header | da |
| Grenze für den Rumpf | fehlt für `/api/v1`; die Tür hat 8 MiB, Remote Control 32 KiB |
| Token vor Pfad | da |
| Token nie in Protokoll und Überwachung | für `/mcp` da (`ports/mcp-endpoint.ts:57-58`), für `/api/v1` als Kriterium |

## 6. Vorschlag: Remote Control auf dem Katalog

### 6.1 Aufbau

> **Nachtrag vom 25. Dezember 2026: in drei Punkten überholt.** Der Server im LAN trägt kein `/api/v1`, und die Adressen der Handyseite entfallen nicht (E149; Teil 11). Die Wege hinter dem Adapter liegen seit Pull Request #358 unter `src/main/remote-control/`; die Zeilen dieses Abschnitts meinen den Stand davor. Die Verwaltung der Geräte im Fenster (`native.remote`) wird je Befehl eine Operation mit dem Merkmal „nur der Mensch“ (sessions/91, Kriterium 6), ist also nicht „keine Operation“. `/pair`, `/health` und die Seite sind benannte Ausnahmen von A3 (E206); die Liste in agenten-zugriff/50, Kriterium 2, nennt sie.

- Der Server bleibt: HTTPS auf der privaten Adresse, Port 47831, mit `trusted()`, Zertifikat, Seite, `/pair` und `/health`.
- Neu daran: dieselbe Pfadfamilie `/api/v1/call/…` und `/api/v1/stream/…` über das Gesicht aus 5.2, mit `Bearer <Gerätetoken>` → Aufrufer `device`.
- Die Pfade `/sessions`, `/chat`, `/prompt`, `/action`, `/events` **entfallen** (Plan, Zeile 311). Eine Übergangsschicht braucht es nicht: Seite und Server kommen aus demselben Build, mit `no-store` und ohne Cache im Service Worker (`install.ts:12-18`).
- Der Port `RemoteChat` (`src/main/ports/remote-control.ts:23-31`) und `directory()` in `remote-control.ts` entfallen mit ihnen.
- Die Paketprobe `--test-remote-control` erfüllt heute `RemoteChat` selbst. Fällt der Port weg, braucht sie einen Ersatz: einen kleinen Katalog mit einer Test-Operation hinter demselben Gesicht, oder sie prüft nur noch `/health`, Kopplung und Seite.
- `/pair`, `/health`, die Seite und die Verwaltung der Geräte im Fenster (`native.remote`) sind **keine** Operationen. Sie gehören in die Liste der Ausnahmen von agenten-zugriff/50 und, soweit sie etwas erteilen, ins Journal (agenten-zugriff/45).
- LAN-Listener nimmt nur Gerätetokens an, nie ein Client-Token; Client-Tokens gelten nur auf Loopback.

### 6.2 Heutige Route → Operation

> **Nachtrag vom 25. Dezember 2026: überholt.** Die geltende Abbildung je Adresse steht in Teil 13. Überholt sind hier: die Zeile `native.remote` („bleibt fensterprivat“; sie wird je Befehl eine Operation nur für den Menschen, sessions/91), die zwei Zeilen „neu für ein Gerät“ (E148, E168), die Zeile `POST /pair` („Ausnahme mit Eintrag im Journal“; jetzt E206) und der Verweis auf „alle Ordner des Geräts“ (E199).

| Heute | Ruf im Kern | Künftig | Anmerkung |
| --- | --- | --- | --- |
| `GET /sessions` | `overview.list`, `environmentList` | `sessions.list` | Filter „nicht archiviert, nicht beendet“ als Eingabe; über alle Ordner des Geräts (6.4) |
| `GET /chat/<id>` nativ: Status, `writable` | `nativeAccess.read` | `sessions.get` | `writable` wird aus `activity` und `writer` abgeleitet |
| `GET /chat/<id>` nativ: Beiträge | `history()` | `sessions.read` | mit Grenze; die Kürzung auf 12 Beiträge und 4 000 / 16 000 Zeichen wird Eingabe oder Sache der Seite |
| `GET /chat/<id>` nativ: offene Anfragen | `pendingRequests` | Zustand der Session in `sessions.get` / `sessions.timeline` | heute ohne Schalter verborgen (`index.ts:88`); Frage 11 |
| `GET /chat/<id>` Terminal: letzte Nachrichten | `session.recentMessages` | `sessions.read` | Verlauf aus der Datei des Anbieters (E100) |
| `GET /chat/<id>` Terminal: Bildschirm | `connection.screen()` | **keine** der neun Operationen; siehe 6.3 | braucht ein Fenster |
| `GET /events/` | `overview.onChanged`, `onListed` | `sessions.watch` (Strom, sessions/72) | steht nicht in der Liste der Aufgabe, wird aber gebraucht |
| `GET /events/<id>` nativ | `item.subscribe` | `sessions.timeline` (Strom mit Wiedergabe) | |
| `GET /events/<id>` Terminal | `terminals.observeOutput` | siehe 6.3 | |
| `POST /prompt` nativ, frei | `startNative` | `sessions.send` | nicht `sessions.start`; braucht eine Vorbedingung (erwartete Folgenummer) und die Regel für Optionen (6.5) |
| `POST /prompt` nativ, läuft | `item.steer` | `sessions.steer` | mit erwarteter Lauf-Kennung, wie im Plan |
| `POST /prompt` Terminal | `deliverPrompt` → `connection.write` | siehe 6.3 | heute **ohne** Schalter; `sessions.send` ist nur nativ (agent-harness/11). Frage 8 |
| `POST /action` `approve`, `deny`, `reply` | `item.answer` | `sessions.answer` | mit Schalter (E99) |
| `POST /action` `key`, `type` | `connection.write` | siehe 6.3 | mit Schalter (E92) |
| – | – | `sessions.interrupt` | **neu** für ein Gerät; Frage 10 |
| – | – | `sessions.start` | **neu** für ein Gerät; Frage 10 |
| `POST /pair`, `HEAD /health`, Seite | `devices.exchange` | bleibt außerhalb des Tors | Ausnahme mit Eintrag im Journal |
| `native.remote` (Fenster) | `remoteShares.change` | bleibt fensterprivat | „Geräte koppeln“ löst nur der Mensch aus (A23) |

### 6.3 Terminaleingabe

Lesen des Bildschirms und Schreiben gehören zusammen: Jede Taste trägt die Fassung des zuletzt gelesenen Bildschirms, und der Kern schreibt nur, wenn Bildschirm, Besitzer und Reservierung noch stimmen (`remote-terminal.ts:86-121`). Beides braucht ein Fenster, das das Terminal besitzt (`remote-terminal.ts:37-44`, `src/main/terminal/screen-requests.ts`).

| | A: zwei Operationen nur für `device` | B: eigener Weg neben dem Katalog |
| --- | --- | --- |
| Was | `remote.screen` (lesen) und `remote.input` (Taste, Text, je mit erwarteter Fassung), mit einem Merkmal „nur diese Arten“ am Eintrag | Routen im Adapter von Remote Control, die `terminals` direkt rufen, wie heute |
| Dafür | Ein Tor, ein Journal, eine Stelle für A24; die feste Liste ist dann nur eine Liste von Kennungen; die Regel aus agenten-zugriff/50 hält ohne Ausnahme. PR #351 hat das Muster schon (`callers: 'own-runs'`). | Kein Eintrag im Katalog, den CLI und MCP nie rufen dürfen; ADR `0034` und `contract/define.ts:53` („`terminal.*` bleibt `window`“) bleiben wörtlich wahr |
| Dagegen | Der Katalog bekommt zwei Einträge, die `catalog.list` für andere Arten verbergen muss; ADR `0034` braucht einen Satz dazu | Zweite Rechteprüfung außerhalb des Tors, eine dauerhafte Ausnahme in 50, kein gemeinsames Journal, A24 an zwei Stellen |

**Empfehlung: A.** Zwei Operationen `remote.screen` und `remote.input`, zulässig nur für `device`, Stand `experimental`, kein MCP-Werkzeug, für `minimap-agent` und `external` unsichtbar und mit `not-owner` abgewiesen. Das Merkmal „nur diese Arten von Aufrufern“ am Eintrag gibt es heute nicht: agenten-zugriff/40 bringt nur „nur der Mensch“, MCP-Werkzeug und `stability`; es kommt mit dem neuen Ticket zu `remote.*` (Teil 9) oder als Zusatz zu 40. Das Fenster nutzt weiter seinen privaten Vertrag. Ohne Fenster antworten beide `no-window`; das bleibt so, bis der Session-Kern Terminals selbst hält (Schritt 5) und einen Bildschirm ohne Fenster liefern kann. Kriterium 2 von agenten-zugriff/53 gilt damit für Liste, Lesen, Senden und Freigaben nativer Sessions, nicht für Terminals.

### 6.4 Feste Liste je Gerät

> Überholt durch E148 und E168. Die geltende Liste steht in Teil 13; ein Gerät ist an keinen Ordner gebunden.

Für `device` ersetzt die Liste die Stufenprüfung im Register: Steht die Operation nicht darin, weist das Tor mit einem geschlossenen Grund ab, auch mit Schalter (agenten-zugriff/49, Kriterium 2).

| Mit Kopplung | Zusätzlich mit Schalter |
| --- | --- |
| `sessions.list` | `sessions.answer` |
| `sessions.get` | `remote.input` (Taste, Text, Prompt in ein Terminal) |
| `sessions.read` | |
| `sessions.watch` (Strom) | |
| `sessions.timeline` (Strom) | |
| `sessions.send` (nur nativ) | |
| `sessions.steer` (nur nativ) | |
| `sessions.interrupt` (nur nativ; falls Frage 10 so entschieden wird) | |
| `remote.screen` (heute ohne Schalter lesbar) | |

Nicht in der Liste: `sessions.start`, `sessions.end`, `sessions.rename`, `catalog.*`, `settings.*`, `core.status`, alles andere.

**Bindung an Ordner.** Heute gilt eine Kopplung für alle offenen Projekte. Vorschlag: Der Aufrufer `device` trägt eine **Menge** von Ordnern (Vorgabe: alle offenen Umgebungen des Profils, im Fenster je Gerät einschränkbar). Das Tor prüft, ob der Ordner des Ziels in der Menge liegt, sonst `outside-scope`. `sessions.list` und `sessions.watch` antworten ohne Ordner über alle Ordner des Aufrufers; für die anderen Arten ist das genau einer, ihr Verhalten ändert sich nicht.

### 6.5 Was heute im Adapter entschieden wird und einen neuen Ort braucht

| Regel heute | Fundstelle | Vorschlag |
| --- | --- | --- |
| Erster Auftrag und der erste nach einem unbeaufsichtigten Profil laufen im Lesemodus; das Gerät wählt nie Modell oder Profil | `remote-control.ts:30-54` | Regel im Handler von `sessions.send` für die Art `device`; das Gesicht bleibt dünn. Zusatzkriterium für agent-harness/11 |
| Vorbedingung `sequence` | `remote-control.ts:73-83`, `144-147` | optionale erwartete Folgenummer in `sessions.send`, erwartete Lauf-Kennung in `sessions.steer` und `sessions.answer` |
| Kürzung auf 12 Beiträge, 4 000 / 16 000 Zeichen | `remote-control.ts:56-70` | Eingabe von `sessions.read` |
| `requests` ohne Schalter verborgen | `index.ts:88` | Frage 11 |
| Kein Steuern in einen unbeaufsichtigten Lauf: `optionsFor` gibt dann nichts zurück, die Session ist nicht schreibbar | `remote-control.ts:34-35`, `115` | Regel der Art `device` im Handler von `sessions.steer` |
| `canApprove`: „Erlauben“ nur im Profil `approval` und nur für Datei, Werkzeug oder Befehl mit Shell-Freigabe. Die Regel erreicht nur die Seite; `act` prüft sie nicht noch einmal | `remote-control.ts:85-95`, `118-141`, `phone-controls.ts:166` | `availableDecisions` am Zustand der Anfrage (Plan, Codex-Konzept 3), geprüft in `sessions.answer`. Im Kern gibt es eine verwandte Prüfung (`canGrant`, `src/main/sessions/native-recovery.ts:108`); ob sie jeden Weg von `item.answer` deckt, ist nicht geprüft |
| Prompt in ein Terminal: abgewiesen, wenn er mit `!`, `/` oder `#` beginnt oder Steuerzeichen enthält | `remote-terminal.ts:127-130` | Eingabeprüfung von `remote.input` |
| Zugang zu einem Terminal nur, wenn die Richtlinie des Anbieters es für Ordner und Modell erlaubt (`permitted`) und das Terminal nicht gerade wechselt | `remote-terminal.ts:45-46` | Handler von `remote.screen` und `remote.input` |
| Kennung je Session zufällig und kurzlebig | `remote-control.ts:196-201` | die stabile Kennung des `SessionRecord` |
| Reservierung vor dem Schreiben ins Terminal | `remote-terminal.ts:101`, `119` | Schreibreservierung des Registers (sessions/71), geprüft im Tor |
| Gerätebestand in `~/.minimap-remote/`, Widerruf erst nach dem Schreiben | `identity.ts:90-103` | ein Teil `DeviceTokens` im Kern wie `ClientTokens` (Widerruf zuerst im Speicher), Ablage im Profil mit Umzug |

## 7. Bedrohungsmodell

**Anderer Prozess im Benutzerkonto** (auch ein Agent in einer Terminal-Session)

- Erreicht Tür, Loopback-Endpunkt und alle Dateien des Profils. Die Stufen sind ein Gurt (E84).
- Hat `MINIMAP_MCP_TOKEN` und sein `mma_`-Token in der Umgebung; über HTTP bekäme er dieselbe Stufe wie über die CLI, nicht mehr.
- **Fehlt:** Er kann `~/.minimap-remote/<hash>.json` schreiben und dort ein Gerät mit `control: true` und selbst gewähltem Hash eintragen. Die Datei wird beim Einschalten ungeprüft übernommen (`identity.ts:73-78`); ein Journal oder Abgleich wie für `agentApiAccess` (agenten-zugriff/45, Kriterium 2) gibt es nicht. Ebenso kann er `cert.pem` und `key.pem` hinterlegen.
- **Fehlt:** Kein Eintrag hält fest, was ein Gerät getan hat (Prompt, Freigabe, Taste).

**Anderer Benutzer am selben Rechner**

- Kommt nicht an Pipe oder Socket und nicht an die Tokendateien (0600; unter Windows die Rechte des Profils).
- Erreicht aber Loopback-TCP. Ohne Token nützt ihm das nichts.
- **Fehlt:** Er kann Port 47615 belegen, solange der Endpunkt nicht läuft. Minimap meldet dann `port-in-use`, aber ein Skript schickt sein Client-Token an den fremden Prozess. Loopback-HTTP hat keinen Nachweis, wer antwortet; die Tür hat dieses Problem nicht.

**Webseite im Browser des Nutzers**

- Loopback: `Host`-Prüfung gegen DNS-Rebinding, jeder `Origin` fällt heraus, Token nur als Kopfzeile, kein CORS. Reicht für `POST`.
- **Fehlt:** Ein einfaches `GET` aus einer Seite (`<img>`, `fetch` mit `no-cors`) trägt keinen `Origin`. Heute harmlos, weil ohne Token nichts antwortet. Für `/api/v1` als Regel festhalten: nichts mit Wirkung über `GET`, kein Token in der Adresse, `Sec-Fetch-Site` abweisen.
- Remote-Server: `Host` muss die IP sein, `POST` verlangt den eigenen `Origin`, strenge CSP, die Seite setzt Inhalte nur über `textContent`.
- **Fehlt:** `Origin` wird nur bei `POST` geprüft (`index.ts:125`). Neue Wege müssen `POST` sein oder `Origin` für jede Methode prüfen.

**Gerät im selben Netz, nicht gekoppelt**

- Sieht ohne Anmeldung Seite, Skript, Manifest, Symbole und `/health`, also dass Minimap läuft, dazu den Hash des Profils im Feld `data-scope` (`page.ts:48`). Gering.
- Kopplung: 128 Bit, 30 Minuten, einmalig. Raten ist aussichtslos.
- **Fehlt:** keine Grenze und kein Protokoll für Fehlversuche an `/pair`, Vergleich nicht in fester Zeit (`identity.ts:117`). Bei 128 Bit geringes Risiko, aber billig zu schließen.
- **Fehlt:** Das Zertifikat ist selbstsigniert; die Echtheit hängt am Vergleich des Fingerabdrucks von Hand (`docs/remote-control.md:41`). Wer im Netz den Verkehr umleitet, während gekoppelt wird, und dessen Zertifikat der Nutzer wegklickt, bekommt den Einmalcode und damit ein eigenes Gerätetoken. Gegenmittel heute: Fingerabdruck und die sechs Zeichen der Gerätekennung vergleichen (`docs/remote-control.md:11`).
- **Fehlt:** „Privat“ heißt nur RFC 1918. Ein Hotel-WLAN zählt genauso wie das eigene. Der Server unterscheidet nicht nach dem Netzprofil des Systems.
- Remote Control ist nach jedem Start der App aus und wird nur im Fenster eingeschaltet. Das begrenzt die Zeit, in der der Port offen ist.

**Gestohlenes Gerätetoken**

- Gilt bis zu 90 Tage, von jedem Rechner im privaten Netz, solange Remote Control läuft. Es liest alle Sessions aller offenen Projekte und sendet Prompts in native Sessions; mit Schalter erteilt es Freigaben und tippt in Terminals, also Ausführung von Befehlen im Konto des Nutzers.
- Da: Entfernen je Gerät, „Alle Geräte entfernen“, Remote Control beenden; Ströme enden binnen 5 s.
- **Fehlt:** Der Widerruf wirkt im Speicher erst, wenn die Datei geschrieben ist (`identity.ts:90-103`); scheitert das Schreiben, gilt das Gerät weiter. Client-Tokens machen es umgekehrt (`callers-client-tokens.ts:106-113`).
- **Fehlt:** kein „zuletzt benutzt“ und keine Adresse je Gerät im Fenster, keine Verlängerung oder Verkürzung nach Nutzung, kein Wechsel des Tokens.
- **Fehlt:** Der Schalter hat keine Frist; das Register kennt Fristen (`15m`, `1h`, `app`), der Gerätebestand nicht.
- **Fehlt:** keine Bindung an Ordner.

**Übergreifend**

- **Fehlt:** Kein Aufruf von Remote Control geht durch das Tor: kein Register, kein Journal, keine gemeinsame Schreibreservierung (A24).
- **Abweichung vom Plan:** `/prompt` schreibt ohne Schalter in ein Terminal (1.2); E92 nimmt das Gegenteil an.

## 8. Fragen an den Menschen, mit Empfehlung

1. **Ein Loopback-Listener mit zwei Pfadfamilien oder ein eigener Server für `/api/v1`?** Empfehlung: ein Listener (47615), zwei Familien, je Familie ein Schalter.
2. **Womit meldet sich ein Skript an?** Empfehlung: nur `Authorization: Bearer` mit Client-Token (`mmc_`) oder Token je Session (`mma_`); kein Maschinen-Token für `/api/v1`.
3. **Ströme als zeilenweises JSON oder als SSE?** Empfehlung: zeilenweises JSON mit den Rahmen aus agenten-zugriff/38, auf Loopback und für das Handy.
4. **HTTP-Status aus dem Grund oder immer 200?** Empfehlung: Status aus der Klasse des Grundes, Rumpf immer die Hülle.
5. **Wie heißt der Schalter, und wie geht er ohne Fenster an?** Empfehlung: eigene Einstellung, ab Werk aus, trägt Rechte; ohne Fenster `minimap serve --http` für einen Lauf.
6. **Entfallen die alten Pfade von Remote Control oder bleiben sie als Hülle über den Operationen?** Empfehlung: entfallen; die Seite ruft `/api/v1`. Agenten-zugriff/53, Kriterium 1, wird entsprechend umformuliert.
7. **Terminaleingabe: Operationen nur für `device` oder ein eigener Weg neben dem Katalog?** Empfehlung: zwei Operationen `remote.screen` und `remote.input`, nur für `device`, mit einem Satz dazu im Nachtrag zu ADR `0034`.
8. **Darf ein gekoppeltes Gerät ohne Schalter weiter einen Prompt in eine Terminal-Session schreiben?** Heute ja (`docs/remote-control.md:32`), E92 und E95 lesen sich wie nein. Empfehlung: nur mit Schalter; alles, was in ein Terminal schreibt, hat dann eine Regel. Das ändert dokumentiertes Verhalten.
9. **Woran ist ein Gerät gebunden?** Empfehlung: an eine Menge von Ordnern, Vorgabe alle offenen Umgebungen wie heute, im Fenster je Gerät einschränkbar.
10. **Bekommt ein Gerät `sessions.interrupt` und `sessions.start`?** Beides kann es heute nicht. Empfehlung: `sessions.interrupt` ja, mit Kopplung und nur nativ (wer steuern darf, darf anhalten); `sessions.start` nein.
11. **Sieht ein Gerät ohne Schalter offene Freigaben?** Heute nein. Empfehlung: ja, lesend; die Anfrage ist Zustand der Session, den jeder Aufrufer mit `see` bekommt, und eine Ausnahme je Art in jedem Lese-Handler ist die teurere Lösung. Das ändert `docs/remote-control.md:31`.
12. **Wo liegt die Regel „erster Auftrag im Lesemodus, das Gerät wählt kein Profil“?** Empfehlung: im Handler von `sessions.send` für die Art `device`, als Kriterium in agent-harness/11.
13. **Wo liegt der Gerätebestand?** Empfehlung: im Profil als Einstellung, die Rechte trägt, mit Umzug aus `~/.minimap-remote/` und Abgleich gegen das Journal; Zertifikat und Schlüssel bleiben, wo sie sind.
14. **Laufzeit von Token und Schalter?** Empfehlung: 90 Tage bleiben; neu „zuletzt benutzt“ je Gerät im Fenster. Der Schalter bleibt ohne Frist, steht aber im Journal. Strenger wäre: Der Schalter endet mit der App.
15. **Nimmt der Server im LAN auch Client-Tokens an?** Empfehlung: nein. LAN nur mit Gerätetoken, Client-Tokens nur auf Loopback.
16. **Port vorher belegt durch einen anderen Benutzer des Rechners: hinnehmen oder absichern?** Empfehlung: hinnehmen und dokumentieren; für Heikles nennt die Dokumentation die CLI über die Tür. Absichern hieße ein zufälliger Port je Start in einer Datei 0600, und das bricht feste Einträge wie `.mcp.json`.
17. **Remote Control ohne Fenster (`minimap serve`)?** Empfehlung: nicht in diesem Schritt; Einschalten und Koppeln bleiben im Fenster (A23).
18. **Schaltet `mcpServerMinimap` auch HTTP und das Handy ab?** Heute hüllt der Schalter die Tür ein (`gateWhileOn`). Empfehlung: `/api/v1` auf Loopback ja, `device` und `owner` nein.

Keine Frage, aber ein Ergebnis von 51: ein ADR, der in `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` „Kein TCP im ausgelieferten Build“ (`docs/adr/0024-…:30`) und „Fernzugriff ist kein Ziel“ (`:30`, `:105`) ablöst. `docs/architecture.md:54` nennt den neuen Satz schon.

## 9. Vorschlag für den Schnitt

> Ersetzt durch die Tickets agenten-zugriff/52, 53 und 55 bis 63.

Als Änderung an den vorhandenen Tickets agenten-zugriff/49, 51, 52, 53. Jede Zeile ist in einer Session baubar.

| Ticket | Inhalt | Hängt an |
| --- | --- | --- |
| **51** (bleibt) | Entscheidung über die Fragen aus Teil 8, Tabellen im Plan, ADR, unabhängige Prüfung | – |
| **neu, sofort baubar** | Härtung der Kopplung ohne Entwurf: Widerruf zuerst im Speicher; Grenze und Protokoll für Fehlversuche an `/pair`; Vergleich in fester Zeit | – |
| **52a** | HTTP-Gesicht als reine Funktion (`http-face.ts`): Pfad, Status, Hülle; Test „gleiche Operation über CLI und HTTP“ | 51, 39, PR #351 |
| **52b** | Loopback-Listener mit zwei Pfadfamilien: Umbau von `McpHttpHost` und `admit`, Prüfungen aus 5.7, Schalter mit Merkmal, `minimap serve --http` | 52a, 43, app-rahmen/119 |
| **52c** | Ströme über HTTP: `/api/v1/stream/…`, Lebenszeichen, Ende bei Ende der Erteilung | 52b, **38** |
| **52d** | Doku und Durchstich: `curl` ruft `core.status` und einen Strom gegen `minimap serve`; Rezept in `docs/howto/` | 52c, 34, 35 |
| **49a** | Gerätetokens als Teil im Kern (aus `identity.ts` gelöst): Hash, Ablauf, Schalter, Ordnermenge, Ablage im Profil mit Umzug, Einträge im Journal | 51, **45** |
| **49b** | Art `device` am Tor: Aufrufer mit Ordnermenge, feste Liste als Daten, geschlossener Grund außerhalb der Liste, Schalter je Operation | 49a, 43 |
| **neu** | `remote.screen` und `remote.input` als Operationen nur für `device`, mit erwarteter Fassung und Schreibreservierung; dazu das Merkmal „nur diese Arten“ am Eintrag | 49b, 40, sessions/71 |
| **53a** | Remote-Control-Server trägt `/api/v1` mit Gerätetoken; `trusted()` für jede Methode; alte Pfade bleiben noch | 49b, 52a, 52c |
| **53b** | Handyseite liest über Operationen: `sessions.list`, `get`, `read`, `watch`, `timeline`; kein Fenster nötig | 53a, sessions/72, agent-harness/11 |
| **53c** | Handyseite schreibt über Operationen: `sessions.send`, `steer`, `answer`, `remote.input`; alte Pfade, `RemoteChat` und `directory()` entfallen; die Paketprobe `--test-remote-control` bekommt ihren Ersatz; `docs/remote-control.md` nachgezogen | 53b, agent-harness/11, agent-harness/12, das Ticket zu `remote.*` |

Berichtigungen an vorhandenen Tickets:

- **52** fehlen die Blocker 38 (Ströme) und 39 (`catalog.list`); Kriterium 1 verlangt beides.
- **53** fehlen die Blocker 52 (das Gesicht) und sessions/71 (Reservierung, Kriterium 4).
- **53**, Kriterium 1 („`/prompt` ruft `sessions.send`“) widerspricht dem Plan, Zeile 311 („statt eigener Pfade“). Je nach Frage 6 neu fassen; dazu `sessions.steer` für den laufenden Lauf nennen.
- **53**, Kriterium 3 („Das dokumentierte Verhalten bleibt“) verträgt sich nicht mit den Empfehlungen zu Frage 8 (Prompt in ein Terminal nur mit Schalter) und Frage 11 (offene Freigaben ohne Schalter sichtbar). Folgt der Mensch ihnen, nennt das Kriterium die zwei Änderungen; folgt er ihnen nicht, bleibt es, und `remote.input` für Prompts wandert in die Spalte „mit Kopplung“.
- **49** fehlt der Blocker 45 (Journal); „die Ordner, die das Fenster freigibt“ braucht Frage 9.
- **agent-harness/11** braucht je ein Kriterium für die erwartete Folgenummer in `sessions.send` und für die Regel der Art `device` (Frage 12).
- **agent-harness/12**, Kriterium 2 nennt nur Fenster und `external`; E99 nennt auch das Gerät mit Schalter. Entweder dort ergänzen oder ausdrücklich an 49b geben.
- **sessions/72**: `sessions.list` und `watch` über alle Ordner des Aufrufers (Frage 9).

## 10. Nicht oder nur teilweise gelesen

- `src/main/agent-api/access-register.ts` ab Zeile 110, `access-window.ts`, `images.ts`, `view/`.
- `src/main/adapters/agent-api-door/pipe-access.ts`, `src/main/adapters/agent-api-stdio/serve.ts`, `src/main/adapters/mcp-http/open-folder.ts`.
- `src/main/mcp-endpoint/monitor.ts` und `project/*`.
- `src/shared/agent-api/cli-face.ts` ab Zeile 80; `src/main/app/minimap-cli.ts` nur per Suche; `pipe-lines.ts` ab Zeile 140.
- `deliverPrompt`, `screen-requests.ts` und der Rest von `src/main/terminal/` nur per Suche.
- Die Vue-Komponenten `Remote*.vue` nur stellenweise; `src/shared/i18n/remote`; alle Tests.
- PR #351: nur `door-frames.ts` (Zeilen 1–75), `door.ts` (1–80), einzelne Zeilen von `define-operation.ts` und die Liste der geänderten Dateien. Dort ändern sich auch `callers-session-tokens.ts`, `caller.ts` und `http-host.ts`; diese Änderungen sind nicht gelesen.
- ADR `0034`, `0047`, `0030` und `0027` nicht gelesen, ADR `0024` nur an den Fundstellen der Suche.
- Vom Plan die Abschnitte „Operationskatalog und Tor“, „Ein Tor, ein Rechtemodell“, „Session-Kern“, „Ist-Stand für Katalog, Vertrag und HTTP“, „Prozess und Headless“, „Vorbild: der App-Server von Codex“, „Reihenfolge“, „Erstes Inkrement“ und die genannten Zeilen der Anforderungen und Entscheidungen; der Rest nicht.
- Nichts ist ausgeführt oder gemessen. Aussagen über das Verhalten von Browsern (`Origin` bei einfachem `GET`, `EventSource` ohne Kopfzeilen) stammen aus Wissen, nicht aus einem Versuch.

## 11. Was entschieden ist, und welche Vorschläge überholt sind

Stand: E148 bis E150 (Q138 bis Q140) und E167 bis E171 (Q157 bis Q161) im Plan. Der Entwurf des ADR ist `docs/adr/0054-http-auf-loopback-als-gesicht-des-katalogs.md`.

| Vorschlag dieser Erhebung | Entscheidung | Stand |
| --- | --- | --- |
| 5.1: ein Loopback-Listener, zwei Pfadfamilien | E150 | gilt |
| 5.2 bis 5.4: Gesicht als reine Funktion, Anmeldung nur mit Client-Token oder Token je Session | E150 | gilt |
| 5.5: Ströme als zeilenweises JSON | E150 | gilt für Loopback; die Handyseite behält ihren Strom (E149) |
| 5.6 und Frage 18: `/api/v1` antwortet `server-disabled`, wenn `mcpServerMinimap` aus ist | E171 | **überholt:** `/api/v1` hängt nur am eigenen Schalter |
| 5.6: `minimap serve --http` für einen Lauf | E170 | gilt, enger: nur wenn dieser Befehl den Kern startet |
| 6.1 und Frage 6: Der Server im LAN trägt `/api/v1`, die alten Pfade entfallen | E149 | **überholt:** Die Adressen der Handyseite bleiben; der Server im LAN trägt kein `/api/v1`. Dahinter ruft er durch das Tor |
| 6.3 und Frage 7: `remote.screen` und `remote.input` nur für Geräte | E149 | gilt |
| 6.4 und Frage 9: Liste je Gerät, Bindung an eine Menge von Ordnern | E148, E168 | **überholt:** Liste in Teil 13. Ein Gerät ist an keinen Ordner gebunden: Es liest überall, schreibt und startet nur in offenen Umgebungen |
| Frage 8: Auftrag in ein Terminal nur mit Schalter | E148, E167 | **überholt:** bleibt mit bloßer Kopplung, mit benannter Folge |
| Frage 10: `sessions.interrupt` mit Kopplung, `sessions.start` nie | E148, E168 | **überholt:** Unterbrechen mit „Zusatzrechte“ oder „Sessions starten“, Start mit „Sessions starten“ |
| Frage 11: offene Freigaben auch ohne Schalter sichtbar | keine | nicht entschieden; es bleibt beim Verhalten von #358: nur mit „Zusatzrechte“ (`PR:src/main/adapters/remote-control/index.ts:154-162`) |
| Frage 13: Gerätebestand im Profil, mit Abgleich | E149, E169 | gilt; Teil 14 |
| Frage 14: 90 Tage | E169 | gilt, beim Lesen begrenzt |
| Frage 15: im LAN nur Gerätetokens | E150 | gilt |
| Frage 16: belegter Port | E171 | HTTP bleibt aus, kein Ausweichport, `core.status` nennt den Zustand |
| Frage 17: Remote Control ohne Fenster | E87, E148 | nicht in diesem Schritt; ohne Fenster bleibt ein Gerät beim Lesen |

**Nachtrag vom 25. Dezember 2026 (E195 bis E208).** Die Tabelle oben nennt den Stand vom 24. Dezember. Dazu gilt:

| Stelle dieser Erhebung | Entscheidung | Stand |
| --- | --- | --- |
| 5.1, 5.7 und Frage 16: gebunden wird nur `127.0.0.1`; `Host` ist `127.0.0.1:<Port>` oder `localhost:<Port>` | E196 | **überholt:** Der Endpunkt bindet `127.0.0.1` und `::1` mit denselben Regeln; `[::1]:<Port>` gilt als `Host`; ein fremder Halter einer der zwei Adressen ergibt `port-in-use` |
| 5.2 und 5.3: das Gesicht liefert `{ operation, input }` | E198 | **überholt:** `{ operation, input, folder }`; der Ordner kommt aus der Kopfzeile `X-Minimap-Folder` |
| 5.5 und 5.6: Leerlauf 15 s für jede Verbindung von `/api/v1` | E197 | **überholt:** Der Leerlauf gilt nur ohne arbeitenden Handler; jeder Aufruf hat die Frist seiner Operation; das Schließen der Verbindung gibt dem Tor das Abbruchsignal |
| 5.6: Stoppen und „Token erneuern“ trennen laufende Aufrufe | E202 | **überholt:** Stoppen und Ausschalten nehmen nichts Neues an und lassen Begonnenes mit der echten Antwort enden; „Token erneuern“ berührt `/api/v1` nicht; einen Grund `connection-reset` gibt es nicht |
| 6.1: `native.remote` ist „keine Operation“; 6.2: „bleibt fensterprivat“ | sessions/91, Kriterium 6 | **überholt:** je Befehl eine Operation mit dem Merkmal „nur der Mensch“ |
| 6.1, Teil 13: `/pair`, `/health` und die Seite brauchen eine Entscheidung | E206 | entschieden: benannte Ausnahmen von A3 |
| 6.4 und Teil 13: Liste mit Verweisen auf git/14 und sessions/81 | E200 | **überholt:** Die Liste nennt Kennungen; Teil 13 ist neu gefasst |
| 6.4: Bindung an eine Menge von Ordnern | E199 | **überholt:** Die Umgebung ergibt sich je Aufruf aus Session oder Projekt |
| Teil 13: „ein Gerät zählt wie der Besitzer“, ohne Fenster gegen Gerät | E201 | ergänzt: derselbe Schreiber; gelenkt, sonst vorgemerkt; nie `session-busy` |
| Teil 14: „ein Recht ohne Zeile gilt als aus“ als Ableitung | E208 | entschieden; dazu gewinnen Widerruf und Entzug über eine ältere Zeile (E207) |
| Teil 16: lesende Aufrufe hinterlassen keine Spur | E203 | ergänzt: „zuletzt gesehen“ je Gerät, nur der Zeitpunkt |
| Teil 17: keine Grenze für Aufträge und Starts je Gerät | E208 | entschieden: 30 und 6 je Minute als Startwerte |
| Frage 8 und P2-6: Auftrag ins Terminal nur für Claude Code | E205 | entschieden: Erkennung als Daten je Anbieter (sessions/94); bis dahin ein geschlossener Grund |
| Frage 17: Remote Control ohne Fenster | E203 | entschieden: läuft, solange der Kern lebt und der Schalter an ist; ohne Fenster liest ein Gerät nur |

Berichtigung zu 5.7: Der Transport des MCP-SDK (Fassung 1.32.2) weist ein `POST` ohne `Content-Type: application/json` mit 415 ab (`node_modules/@modelcontextprotocol/sdk/dist/esm/server/webStandardStreamableHttp.js:475-478`). Für `/mcp/*` gibt es die Prüfung also schon, in Minimaps eigenem Code nicht.

## 12. Stand in Pull Request #358

Teil 1 beschreibt den Code dieses Branches. #358 ändert daran:

| Punkt | Teil 1 | #358 | Fundstelle |
| --- | --- | --- | --- |
| Einmalcode | 16 Zufallsbytes als Hex | sechs Ziffern, 30 Minuten, einmal | `PR:src/main/adapters/remote-control/identity.ts:91-96` |
| Fehlversuche | keine Grenze | Die Einladung endet nach fünf falschen Codes. Der Zähler gilt je Einladung, nicht je Absender; ein Protokoll gibt es nicht | `PR:identity.ts:61`, `:133-138` |
| Vergleich | `!==` | unverändert: `!==` für den Code, `===` über die Hashes der Tokens | `PR:identity.ts:135`, `:89` |
| Widerruf | erst die Datei, dann der Speicher | unverändert | `PR:identity.ts:100-113` |
| Rechte je Gerät | `control` | `control` („Zusatzrechte“) und `start` („Sessions starten“); fehlt `start` in einer alten Datei, gilt es als aus | `PR:identity.ts:66-73` |
| Frist | 90 Tage, beim Koppeln gesetzt; beim Lesen gilt jede Zahl | unverändert | `PR:identity.ts:147`, `:65` |
| Ende eines Stroms bei Entzug | beim nächsten Takt, also binnen 5 s | sofort | `PR:src/main/adapters/remote-control/stream.ts:33-36` |
| Adressen | sechs fachliche | dazu `/start`, `/projects`, `/offer/<id>`, `/history/<id>/<n>`, `/pulls`, `/pull/<id>`, `/pull-sessions/<id>` | `PR:src/shared/remote/index.ts:12-31` |
| Unterbrechen nativ | keine Route | `POST /action` mit `interrupt`, verlangt `control` oder `start` | `PR:index.ts:144`, `:258`; `PR:src/main/remote-control/native-chat.ts:83-84` |
| Strg+C im Terminal | Taste, mit `control` | unverändert: Art `key`, verlangt `control` | `PR:index.ts:258`; `PR:src/main/remote-control/terminal.ts:177` |
| Rumpf, Verbindungen, Fristen | 32 768 Bytes, 64, 10 s / 5 s / 5 s, Leerlauf 15 s | unverändert; neu: Angebot, Start und Pull Requests warten höchstens 6 s auf ihre Antwort, danach sagt 202, dass es noch läuft | `PR:index.ts:64`, `:346`, `:351-352`, `:47` |
| Gerät entfernen | nur bei laufender Freigabe | unverändert | `PR:src/main/remote-control/shares.ts:39-41` |
| Ablage | `~/.minimap-remote/<Prüfwert>.json` | unverändert | `PR:index.ts:323`, `PR:identity.ts:78` |

Was agenten-zugriff/58 nach #358 noch zu tun hat: Widerruf zuerst im Speicher, Vergleich in fester Zeit, Fehlversuche ins Protokoll, Obergrenze der Frist beim Lesen. Die Grenze von fünf Fehlversuchen bringt #358 selbst.

## 13. Feste Liste je Gerät (E148, E168, E200)

**Stand:** Der Text dieses Teils nennt die Fassung vor Runde 21. Was E219, E222, E235 und E236 daran ändern (`remote.projects` mit bloßer Kopplung, die drei Angaben als Felder, die Eingaben von `sessions.start`), steht in 19.6.

Neu gefasst am 25. Dezember 2026 nach E199 bis E201 und dem Befund N3 der zweiten Prüfung: Die Liste nennt Kennungen, keine Verweise auf Gruppen anderer Tickets. Die Fassung vom 24. Dezember nannte „lesende Operationen aus git/14“ und „Lesen vor einem Start (sessions/81)“; beides ließ sich weiter auslegen, als der Nutzer es meint.

Für `device` ersetzt die Liste die Stufenprüfung im Register. Steht eine Kennung nicht darin, weist das Tor sie ab, mit jedem Recht. Für diese Art ist das Tor eine Sicherheitsgrenze (E167): Jede Zeile bekommt einen Test, der die Operation ohne ihr Recht direkt ruft (agenten-zugriff/49, Kriterium 3). Dieselbe Regel nennt ADR `0053` für jede neue Fähigkeit des Handys.

„Zusatzrechte“ heißt im Code `control`, „Sessions starten“ `start`.

### 13.1 Die Liste

Sie steht als Daten im Ticket agenten-zugriff/49, Kriterium 2, und in ADR `0054`. Der Regeltest des Tickets vergleicht die Daten am Tor mit dem Ticket, nicht mit dieser Erhebung.

| Recht | Kennungen |
| --- | --- |
| Kopplung | `sessions.list`, `sessions.get`, `sessions.read`, `sessions.watch`, `sessions.timeline`, `sessions.send`, `sessions.steer`, `pullRequests.list`, `pullRequests.inspect`, `remote.screen`, `remote.input` mit einem Auftrag |
| „Zusatzrechte“ | `sessions.answer`, `remote.input` mit Taste (auch Strg+C) oder Text |
| „Zusatzrechte“ oder „Sessions starten“ | `sessions.interrupt` |
| „Sessions starten“ | `sessions.start` für native Sessions, `remote.projects`, die Operationen der Einträge `native.connection` und `native.capabilities` aus sessions/81 |

Nicht in der Liste, mit dem Grund:

| Kennung | Warum nicht |
| --- | --- |
| `pullRequests.workflows` in jeder Form | Läufe und Protokolle der CI (E200). Die Handyseite ruft es heute nicht: Die Ansicht eines Pull Requests trägt je Check nur Namen, Zustand und Dauer (`checks` in `src/shared/pull-request-view.ts:82-84`) |
| `native.discover` | Titel und Auszüge anderer Threads des Kontos (E200) |
| `native.folderFiles`, `native.folderSkills` | Dateien und Skills des Ordners (E200) |
| `native.runtime` | Das Angebot der Handyseite liest es nicht (`src/main/remote-control/offer.ts`) |
| `native.folders` | Arbeitsordner mit Pfad (`src/shared/contract/native.ts:165`). Heute liest `/pull-sessions/<id>` sie intern und gibt keinen Pfad heraus; siehe 13.3 |
| `sessions.typePrompt` | nur der Mensch (E194); ein Gerät schreibt einen Auftrag über `remote.input` |
| `sessions.end`, `sessions.rename`, `catalog.*`, `settings.*`, `core.status`, alles andere | E148 |

### 13.2 Adresse der Handyseite → Kennung

Die Adressen stehen in `src/shared/remote/index.ts:12-31`. Die Zeilen der Prüfung meinen `src/main/adapters/remote-control/index.ts`, wo nichts anderes steht.

| Adresse | Kennung am Tor | Recht | Prüfung heute |
| --- | --- | --- | --- |
| `HEAD /health`, `POST /pair`, die Seite selbst | außerhalb des Tors (E206) | – | `respond`, `:284-305` |
| `GET /sessions` | `sessions.list` | Kopplung | `:301` |
| `GET /events/` | `sessions.watch` (Strom) | Kopplung | `:128-141`; der Strom endet, wenn sich ein Recht ändert |
| `GET /chat/<id>`, native Session | `sessions.get`, `sessions.read` | Kopplung; offene Freigaben nur mit „Zusatzrechte“, die Kennung des Laufs nur mit einem der zwei Rechte, „fortsetzen“ nur mit „Sessions starten“ | `shownTo`, `:154-162` |
| `GET /chat/<id>`, Terminal-Session | `remote.screen`; letzte Nachrichten aus `sessions.read` | Kopplung | `src/main/remote-control/terminal.ts` |
| `GET /history/<id>/<n>` | `sessions.read` | Kopplung | – |
| `GET /events/<id>` | `sessions.timeline` (Strom); für ein Terminal die Änderungen aus `remote.screen` | Kopplung | `src/main/adapters/remote-control/stream.ts` |
| `POST /prompt`, native Session, frei | `sessions.send` | Kopplung | `post`, `:263-275` |
| `POST /prompt`, native Session, läuft | `sessions.steer`, wenn der Anbieter lenken kann; sonst `sessions.send`, das vormerkt (E201). Die Anfrage trägt nur die Folgenummer; die Kennung des Laufs setzt der Handler ein | Kopplung | `src/main/remote-control/native-chat.ts:58-63`, `:104-110`; heute im zweiten Fall abgewiesen |
| `POST /prompt`, Terminal-Session | `remote.input` mit einem Auftrag | Kopplung (E167) | `send`, `src/main/remote-control/terminal.ts:182-185` |
| `POST /action` mit `interrupt`, native Session | `sessions.interrupt` | „Zusatzrechte“ oder „Sessions starten“ | `mayInterrupt`, `:144`; `act`, `:253-261` |
| `POST /action` mit `approve`, `deny`, `reply` | `sessions.answer` | „Zusatzrechte“ | `:253-261` |
| `POST /action` mit `key` (auch Strg+C) oder `type` | `remote.input` mit Taste oder Text | „Zusatzrechte“ | `:253-261`; `act`, `src/main/remote-control/terminal.ts:176-181` |
| `GET /projects` | `remote.projects` (neu, nur für Geräte) | „Sessions starten“ | `readStarts`, `:170-180`; `openProjectIds`, `src/main/remote-control/phone-ids.ts:39-57` |
| `GET /offer/<id>` | die Operationen der Einträge `native.connection` und `native.capabilities`; dazu „neuer Worktree möglich“, ohne Kennung (13.3) | „Sessions starten“ | `src/main/remote-control/offer.ts:27-36`; `src/main/remote-control/starts.ts:54-57` |
| `POST /start` | `sessions.start` | „Sessions starten“ | `start`, `:205-215` |
| `GET /pulls` | `pullRequests.list` | Kopplung | `readPulls`, `:183-191`; nur offene Projekte (`src/main/remote-control/pulls.ts:59`, `:66`) |
| `GET /pull/<id>` | `pullRequests.inspect`; dazu Name und Spalte der Tickets, ohne Kennung (13.3) | Kopplung | `read` in `src/main/ipc/plugins/pull-requests/view.ts:17-39` |
| `GET /pull-sessions/<id>` | ohne Kennung (13.3) | Kopplung; „hier starten“ nur mit „Sessions starten“ | `readPullSessions`, `:194-203`; `src/main/remote-control/pull-sessions.ts` |

Die Einträge `native.connection` und `native.capabilities` stehen im Fenstervertrag (`src/shared/contract/native.ts:142`, `:147`). Ihre Kennung im Katalog vergibt sessions/81 nach dem Fach (E146); die Daten am Tor nennen diese Kennung.

### 13.3 Was keine Kennung hat (Vorschlag, nicht entschieden)

Am Code vom 25. Dezember geprüft. E200 nennt keine dieser Angaben; ADR `0054` führt sie unter „Offen“, agenten-zugriff/53 in Kriterium 6.

| Angabe der Handyseite | Was der Rechner dafür heute liest | Was das Gerät bekommt | Vorschlag |
| --- | --- | --- | --- |
| Offene Projekte (`/projects`) | `remote.openProjects()` | Kennung und Name, kein Pfad | E200 nennt den Inhalt; die Kennung `remote.projects` ist ein Vorschlag, weil sessions/81 keinen Eintrag dafür hat |
| Sessions eines Pull Requests (`/pull-sessions/<id>`) | `sessions.folders(root)` (das ist `native.folders`, mit Pfaden) und `place` der Fähigkeit `pull-request-sessions` | Kennungen von Sessions, die es ohnehin über `sessions.list` liest, und zwei Wahrheitswerte | Feld der Antwort von `pullRequests.inspect`; kein Aufruf von `native.folders` für ein Gerät |
| Name und Spalte der Tickets eines Pull Requests (`/pull/<id>`) | `prTickets` und die Workflow-Konfiguration des Boards | Namen der Tickets und Titel der Spalte | Feld der Antwort von `pullRequests.inspect`; kein weiterer Zugriff aufs Board |
| „Neuer Worktree möglich“ im Angebot (`/offer/<id>`) | `worktrees.available(root)` | ein Wahrheitswert | Feld von `remote.projects` |
| Start im neuen Worktree oder im Worktree eines Pull Requests (`POST /start` mit `folder`) | legt einen Worktree an (`src/main/remote-control/worktrees.ts`) und verknüpft die Session mit dem Pull Request (`link` der Fähigkeit `pull-request-sessions`) | – | Eingaben von `sessions.start`, keine eigenen Operationen der Liste |
| „In neuem Chat fortsetzen“ (`POST /start` mit `source`; fehlte bis zur dritten Prüfung, B3) | den Verlauf der genannten Session (`sessionHandover`, `src/main/remote-control/continuation.ts:49`) und schickt ihn als ersten Auftrag der neuen | eine neue Session oder einen der Gründe `empty`, `too-large`, `no-history` (`src/shared/remote/index.ts:258-260`) | Eingabe `source` von `sessions.start` |

**Nachtrag vom 25. Dezember 2026 (Runde 21).** Die Tabelle nennt den Stand der Vorschläge; der Nutzer hat alle sechs Zeilen entschieden (E219, E222, E235, E236). Was damit in 13.1, 13.2 und 13.4 nicht mehr gilt, steht in 19.6.

### 13.4 Dazu gilt

- **Umgebung eines Geräts (E199).** Ein Aufrufer `device` trägt keine eigene Umgebung. Das Tor aus Pull Request #351 wählt Handler und Zugriff nach der Umgebung des Aufrufers (`handlerFor(operation.id, caller.environment)`, `PR351:src/main/agent-api/gate.ts:162-163`, `:209`), und jeder Aufrufer dort trägt genau eine (`PR351:src/shared/agent-api/caller.ts:45-47`). Für `device` nimmt das Tor sie je Aufruf aus der Session oder dem Projekt der Eingabe; die Liste nennt dafür je Kennung das Feld der Eingabe. `sessions.list` und `sessions.watch` antworten ohne Umgebung aus dem Verzeichnis der Sessions des Profils, wie heute (`src/main/remote-control/visible-sessions.ts:62-76`). Tickets: agenten-zugriff/49, Kriterien 1 und 5; agenten-zugriff/54, Kriterium 1; sessions/72, Kriterium 1.
- **Wo ein Gerät wirkt.** Lesen: alle Sessions des Profils, ohne dass der Kern einen Ordner öffnet (E199, E80). Schreiben und Starten: nur in einer Umgebung, die in einem Fenster offen ist; sonst antwortet das Tor `no-window`. Ohne Fenster bleibt es beim Lesen (E148, E203). Pull Requests und das Angebot vor einem Start gibt es nur für offene Projekte, wie heute.
- **Auftrag in eine freie Terminal-Session (E167).** Er geht mit bloßer Kopplung. In einer Session ohne Rückfragen ist das Ausführung von Befehlen im Konto des Nutzers; davor stehen der Einmalcode der Kopplung und das Gerätetoken. Der Auftrag zählt als Eingabe des Nutzers, nicht als autonomer Lauf: Eine Regel „keine autonomen Läufe“ der Richtlinie hält ihn nicht auf. Für einen Anbieter, dessen Eingabe der Kern nicht erkennt, antwortet er mit einem geschlossenen Grund (E205).
- **Schreibreservierung (E168, E201).** Fenster und Geräte sind derselbe Schreiber, zwei Geräte ebenso: gelenkt, wenn der Anbieter das kann, sonst vorgemerkt; zwischen ihnen gibt es kein `session-busy`. Hält ein `minimap-agent` oder ein `external` die Reservierung, bekommt das Gerät `session-busy`; mit einem der zwei Rechte unterbricht es den Lauf und übernimmt sie. Die Tabelle Halter, Rufender, Operation steht in ADR `0054`, „Fenster und Gerät in derselben Session“.
- **Felder nach Recht.** Was ein Gerät ohne ein Recht nicht sehen soll, fehlt schon in der Antwort des Tors und in jedem Rahmen seiner Ströme (agenten-zugriff/53, Kriterium 4).
- **Grenze je Gerät (E208).** 30 Aufträge und 6 Starts je Minute (agenten-zugriff/49, Kriterium 7).
- **Außerhalb des Tors bleiben** `/pair`, `/health` und die Seite selbst, als benannte Ausnahmen von A3 (E206). Die Liste in agenten-zugriff/50, Kriterium 2, nennt sie.
- **`/projects` und `/offer`** verlangen „Sessions starten“ (E200).

## 14. Gerätebestand: Abgleich, Frist, Umzug (E169)

**Was der Code heute tut.** `pairing()` liest `~/.minimap-remote/<Prüfwert>.json` beim Einschalten und übernimmt jeden Eintrag, der dem Schema genügt (`src/main/adapters/remote-control/identity.ts:61-78`). Das Schema verlangt für `until` nur eine Zahl. Die Datei kennt keine Zeit der Kopplung. Ein Eintrag der alten Form (ein Gerät, ohne Kennung) bekommt bei jedem Lesen eine neue zufällige Kennung (`:78`). Ein Journal gibt es nicht.

**Was #358 daran ändert.** Nur das Feld `start` (`PR:identity.ts:66-73`). Abgleich, Zeit der Kopplung und Grenze für `until` fehlen dort ebenso.

**Was E169 verlangt, und wo es gebaut wird.**

| Regel | Ticket | Was dazu fehlt |
| --- | --- | --- |
| Ein `until` mehr als 90 Tage in der Zukunft wird beim Lesen auf 90 Tage ab dem Lesen gekürzt | agenten-zugriff/58, Kriterium 4 | nichts; geht ohne Journal. Ein ehrlicher Eintrag liegt nie darüber, weil die Frist beim Koppeln auf 90 Tage gesetzt wird (`identity.ts:125`). Die Regel gilt, bis 59 sie ersetzt |
| Koppeln, Widerrufen und jede Änderung eines Rechts stehen im Journal, mit Kennung und Hash des Geräts | agenten-zugriff/59, Kriterium 2 | das Journal (agenten-zugriff/45) |
| Abgleich beim Start und beim Einschalten: Ein Eintrag ohne Zeile seiner Kopplung gilt nicht | agenten-zugriff/59, Kriterium 3 | der Hash in der Zeile des Journals, sonst genügte es, an einem echten Eintrag den Hash zu tauschen |
| Die Frist ist auf 90 Tage ab der Kopplung begrenzt; ein späterer Ablauf wird gekürzt | agenten-zugriff/59, Kriterium 4 | die Zeit der Kopplung; sie kommt aus dem Journal, nicht aus der Datei |

**Am 24. Dezember abgeleitet, seit E208 entschieden:** Ein Recht ohne Zeile seiner Erteilung im Journal gilt als aus. E169 nennt nur die Kopplung; ohne diese Regel bliebe der Weg offen, an einem echten Eintrag „Zusatzrechte“ von Hand zu setzen.

**Nachtrag vom 25. Dezember 2026 (E207, E208; Befunde N6 und N13).**

- **Entschieden:** Ein Recht ohne Zeile im Journal gilt als aus (E208). Der Absatz darüber nennt den Stand davor.
- **Widerruf und Entzug gewinnen (E207).** „Es gibt eine Zeile“ genügt nicht: Ein widerrufenes Gerät hat eine Zeile seiner Kopplung, ein entzogenes Recht eine Zeile seiner Erteilung. Es gilt der Stand, der sich je Gerät aus der Folge der Zeilen ergibt. Ein von Hand wieder eingetragenes, widerrufenes Gerät gilt nicht, und sein altes Token ergibt keinen Aufrufer. Ticket: agenten-zugriff/59, Kriterium 3, mit je einem Test für Widerruf und Entzug.
- **Der Abgleich genügt (E207),** obwohl Journal und Bestand im selben Profil liegen. Die Grenze steht in ADR `0054`, „Folgen“, und unten.
- **Rechte der Dateien.** Der Code schreibt mit `mode: 0o600` in einen Ordner mit `0o700` (`src/main/adapters/remote-control/identity.ts:28-58`). Unter Windows bewirkt das nichts; dort schützt die Zugriffsliste des Ordners. Ticket: agenten-zugriff/59, Kriterium 8, mit einem Test je System. Welche Zugriffsliste ein Profilordner unter Windows trägt, ist nicht gemessen.

**Gedrehtes Journal.** Das Journal hat eine Grenze für seine Größe und wird gedreht; die alte Datei bleibt (agenten-zugriff/45, Kriterium 3). Der Abgleich liest deshalb auch die gedrehten Dateien. Sonst gälte ein ehrlich gekoppeltes Gerät nach dem Drehen nicht mehr.

**Grenze des Abgleichs.** Er macht einen einzelnen fremden Eintrag unwirksam und sichtbar. Vor einem Prozess im Konto, der Bestand und Journal zusammen fälscht, schützt er nicht (E84).

**Umzug und Verbleib der alten Datei.**

- Für die Einträge der alten Datei gibt es keine Kopplung im Journal. Nach E169 gilt deshalb keiner: Jedes Gerät koppelt nach dem Umzug einmal neu.
- Die andere Möglichkeit wäre, beim Umzug für jeden alten Eintrag eine Zeile ins Journal zu schreiben. Das machte genau die ungeprüfte Datei gültig, die der Befund P1-3 meint. **Empfehlung: neu koppeln.** Das ändert Verhalten für jeden Nutzer mit gekoppelten Geräten und braucht die Bestätigung des Nutzers.
- Die alte Datei wird im Profil gesichert (A28) und am alten Ort gelöscht. Bliebe sie dort, kennte ein älterer Build widerrufene Geräte weiter (P2-4). Die Sicherung im Profil liest kein älterer Build.
- Ein älterer Build, der später läuft, legt am alten Ort einen eigenen, leeren Bestand an. Zwei Bestände nebeneinander gibt es dann nur, wenn der Nutzer mit ihm neu koppelt.

## 15. Zertifikat und Schlüssel

- `identity()` nimmt `cert.pem` und `key.pem` aus `~/.minimap-remote/`, wenn es sie gibt, sonst das selbst erzeugte `local.pem` (`src/main/adapters/remote-control/identity.ts:27-57`). Das Fenster bekommt Fingerabdruck und das Merkmal „eigenes Zertifikat“ (`src/main/adapters/remote-control/index.ts:208`).
- Die drei Dateien bleiben unter `~/.minimap-remote/`. Sie tragen keine Rechte eines Geräts und wandern nicht mit dem Bestand ins Profil.
- **Offen (P1-3, letzter Satz).** Wer in diesen Ordner schreiben kann, kann den Schlüssel des Servers bestimmen. Mit dem Schlüssel und einer Stellung im Netz liest er ein Gerätetoken mit; das ist derselbe Weg vom Konto ins Netz wie beim Bestand. E169 deckt ihn nicht.
- **Nachtrag vom 25. Dezember 2026 (E188; Befunde N7 und N13).** Der Nutzer hat entschieden: Ein Wechsel, den Minimap nicht selbst erneuert hat, braucht die Bestätigung des Besitzers. Was das nicht leistet, steht in ADR `0054`, „Folgen“:
  - Es erkennt einen Tausch, nicht das Lesen von `local.pem`. Wer den Schlüssel liest, braucht keinen Tausch.
  - Fingerabdruck und Zertifikat liegen im selben Konto; ein Prozess dort kann beide ändern (E84).
  - Fehlt der gespeicherte Fingerabdruck, während der Bestand Geräte nennt, gilt der strengste Wert: kein Start ohne Bestätigung (A28; agenten-zugriff/63, Kriterium 4).
  - Der Ordner hängt am Konto, nicht am Profil (`join(homedir(), '.minimap-remote')`, `src/main/adapters/remote-control/index.ts:323`); der Fingerabdruck liegt je Profil. Erneuert ein Profil das Zertifikat, fragt das andere nach (agenten-zugriff/63, Kriterium 5).
  - Rechte der Dateien unter Windows: agenten-zugriff/63, Kriterium 6; nicht gemessen.
- **Empfehlung.** Der Fingerabdruck des zuletzt benutzten Zertifikats steht im Profil. Weicht er beim Einschalten ab, startet Remote Control nicht still: Das Fenster nennt den Zustand als Wort, und erst die Bestätigung des Besitzers übernimmt das neue Zertifikat. Ticket: agenten-zugriff/63, `needs-info` bis zur Entscheidung.

## 16. Protokoll der Handlungen eines Geräts; Entfernen ohne laufenden Server

**Protokoll (P2-2).** Heute hält nichts fest, was ein Gerät getan hat. Das Journal aus E84 schreibt Erteilungen, keine Aufrufe. Offen ist, ob es ein Protokoll geben soll und wo.

- **Empfehlung:** ein eigenes Protokoll im Profil neben dem Journal, mit denselben Regeln (nur anhängen, Grenze, nur vorwärts). Je Aufruf mit Wirkung eine Zeile: Zeit, Kennung des Geräts, Operation, Session, Ergebnis als Wort. Nie Text, Taste oder Token. Lesende Aufrufe schreiben nichts.
- **Warum nicht im Journal:** Tasten ins Terminal sind viele Zeilen; sie würden die Erteilungen aus der laufenden Datei drängen.
- Ticket: agenten-zugriff/62, `needs-info` bis zur Entscheidung.

**Nachtrag vom 25. Dezember 2026 (E188, E203, E208; Befunde N12 und N15).**

- Das Protokoll ist entschieden (E188). Es hängt an agenten-zugriff/60 und 61, weil es deren Operationen prüft.
- **„Zuletzt gesehen“ (E203).** Lesende Aufrufe schreiben weiter keine Zeile. Jeder Aufruf mit gültigem Gerätetoken setzt aber den Zeitpunkt „zuletzt gesehen“ am Gerät, und das Fenster zeigt ihn je Gerät (agenten-zugriff/62, Kriterium 4). Ein gestohlenes Token, das nur liest, zeigt sich so.
- **Ohne Fenster.** Die Freigabe gehört keinem Fenster (`src/main/remote-control/shares.ts:2-3`). Remote Control läuft, solange der Kern lebt und sein Schalter an ist; ohne Fenster liest ein Gerät nur (E203; agenten-zugriff/53, Kriterium 5).
- **Grenze je Gerät (E208).** Ein Aufruf über der Grenze steht im Protokoll, höchstens eine Zeile je Gerät und Minute (agenten-zugriff/62, Kriterium 2).

**Entfernen, während Remote Control aus ist (P2-2).** Heute antwortet die Verwaltung ohne laufende Freigabe `off` (`src/main/ipc/routes/remote-control.ts:309-312`; `PR:src/main/remote-control/shares.ts:39-41`): Ein einzelnes Gerät lässt sich nur entfernen, während der Server läuft. Mit dem Bestand als Teil des Kerns fällt das weg: Auflisten, Entfernen und Rechte ändern gehen ohne Server (agenten-zugriff/59, Kriterium 7). Das ist aus E149 abgeleitet, nicht eigens entschieden.

## 17. Grenzwerte

Der Nutzer hat die Werte des heutigen Codes als Startwerte gesetzt. Alle stammen vom Server von Remote Control; der Loopback-Listener setzt heute keine (`src/main/adapters/mcp-http/http-host.ts:178-210`).

| Grenze | Wert | Fundstelle | Gilt künftig für |
| --- | --- | --- | --- |
| Rumpf einer Anfrage | 32 768 Bytes, nur mit `Content-Length` | `src/main/adapters/remote-control/index.ts:62-64` | Server im LAN wie heute; `/api/v1` auf Loopback |
| Offene Verbindungen | 64 | `index.ts:351` | Server im LAN wie heute; auf Loopback 64 offene Aufrufe und Ströme von `/api/v1`, `/mcp/*` zählt nicht mit |
| Ganze Anfrage | 10 s (`requestTimeout`) | `index.ts:346` | beide Listener |
| Kopfzeilen | 5 s (`headersTimeout`) | `index.ts:346` | beide Listener |
| TLS-Handschlag | 5 s (`handshakeTimeout`) | `index.ts:346` | nur der Server im LAN; Loopback spricht kein TLS |
| Leerlauf einer Verbindung | 15 s | `index.ts:352` | Server im LAN wie heute; auf Loopback nur Verbindungen von `/api/v1` |
| Lebenszeichen im Strom | alle 5 s | `src/main/adapters/remote-control/stream.ts:32` | beide; hält den Strom unter dem Leerlauf |
| Fehlversuche beim Koppeln | fünf je Einladung | `src/main/adapters/remote-control/identity.ts:61`, `:135-138` | Server im LAN, mit #358 |
| Einmalcode | 30 Minuten, einmal | `identity.ts:95`, `:139` | Server im LAN wie heute |
| Lebensdauer eines Gerätetokens | 90 Tage ab der Kopplung | `identity.ts:147` | wie heute; neu auch beim Lesen begrenzt (E169) |
| Gekoppelte Geräte | 16 | `identity.ts:134` | wie heute |
| Zeile an der lokalen Tür, zum Vergleich | 8 MiB | `src/shared/agent-api/door-frames.ts:22` | unverändert |

- **Folge der Rumpfgrenze.** Eine Eingabe über 32 768 Bytes geht über die CLI, nicht über HTTP. „Dieselbe Operation über beide Wege“ gilt bis zu dieser Größe.
- **Warum Leerlauf und Zahl der Verbindungen auf Loopback nur für `/api/v1` gelten.** Beide wären sonst Grenzen des ganzen Listeners. Ein MCP-Strom ohne Ereignis hat kein Lebenszeichen und endete nach 15 s.
- **Zeilen.** Die Fundstellen der Tabelle sind am 25. Dezember 2026 am Code dieses Branches nachgezogen (dritte Prüfung, Stichprobe 15 bis 18); seit #358 in `main` steht, liegen alle im selben Stand.
- **Ohne Zahl bleiben** (Stand 24. Dezember): Aufträge und Starts je Gerät und Zeit (der Code hat keine Grenze; davor steht nur die Schreibreservierung je Session) und die Größe des Puffers für `missed` (agenten-zugriff/38).

**Nachtrag vom 25. Dezember 2026 (E197, E208; Befunde N1 und N10).** Die Zeile „Leerlauf einer Verbindung“ gilt auf Loopback nur noch, solange kein Handler arbeitet und kein Strom offen ist; das Lebenszeichen hält den Strom nicht mehr unter dem Leerlauf, es lässt den Aufrufer eine tote Verbindung erkennen. Dazu kommen:

| Grenze | Wert | Herkunft | Ticket |
| --- | --- | --- | --- |
| Frist eines Aufrufs über `/api/v1` | `longestWaitMs` der Operation mit 30 s Zuschlag, sonst 30 s | E197; die Zahlen sind ein Vorschlag nach `doorAnswerWithin` (`PR351:src/shared/agent-api/door-connection.ts:20-23`). Die längste Wartezeit einer Operation in #351 sind 30 s (`MAX_WAIT_MS`, `PR351:src/shared/interactions/interaction.ts:39`) | agenten-zugriff/55, Kriterium 4 |
| Offene Aufrufe und Ströme je Aufrufer | 16 von 64 | Vorschlag | agenten-zugriff/55, Kriterium 3; 56, Kriterium 4 |
| Größe einer Antwort über `/api/v1` | 4 MiB, darüber `reply-too-large` | Vorschlag nach dem MCP-Gesicht (`MCP_REPLY_MAX_BYTES`, `src/shared/mcp/tool-content.ts:26`) | agenten-zugriff/52, Kriterium 7 |
| Ungesendete Zeilen je Strom | 1 MiB, darüber `missed` und eine neue Momentaufnahme | Vorschlag. Der Strom zum Handy lässt heute eine Zeile aus, wenn der Leser nicht nachkommt (`writableNeedDrain`, `src/main/adapters/remote-control/stream.ts:24`); das geht nur, weil er allein „geändert“ meldet | agenten-zugriff/56, Kriterium 6 |
| Verbindungen je Absender am Server im LAN | 8 von 64 | Vorschlag. Der Server zählt vor der Anmeldung (`maxConnections = 64`, `src/main/adapters/remote-control/index.ts:351`) | agenten-zugriff/58, Kriterium 5 |
| Fehlversuche ohne offene Einladung | höchstens eine Zeile im Protokoll je Absender und Minute | Vorschlag | agenten-zugriff/58, Kriterium 2 |
| Aufträge je Gerät | 30 je Minute | E208 | agenten-zugriff/49, Kriterium 7 |
| Starts je Gerät | 6 je Minute | E208 | agenten-zugriff/49, Kriterium 7 |

**Runde 21 (E224).** Der Nutzer hat die Zahlen gesetzt, die die Tabelle „Vorschlag“ nennt: 16 Aufrufe je Aufrufer, 30 s Zuschlag und 30 s Vorgabe, 4 MiB je Antwort, 1 MiB je Strom, 8 Verbindungen je Absender im LAN. E224 fasst die vorletzte Zahl als „1 MiB je Rahmen eines Stroms“; die Tabelle und agenten-zugriff/56, Kriterium 6, begrenzen die ungesendeten Zeilen je Strom (ADR `0054`, „Offen“). Vorschlag bleibt die eine Zeile je Absender und Minute für Fehlversuche ohne offene Einladung.

Alle Zahlen sind Startwerte nach A26; gemessen ist keine. Ohne Zahl bleibt der Puffer für `missed` an der lokalen Tür (agenten-zugriff/38). „Privat“ bleibt für den Server im LAN, was RFC 1918 nennt; dazu gibt es keine Entscheidung.

## 18. Befunde der ersten Prüfung

Bericht: [Prüfung der Qualitätsmerkmale](j-pruefung-http-remote-control.md). „Vorschlag“ heißt: steht im Entwurf, der Nutzer hat es nicht eigens entschieden.

| Befund | Stand | Erledigt durch, oder offen mit Grund |
| --- | --- | --- |
| P1-1 Auftrag in Terminal-Sessions ohne benannte Folge | erledigt | E167; A11 und der Punkt „Auftrag von einem Gerät“ im Plan; ADR `0054`, „Geräte im LAN“. In `docs/remote-control.md` und ADR `0053` kommt der Satz mit agenten-zugriff/61, Kriterium 6, weil beide erst mit #358 in `main` stehen |
| P1-2 „Gurt“ gilt nicht für ein Gerät | erledigt | E167; agenten-zugriff/49, Kriterium 3 („jede Operation ohne ihr Recht direkt rufen“, `critical`) |
| P1-3 Gerätebestand als Weg vom Konto ins Netz | teils | Bestand: E169; agenten-zugriff/58, Kriterium 4, und 59, Kriterien 3 bis 5; Teil 14. Abgeleitet, nicht eigens entschieden: „ein Recht ohne Zeile gilt als aus“. **Offen:** `cert.pem` und `key.pem` (Teil 15, agenten-zugriff/63); der Nutzer hat dazu nichts entschieden |
| P1-4 A24 kennt `device` nicht | erledigt | E168; A24 im Plan; Teil 13; agenten-zugriff/60, Kriterien 3 und 5, und 61, Kriterien 3 und 4. **Nachzuziehen:** sessions/71, Kriterien 2 und 3, und agent-harness/11, Kriterium 4, nennen das Gerät noch nicht |
| P1-5 `minimap serve --http` unbestimmt | erledigt | E170; ADR `0054`, „`minimap serve --http`“; agenten-zugriff/55, Kriterium 6. Vorschlag: Exitcode ungleich 0, wenn schon ein Kern läuft |
| P1-6 Gekoppelte Schalter | erledigt | E171; ADR `0054`, „Schalter und Zustände“; agenten-zugriff/55, Kriterien 5 und 7, und 56, Kriterium 3. Vorschlag: die Wörter des Zustands und der neue Grund `connection-reset`, auch für einen Aufruf, der das Tor schon erreicht hat (`server-disabled` heißt weiter: nichts lief) |
| P1-7 Plan, Tickets und ADRs auf altem Stand | teils | Tickets 49, 51 bis 53 und 55 bis 61 berichtigt; ADR `0054` überarbeitet; im Plan A11, A24, die Zeile `device` und die Punkte darunter. **Offen:** einzelne Sätze im Plan (A2, A26, die Zeile der ADRs); welcher ADR E148 und E149 trägt. Vorschlag: `0054` die Seite des Tors, ADR `0053` Server, Kopplung und Adressen |
| P2-1 Grenzen ohne Zahl | teils | Teil 17; ADR `0054`, „Grenzwerte“; agenten-zugriff/55, Kriterium 4. **Offen:** Aufträge je Gerät und Zeit, Puffer für `missed`; „privat“ bleibt RFC 1918 |
| P2-2 Kein Protokoll der Handlungen; Entfernen nur bei laufendem Server | teils | Entfernen: agenten-zugriff/59, Kriterium 7. **Offen:** das Protokoll (Teil 16, agenten-zugriff/62) |
| P2-3 Regeln gegen Browser nur als Merkposten | erledigt | ADR `0054`, „Regeln gegen Browser“; agenten-zugriff/52, Kriterien 3 und 4, und 55, Kriterien 2 und 3 |
| P2-4 Umzug des Gerätebestands | teils | Verbleib der alten Datei: Teil 14; agenten-zugriff/59, Kriterium 5. **Offen:** Jedes Gerät koppelt einmal neu; das braucht die Bestätigung des Nutzers |
| P2-5 Zwei unbestimmte Fälle | offen | Abbruch der Verbindung: Vorschlag in ADR `0054` und agenten-zugriff/61, Kriterium 5 (der Aufruf läuft zu Ende, die Reservierung fällt mit dem Handler). Verworfene Tasten am Fenster: betrifft jeden automatischen Auftrag, nicht nur den vom Gerät (`src/shared/sessions/session-access.ts:418`), und gehört zu sessions/71; nicht entschieden |
| P2-6 Kompatibilität | teils | `localhost:<Port>` bleibt als `Host` erlaubt, Beispiele nennen `127.0.0.1` (ADR `0054`; agenten-zugriff/57, Kriterium 2). Kriterien je System: agenten-zugriff/55, Kriterium 8. **Offen:** Der Auftrag ins Terminal erkennt nur die Eingabe von Claude Code; agenten-zugriff/60, Kriterium 4, macht die Erkennung zu Daten je Anbieter, baut aber keinen weiteren |

**Stand nach Runde 18 (24. Dezember 2026).** Drei der offenen Punkte hat der Nutzer entschieden; die Zeilen oben nennen den Stand davor. P2-4: Jedes Gerät koppelt nach dem Umzug einmal neu (E187). P2-2: Handlungen eines Geräts stehen in einem eigenen Protokoll, nur mit Wirkung, nie mit Inhalt (E188, agenten-zugriff/62). P1-3: Ein fremder Wechsel des Zertifikats braucht die Bestätigung des Besitzers (E188, agenten-zugriff/63). `/projects` und `/offer` verlangen „Sessions starten“, und offene Freigaben sieht ein Gerät nur mit „Zusatzrechte“, wie Pull Request #358 es baut.

Nicht gelesen für diese Nachführung: die Handyseite von #358 (`src/renderer/src/phone/`), `src/main/remote-control/` außer `terminal.ts`, `native-chat.ts`, `shares.ts` und den ersten Zeilen von `session-start.ts` und `starts.ts`, alle Tests, Pull Request #351. Nichts ist ausgeführt.

**Stand nach der zweiten Prüfung (25. Dezember 2026).** Die zweite Prüfung nennt P1-4, P1-7, P2-1, P2-5 und P2-6 als nur zum Teil behoben. Ihr Stand und der der neuen Befunde steht in Teil 19; die Tabelle oben bleibt, wie sie am 24. Dezember war. Ihre Kriteriennummern für agenten-zugriff/55, 56, 58 und 61 meinen die Zählung von damals; in Teil 17 ebenso.

## 19. Befunde der zweiten Prüfung

Bericht: [Zweite Prüfung](l-zweite-pruefung-http-remote-control.md), vollständig im Repository (E195). Der Nutzer hat ihre Fragen am 25. Dezember 2026 entschieden (E195 bis E208). „Vorschlag“ heißt wie in Teil 18: steht im Entwurf, der Nutzer hat es nicht eigens entschieden; die Liste steht in 19.3 und in ADR `0054`, „Offen“.

Kriterien sind gezählt wie im erzeugten Ticket, ab 1. In agenten-zugriff/55 hat sich die Zählung geändert: 1 Tokens und Ordner, 2 Regeln gegen Browser (früher 2 und 3), 3 Grenzen der Anfrage (früher 4), 4 Dauer eines Aufrufs (neu), 5 Schalter, 6 `serve --http`, 7 Stoppen und Zustände, 8 je System.

### 19.1 Neue Befunde

| Befund | Stand | Stelle |
| --- | --- | --- |
| N1 Leerlauf trennt arbeitende Handler | erledigt | E197. ADR `0054`, „Dauer eines Aufrufs“ und „Grenzwerte“; Teil 17, Nachtrag. agenten-zugriff/55, Kriterium 4 (`critical`; Test mit einer Operation, die nach 20 s antwortet); 56, Kriterium 2. Vorschlag: 30 s Zuschlag, 30 s Vorgabe, Name und Klasse des Grunds |
| N2 Kein Ordner für ein Token mit Lauf | erledigt | E198. ADR `0054`, „Ordner des Aufrufs“ und „Entscheidung“ (`{ operation, input, folder }`). agenten-zugriff/52, Kriterien 1 und 6 (`critical`); 55, Kriterium 1; 57, Kriterium 2 |
| N3 (a) Umgebung eines Geräts | erledigt | E199. ADR `0054`, „Umgebung eines Geräts“; Teil 13.4. agenten-zugriff/49, Kriterien 1 und 5; agenten-zugriff/54, Kriterium 1; sessions/72, Kriterium 1. Vorschlag: der Grund `no-window`; Pull Requests nur für offene Projekte |
| N3 (b) Liste als Verweis statt Kennungen | erledigt; die drei Angaben haben seit E219 Kennungen (19.6) | E200. ADR `0054`, „Feste Liste je Gerät“; Teil 13.1 bis 13.3. agenten-zugriff/49, Kriterien 2 und 4; 53, Kriterium 3; git/14 und sessions/81, Hinweis. Offen mit Vorschlag: die drei Angaben ohne Kennung (13.3; agenten-zugriff/53, Kriterium 6) und der Name `remote.projects` |
| N4 Fenster gegen Gerät, Gerät gegen Gerät | erledigt | E201. ADR `0054`, „Fenster und Gerät in derselben Session“ (zwei Tabellen). sessions/71, Kriterien 2 und 3; agent-harness/11, Kriterium 4; agenten-zugriff/60, Kriterium 5; 61, Kriterien 4 und 5. Vorschlag: Lenken und Antworten ohne eigene Reservierung; während ein Auftrag in ein Terminal getippt wird, bekommt ein Gerät den Grund für eine veraltete Fassung, nicht `session-busy` |
| N5 `localhost` und `::1` | erledigt | E196. ADR `0054`, „Beide Loopback-Adressen“, Regel 1, „Verworfen“ und „Folgen“. mcp-server/18 (ausgelieferter Endpunkt); agenten-zugriff/55, Kriterien 2, 7 und 8; 57, Kriterien 1 und 2 |
| N6 Widerruf im Abgleich | erledigt | E207. Teil 14, Nachtrag; ADR `0054`, „Gerätebestand“ und „Folgen“. agenten-zugriff/59, Kriterium 3, mit zwei Testfällen |
| N7 Grenze des Schutzes für das Zertifikat | erledigt | Teil 15, Nachtrag; ADR `0054`, „Folgen“ und „Protokoll und Zertifikat“. agenten-zugriff/63, Kriterien 4 (fehlender Fingerabdruck) und 5 (zwei Profile); Hinweis des Tickets |
| N8 `connection-reset`, begonnene Aufrufe, „Token erneuern“, Ende des Kerns | erledigt; (d) als Vorschlag | E202. ADR `0054`, „Schalter und Zustände“ und „Verworfen“. agenten-zugriff/52, Kriterium 2 (jeder Grund hat eine Klasse); 55, Kriterium 7; 56, Kriterium 3. Vorschlag zu (d): Das Ende des Kerns zählt wie ein Stoppen |
| N9 `serve --http` und ein späteres Fenster; Name der Einstellung; Blocker | (c) erledigt, (a) und (b) als Vorschlag | E208 (Exitcode). ADR `0054`, „`minimap serve --http`“ und „Offen“. agenten-zugriff/55, Kriterien 5 und 6; Blocker agenten-zugriff/33. Vorschlag: der Schlüssel `agentApiHttp`; „für diesen Lauf an“ neben der Einstellung |
| N10 Anteil je Aufrufer, Verbindungen vor der Anmeldung, langsamer Leser, Antwortgröße, Fehlversuche | erledigt, Zahlen als Vorschlag | Teil 17, Nachtrag; ADR `0054`, „Grenzwerte“. (a) agenten-zugriff/55, Kriterium 3, und 56, Kriterium 4; (b) 58, Kriterium 5; (c) 56, Kriterium 6; (d) 52, Kriterium 7; (e) 58, Kriterium 2 |
| N11 Rahmen der Ströme; Gerät bei `mcpServerMinimap` aus | erledigt | (a) agenten-zugriff/53, Kriterium 4; ADR `0054`, „Geräte im LAN“. (b) agenten-zugriff/49, Kriterium 1 (Testfall); ADR `0054`, „Schalter und Zustände“ |
| N12 Lesen ohne Spur; Remote Control ohne Fenster | erledigt; ein Punkt als Vorschlag | E203. Teil 16, Nachtrag; ADR `0054`, „Sichtbarkeit“. agenten-zugriff/62, Kriterium 4; 53, Kriterium 5; 49, Kriterium 5. Vorschlag: wo der Zeitpunkt liegt; ob `core.status` nennt, dass Remote Control ohne Fenster läuft |
| N13 Kriterien je System | erledigt, nichts gemessen | agenten-zugriff/55, Kriterium 8 (auch: ein zweiter Bind scheitert); 56, Kriterium 7; 57, Kriterium 4; 59, Kriterium 8; 63, Kriterium 6. Die Zugriffslisten unter Windows sind nicht gemessen |
| N14 (a) Plan: ein Gerät „wartet“ bei einem Entwurf | erledigt | E221: Der Auftrag wird abgewiesen, wie heute. agenten-zugriff/60, Kriterium 4; ADR `0054`, Tabelle zur Terminal-Session; der Plan sagt im Abschnitt „Session-Kern“ jetzt „abgewiesen“ |
| N14 (b) `native.remote` in 6.1 und 6.2 | erledigt | Nachträge in 6.1 und 6.2; Teil 11, Nachtrag |
| N14 (c) welcher ADR E148 und E149 trägt | erledigt | E208. ADR `0054`, „Geräte im LAN“, erster Absatz; agenten-zugriff/61, Kriterium 7 |
| N14 (d) Zeile `A28` im Plan | erledigt | ADR `0054`, „Folgen“, nennt Schritt 11 für A28; agenten-zugriff/55, 59, 62 und 63 tragen A28. Die Zeile im Plan nennt die Schritte 5, 7 und 11 |
| N14 (e) `/pair`, `/health`, Seite | erledigt | E206. ADR `0054`, „Geräte im LAN“; Teil 13.2; agenten-zugriff/50, Kriterium 2; 53, Kriterium 2; 61, Kriterium 1 |
| N14 (f) agenten-zugriff/49 als Schritt 3 | erledigt | Das Ticket steht in Schritt 11. Der Plan sagt bei Schritt 3: „`device` kommt mit Schritt 11“ |
| N15 (a) Test gegen die Erhebung | erledigt | agenten-zugriff/49, Kriterium 2: die Liste als Daten im Ticket, der Regeltest vergleicht damit |
| N15 (b) Vorsilben und Leerraum | erledigt | agenten-zugriff/60, Kriterium 3 (die Operation kürzt selbst; Test mit führendem Leerraum); sessions/94, Kriterium 1 (Anfänge als Daten je Anbieter, Vorschlag) |
| N15 (c) Blocker von 62 | erledigt | agenten-zugriff/62 hängt an 60 und 61 |
| N15 (d) Token in der Journey | erledigt | agenten-zugriff/57, Kriterium 1: Das Client-Token legt die Vorbereitung des Tests an, nicht `minimap token create` (E13). Ob der Weg der bestehenden E2E-Tests (`tests/e2e/support/client-tokens-driver.mjs`) gegen `minimap serve` trägt, ist nicht geprüft |
| N15 (e) Token in der Befehlszeile | erledigt | agenten-zugriff/57, Kriterium 2; ADR `0054`, „Folgen“ |
| N16 `fetch` von Node | erledigt | ADR `0054`, Regel 3; agenten-zugriff/55, Kriterium 2 (Testfall: Node `fetch` geht durch) |

### 19.2 Befunde der ersten Prüfung, die die zweite als „teils“ führt, und ihre Anmerkungen

| Befund | Stand | Stelle |
| --- | --- | --- |
| P1-4 A24 kennt `device` nicht | erledigt | sessions/71, Kriterien 2 und 3, und agent-harness/11, Kriterium 4, nennen das Gerät (E168, E201). Fenster gegen Gerät, Gerät gegen Gerät, Lenken und Antworten: ADR `0054`, „Fenster und Gerät in derselben Session“. A24 im Plan nennt E168 und E201 |
| P1-7 Plan, Tickets und ADRs auf altem Stand | Tickets und Erhebung erledigt; Plan bis auf den Rest in P2-9 der dritten Prüfung | sessions/72, Kriterium 1; agenten-zugriff/54, Kriterium 1; sessions/93, Kriterium 2 (`sessions.typePrompt` nur vom Menschen, E194, E200); Nachträge in 6.1, 6.2 und 11. Im Plan nachgezogen: A3, A23, A24, die Zeile A28 und die Zeile der ADRs. Den Rest führt 19.5 unter P2-9 |
| P2-1 Grenzen ohne Zahl | erledigt | E197, E208 und E224; Teil 17, Nachtrag; ADR `0054`, „Grenzwerte“. Die Namen der Gründe legt das bauende Ticket fest (E224). Offen: „privat“ bleibt RFC 1918 ohne Entscheidung; der Puffer für `missed` an der lokalen Tür |
| P2-5 Zwei unbestimmte Fälle | erledigt; LAN als Vorschlag | Abbruch durch den Aufrufer auf Loopback: E197; agenten-zugriff/55, Kriterium 4. Verworfene Tasten am Fenster: E204; sessions/71, Kriterium 6. Abbruch im LAN: agenten-zugriff/61, Kriterium 6, weiter ein Vorschlag |
| P2-6 Kompatibilität | erledigt | `localhost`: E196 (N5). Andere Anbieter: E205; sessions/94; agenten-zugriff/60, Kriterium 4. Kriterien je System: N13 |
| P1-2, Anmerkung: A23 endet mit „Gurt“ | erledigt | ADR `0054`, „Geräte im LAN“, nennt die Ausnahme für `device` (E167); A23 im Plan endet jetzt mit „außer für `device`“ |
| P1-3, Anmerkung | erledigt | N6 und N7 |
| P1-5, Anmerkung | erledigt | N9; E223 („für diesen Lauf an“) und E224 (Schlüssel `agentApiHttp`) |
| P1-6, Anmerkung | erledigt | N8 und N11 |
| P2-2, Anmerkung | erledigt | N12 |

### 19.3 Vorschläge dieser Fassung, vom Nutzer nicht eigens entschieden

Dieselbe Liste führt ADR `0054` unter „Offen“.

1. Name und Klasse der Gründe für die abgelaufene Frist, „Rumpf zu groß“, „zu viele Aufrufe“ und die Grenze je Gerät; `no-window` als Grund des Tors für ein Gerät.
2. Zahlen: 16 je Aufrufer, 30 s Zuschlag und 30 s Vorgabe, 4 MiB je Antwort, 1 MiB je Strom, 8 Verbindungen je Absender im LAN.
3. Der Schlüssel `agentApiHttp` und die sechs Wörter des Zustands.
4. `serve --http`: „für diesen Lauf an“ gilt bis zum Ende des Kerns; das Ausschalten im Fenster beendet es für den Lauf.
5. Das Ende des Kerns zählt für `/api/v1` wie ein Stoppen.
6. Abbruch der Verbindung im LAN: Der Auftrag läuft weiter.
7. Die Kennung `remote.projects`.
8. Drei Angaben ohne Kennung (13.3) als Felder von `pullRequests.inspect` und `remote.projects`.
9. Neuer Worktree und Verknüpfung mit einem Pull Request als Eingaben von `sessions.start`.
10. Pull Requests und das Angebot vor einem Start nur für offene Projekte.
11. Lenken und Antworten nehmen keine eigene Reservierung; ein Auftrag vom Gerät in einen unbeaufsichtigten Lauf wird vorgemerkt. Während ein Auftrag des Besitzers in ein Terminal getippt wird, bekommt ein Gerät den Grund für eine veraltete Fassung (heute `busy`, `exclusively` in `src/main/remote-control/terminal.ts`); `session-busy` schließt E201 aus, und vorgemerkt wie die Tasten am Fenster (E204) wird nicht.
12. Bei einem Entwurf in der Eingabe eines Terminals wird der Auftrag vom Gerät abgewiesen (der Plan sagt „wartet“).
13. Anfänge eines Auftrags (`!`, `/`, `#`) als Daten je Anbieter.
14. Wo „zuletzt gesehen“ liegt und wie oft es gespeichert wird; ob `core.status` Remote Control ohne Fenster nennt.

Stand nach Runde 21 (E219 bis E224, E234 bis E236): Welche dieser Punkte entschieden sind und welche Vorschlag bleiben, steht in 19.6.

### 19.4 Nicht gelesen und nicht gemessen

- Nicht gelesen: die Handyseite (`src/renderer/src/phone/`), alle Tests außer `tests/e2e/support/client-tokens-driver.mjs`, ADR `0053` und `docs/remote-control.md` über die Kopfzeilen hinaus.
- Nicht gemessen: die Zugriffslisten eines Profilordners und von `~/.minimap-remote/` unter Windows; wie `localhost` unter macOS und Linux auflöst; welche Status `curl --retry` wiederholt; ein Pfad mit Zeichen außerhalb von ASCII in `X-Minimap-Folder`.
- Übernommen, nicht wiederholt: die Messungen der zweiten Prüfung (Leerlauf von Node, `::1` unter Windows, Kopfzeilen von `fetch` in Node).
- Nicht geprüft: die Form der Ausgabe von `pullRequests.inspect` und der Eingabe von `sessions.start` im Katalog; beide gibt es erst mit git/14 und den Tickets des Session-Kerns.
- Nichts ist ausgeführt, keine App gestartet, kein Profil gelesen.

### 19.5 Befunde der dritten Prüfung

Bericht: [Dritte Prüfung](n-dritte-pruefung-http-remote-control.md): kein P0, fünf P1 (B1 bis B5), alle zu Geräten am Tor, neun P2. Der Nutzer hat am 25. Dezember 2026 entschieden (Runde 21: E219 bis E224, E229, E230, E234 bis E236). Das Gate ist geteilt (E229): agenten-zugriff/52, 55 bis 59 und 63 sind freigegeben; 49, 53 und 60 bis 62 bleiben gesperrt, bis eine schmale Nachprüfung gegen B1 bis B5 besteht (E230). Kriterien sind gezählt wie im erzeugten Ticket, ab 1.

| Befund | Stand | Stelle |
| --- | --- | --- |
| B1 Der Leseweg eines Terminals hat kein Kriterium | erledigt als Kriterium; die Form als Strom ist ein Vorschlag | agenten-zugriff/60, Kriterium 8: `remote.screen` antwortet mit Momentaufnahme und Fassung und meldet jede Änderung; `remote.input` prüft gegen diese Fassung; kein Weg ruft `connection.screen()` oder `terminals.observeOutput` direkt. agenten-zugriff/53 hängt an 60 und nennt im Hinweis, dass `sessions.timeline` Terminals abweist. ADR `0054`, „Fenster und Gerät in derselben Session“, Punkt „Die Fassung“ unter der Tabelle zur Terminal-Session, und „Offen“ (Form von `remote.screen`) |
| B2 Aufrufe ohne Session oder Projekt: `/pulls` und `remote.projects` | entschieden (E235) | `remote.projects` verlangt nur die Kopplung, antwortet ohne Umgebung und nennt Kennung und Name; Angaben zum Starten nur mit „Sessions starten“. `/pulls` ruft je offenem Projekt `pullRequests.list`. ADR `0054`, „Umgebung eines Geräts“ (dritter Punkt) und Tabelle der festen Liste. agenten-zugriff/49, Kriterien 1, 2 und 5; 53, Kriterium 3 (baut die Operation); 61, Kriterium 1 (Angaben zum Starten) |
| B3 „In neuem Chat fortsetzen“ ohne Kennung | entschieden (E236) | Eingabe `source` von `sessions.start`, für jeden Aufrufer mit `control`; ein Gerät braucht „Sessions starten“. Zeile in 13.3. ADR `0054`, „Feste Liste je Gerät“, Zeile „Sessions starten“ und Punkt „Eingaben von `sessions.start`“. sessions/73, Kriterium 1 (baut die Eingabe); agenten-zugriff/49, Kriterium 2; 61, Kriterium 1 (Test je Eingabe von `/start`). Offen außerhalb dieser Erhebung: Der Fenstereintrag `sessions.handover` fehlt in der [Erhebung der Sessions](b-sessions.md) |
| B4 „Kein Weg am Tor vorbei“ nur durch Suche nach Namen belegt | erledigt als Kriterium | agenten-zugriff/61, Kriterium 8: eine Regel über die Importe von `src/main/remote-control/` und `src/main/adapters/remote-control/`, mit Gegenprobe und einer Liste benannter Ausnahmen (nur `/pair`, `/health`, die Seite). ADR `0054`, „Geräte im LAN“, dritter Punkt |
| B5 Vorgemerkter Auftrag eines Geräts in vier Lagen | entschieden (E234) | (a) Gerät entfernt oder Recht verloren: Der Auftrag verfällt und steht im Protokoll: agenten-zugriff/61, Kriterium 6; 49, Kriterium 6; 62, Kriterium 2. (b) Fenster schließt: Er bleibt, der Kern hält ihn, solange er läuft; die offene Umgebung ist bei der Annahme geprüft: 61, Kriterium 6; 49, Kriterium 5. (c) Unbeaufsichtigter Lauf: abgewiesen, nicht vorgemerkt, wie heute: 61, Kriterium 2. (d) Die Folgenummer wird bei der Annahme geprüft: 61, Kriterien 5 und 6. Je Lage ein Testfall in der Prüfzeile von 61, Kriterium 6 (Lage c: Kriterium 2). ADR `0054`, „Fenster und Gerät in derselben Session“, Punkte „Unbeaufsichtigter Lauf“ und „Vorgemerkter Auftrag eines Geräts“ |
| P2-1 Folgenummer und Lauf-Kennung | erledigt | agenten-zugriff/61, Kriterium 5: Die Folgenummer ist `messageVersion`, laufender Text entwertet sie nicht; Testfall „Auftrag nach weiterem Text des Laufs“. Der Handler für `device` vergleicht sie selbst und gibt `sessions.steer` die Kennung des Laufs. Hinweis in agent-harness/11. ADR `0054`, Punkt „Veralteter Stand“ (der Verweis nennt jetzt 61, Kriterium 5) |
| P2-2 `writable` und die sechs Gründe der Seite | erledigt | agenten-zugriff/61, Kriterium 4: `writable` ist genau dann wahr, wenn das Tor einen Auftrag jetzt annähme, auch zum Vormerken; Regeltest: Jeder Grund des Tors hat genau einen Grund der Seite. ADR `0054`, Punkt „Was die Seite als beschreibbar zeigt“ |
| P2-3 (a) Testfall „Fenster tippt, Gerät sendet eine Taste“ | erledigt | agenten-zugriff/60, Kriterium 5, Prüfzeile: mit der Fassung von davor veraltet, mit der neu gelesenen geschrieben |
| P2-3 (b) Zeilen für den Halter `plugin` und für `unreconciled` | zum Teil | ADR `0054`, Tabelle zur nativen Session: `plugin` steht in der Zeile von `minimap-agent` und `external` (A24); neue Zeile für einen nicht abgeglichenen Lauf mit dem Auftrag (A24, E105). agenten-zugriff/61, Kriterium 4, zwei Testfälle. Offen: Was `sessions.interrupt` und `sessions.answer` bei einem nicht abgeglichenen Lauf antworten, sagen A24 und E105 nicht; ADR `0054`, „Offen“ |
| P2-4 Status des Grundes für die abgelaufene Frist | erledigt als Kriterium; die Klasse ist offen | agenten-zugriff/52, Kriterium 2: kein Status aus 408, 429, 500, 502, 503 und 504; „der Status folgt der Klasse“ nennt jetzt die zwei Status von `access`. 55, Kriterium 4. ADR `0054`, „Dauer eines Aufrufs“ und „Offen“. Die Namen der Gründe legt das Ticket fest (E224); welche Klasse der Grund bekommt, ebenso |
| P2-5 Ordner mit Umlaut in `X-Minimap-Folder` | offen, als Grenze benannt | Die Kodierung der Kopfzeile ist nicht entschieden. agenten-zugriff/52, Hinweis (Messung) und Kriterium 6 (Testfall: Der Aufruf erreicht diesen Ordner oder endet mit `outside-scope`, nie einen anderen); 57, Kriterium 2 (das Rezept nennt die Grenze). ADR `0054`, „Offen“ |
| P2-6 `sessions.start` für ein Gerät nur nativ; Worktree und Verknüpfung ohne Kriterium | erledigt | agenten-zugriff/49, Kriterium 2, Prüfzeile (Start einer Terminal-Session als Gerät wird abgewiesen). E222: sessions/73, Kriterium 1 (Eingaben für jeden Aufrufer mit `control`); agenten-zugriff/61, Kriterium 1 (Test je Eingabe) |
| P2-7 Zwei Einträge der Liste ohne Kennung, kein Blocker | erledigt | agenten-zugriff/49 hängt an sessions/81; Kriterium 2, Prüfzeile: Der Regeltest vergleicht mit den Kennungen, die jenes Ticket vergeben hat |
| P2-8 Kriterium 6 gegen Kriterium 2 in 53; git/14 nennt die Felder nicht | erledigt in 53; git/14 offen | E219: Die drei Angaben sind Felder von `pullRequests.inspect` und `remote.projects`; die Seite ändert sich nicht. agenten-zugriff/53, Kriterium 6 (ergänzt die zwei Felder, soweit git/14 sie nicht trägt). git/14 selbst nennt die Felder nicht; das Ticket liegt außerhalb dieses Entwurfs |
| P2-9 Veraltete Stellen im Plan und in der Erhebung | Erhebung erledigt; Plan führt der Auftraggeber | Erhebung: 19.1 (N14 a, d, f), 19.2 und die Fundstellen in Teil 17 sind nachgezogen. Plan: E171 nennt jetzt „ersetzt durch E202“, der Abschnitt „Session-Kern“ sagt „abgewiesen (E221)“, Schritt 3 nennt `device` bei Schritt 11 |

Die sieben Fragen des Berichts: 1 ist E234, 2 ist E235, 3 ist E236, 5 ist E222. Ohne Entscheidung bleiben 4 (Form von `remote.screen`, als Vorschlag in agenten-zugriff/60, Kriterium 8), 6 (das Ende des Kerns zählt wie ein Stoppen) und 7 (was als Auftrag für die Grenze je Minute zählt); alle drei stehen in ADR `0054` unter „Offen“.

Die dritte Prüfung hat gemessen, was 19.4 als nicht gemessen nennt: welche Status `curl --retry` wiederholt (408, 429, 500, 502, 503, 504) und wie ein Pfad mit Zeichen außerhalb von ASCII in `X-Minimap-Folder` ankommt (P2-5).

### 19.6 Was Runde 21 ablöst

In Teil 13, dessen Text den Stand vom 25. Dezember vor Runde 21 nennt:

- **13.1 und 13.2, `remote.projects` und `GET /projects`:** Die Operation verlangt nur die Kopplung, nicht „Sessions starten“; nur ihre Angaben zum Starten verlangen das Recht (E235). `GET /pulls` ruft je offenem Projekt `pullRequests.list`.
- **13.2, `GET /offer/<id>`, `GET /pull/<id>` und `GET /pull-sessions/<id>`:** „ohne Kennung“ gilt nicht mehr. Die Sessions eines Pull Requests und Name und Spalte seiner Tickets sind Felder von `pullRequests.inspect`; ob ein neuer Worktree möglich ist, ist ein Feld von `remote.projects` (E219). Keine Antwort nennt einem Gerät einen Pfad.
- **13.2, `POST /start`:** Neuer Worktree, Bezug auf einen Pull Request und `source` sind Eingaben von `sessions.start`, für jeden Aufrufer mit `control`; ein Gerät braucht „Sessions starten“ (E222, E236).
- **13.3:** Die Überschrift „Vorschlag, nicht entschieden“ gilt für keine Zeile mehr.
- **13.4, letzter Punkt:** `/projects` verlangt nur die Kopplung, `/offer` weiter „Sessions starten“ (E235).
- **13.4, „Wo ein Gerät wirkt“:** `no-window` ist ein allgemeiner Grund des Tors (E224).

Von den Vorschlägen aus 19.3 sind entschieden:

- 1, zum Teil: `no-window` ist ein allgemeiner Grund des Tors; die Namen der übrigen Gründe legt das bauende Ticket fest (E224). Die Klasse des Grundes für die abgelaufene Frist bleibt Vorschlag (P2-4).
- 2: die Zahlen (E224). Bei der Grenze je Strom weicht der Wortlaut ab: E224 nennt „1 MiB je Rahmen eines Stroms“, Teil 17 die ungesendeten Zeilen je Strom.
- 3, zum Teil: der Schlüssel `agentApiHttp` (E224). Die sechs Wörter des Zustands bleiben Vorschlag.
- 4: `serve --http` gilt bis zum Ende des Kerns; Ausschalten im Fenster beendet es für den Lauf (E223).
- 7 und 10: `remote.projects` und Pull Requests je offenem Projekt (E235).
- 8: die drei Angaben als Felder (E219).
- 9: neuer Worktree und Bezug auf einen Pull Request als Eingaben von `sessions.start` (E222).
- 11, zum Teil: Ein Auftrag vom Gerät in einen unbeaufsichtigten Lauf wird abgewiesen, nicht vorgemerkt (E234; der Satz in 19.3 nennt den Stand davor). Während ein Auftrag getippt wird, bekommt ein Gerät den Grund für eine veraltete Fassung, und nichts wird vorgemerkt (E220). Dass Lenken und Antworten keine eigene Reservierung nehmen, bleibt Vorschlag.
- 12: Bei einem Entwurf in der Eingabe wird der Auftrag abgewiesen (E221).

Vorschlag bleiben 5, 6, 13 und 14, die 10 s nach einem Abbruch (agenten-zugriff/56, Kriterium 7), dazu aus der dritten Prüfung die Form von `remote.screen` (B1), was als Auftrag für die Grenze je Minute zählt, die Antworten bei einem nicht abgeglichenen Lauf (P2-3) und die Kodierung von `X-Minimap-Folder` (P2-5). Dieselbe Liste führt ADR `0054` unter „Offen“.

### 19.7 Schmale Nachprüfung (25. Dezember 2026)

Die [schmale Nachprüfung](q-nachpruefung-http-remote-control.md) nach E230 ist bestanden: kein P0, kein P1, B1 bis B5 behoben. Ihre elf Hinweise der Stufe P2 sind ohne neue Entscheidung eingearbeitet:

| Hinweis | Erledigt in |
| --- | --- |
| N1, N2 · die Importregel deckt nicht, was der Zusammenbau hineinreicht, und nennt die Ports nicht | agenten-zugriff/61, Kriterium 8: `import type` zählt, hineingereichte Felder sind geprüft, vier Ports ohne Fachdienst sind genannt, `worktrees.ts` zieht aus dem Ordner |
| N3 · Lesen und Schreiben eines Terminals teilen die Fassung | agenten-zugriff/60, Kriterium 8 stellt den Schreibweg mit um; die Suche in 53, Kriterium 6, nimmt den Startweg aus, der mit 61 folgt |
| N4 · Terminals lesen nicht aus `sessions.timeline` | agenten-zugriff/53, Kriterium 1 |
| N5 · Tests von 49 gegen Stellvertreter | agenten-zugriff/49, Hinweis und ein Testfall mit Projekt-Kennung |
| N6 · kein eigenes Recht des Auftrags; Neustart | agenten-zugriff/61, Kriterium 6: Token widerrufen; nach einem Neustart nichts vorgemerkt; die Kennung des Geräts nur im Speicher |
| N7 · die drei Eingaben von `sessions.start` gibt es heute auch am Fenster | sessions/73, Kriterium 1: Quelle aus derselben Umgebung, geschlossene Gründe, `sessionHandover` wiederverwendet |
| N8 · `/start` hat eigene Gründe | agenten-zugriff/61, Kriterium 4 |
| N9 · E200 und A24 im Plan | Zeile E235 nennt E200 als geändert; A24 nennt den Verfall nach E234 |
| N10 · abgewiesene lesende Aufrufe im Protokoll | agenten-zugriff/62, Kriterium 2: Sie schreiben nichts |
| N11 · agenten-zugriff/51 verlangte eine volle Prüfung | Kriterium 5 folgt E230; das Ticket ist geschlossen (E112) |
