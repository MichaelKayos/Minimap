---
title: "SP-02: Quellen und Isolation"
ticket: "design-studio/04"
date: 2026-12-12
---

# SP-02: Quellen und Isolation (Spike 04)

Frage: Welche Netz- und Rechtegrenzen halten für Projekt-HTML, lokale Dev-URL mit HMR und externes HTTPS in einer `WebContentsView` mit eigener Gast-Session? Gemessen auf Windows 11 Pro (10.0.26300) mit Electron 45.7.0 (Chromium 156.0.8078.129). Code und Rohdaten: [`spikes/design-studio-04/`](../../../../spikes/design-studio-04/).

## Ergebnis in Kürze

- **Projekt-HTML: frei (mit Bedingungen).** Eigenes Schema in der Gast-Session, ein Handler für genau eine Datei, Request- und Navigationshaken, alle Rechte abgelehnt und ein Proxy, der alles abweist. So erreichte in der Messung nichts einen Lauscher, auch WebRTC nicht.
- **Lokale Dev-URL: frei (mit Bedingungen).** Dieselben Haken, erlaubt ist nur die registrierte Herkunft und der HMR-WebSocket. Der Proxy wird nur für genau diese Herkunft umgangen. HMR lief, alles andere blieb aus.
- **Externes HTTPS: nur mit Egress-Proxy, sonst aus.** Request-Haken allein halten DNS-Rebinding nicht auf: Ein Name, der auf 127.0.0.1 auflöst, erreichte den internen HTTPS-Server über `fetch`, `img`, `iframe`, `wss`, Service Worker und Top-Level-Navigation. Local Network Access von Chromium löste keine einzige Rechteanfrage aus, auch nicht mit `--enable-features=LocalNetworkAccessChecks` (ob der Testaufbau die Seite wirklich als öffentlich markierte, ist nicht gegengeprüft). Erst ein Proxy im Hauptprozess, der selbst auflöst, die Adresse prüft und zur geprüften Adresse verbindet, hielt alle Wege auf. macOS und Linux sind nicht gemessen: Dort bleibt HTTPS aus, bis derselbe Lauf grün ist.

## Was gelaufen ist und was nur gelesen

| Gelaufen (Windows 11, dieser Rechner) | Nur gelesen oder abgeleitet |
|---|---|
| Lauf `harness.mjs`: 3 Quellarten × Modi `control` (Kontrolle, protokollieren und durchlassen), `hooks` (Request-, Navigations- und Rechtehaken), `full` (Haken plus Session-Proxy und WebRTC-Richtlinie), bei HTTPS zusätzlich `lna` (nur Rechte ablehnen, Local Network Access prüfen; einmal zusätzlich mit `--enable-features=LocalNetworkAccessChecks`), bei Dev zusätzlich `dead` (Proxy auf einen Port ohne Lauscher, Haken nur protokollierend). Grundwahrheit sind rohe TCP- und UDP-Lauscher und die Protokolle der Testserver, nicht die Seite. | macOS und Linux (kein Gerät). **Annahme**: gleiches Verhalten, weil `webRequest`, `setProxy`, `protocol.handle` und die Rechtehaken in `electron.d.ts` ohne Plattformvorbehalt beschrieben sind. Ort, Kamera und Geräte laufen je OS über andere Dienste. |
| Lauf `external.mjs`: externes HTTPS über den Proxy mit echtem DNS (`example.com`, `www.github.com` mit Redirect), Fixture-Zertifikat ohne Annahme, Rebinding-Name am Proxy. | QUIC/HTTP3, DNS über HTTPS und WebTransport hinter dem Session-Proxy: nicht gemessen, nicht nachgelesen. **Annahme**: Chromium schickt über einen HTTP-Proxy kein QUIC und löst Ziele nicht selbst auf. |
| `classify-check.mjs`: Einordnung von 25 Adressformen (Kurzformen, dezimal, hex, oktal, IPv4 in IPv6, `0.0.0.0`, `*.localhost`, Punkt am Ende). | Ziele in 10.x und 169.254.x: nur die Entscheidung der Haken und des Proxys ist gemessen, eine Verbindung dorthin nicht (kein Lauscher in diesen Netzen). |

## Aufbau

- Gast: `WebContentsView` mit `session.fromPartition('ds04-<quelle>-<modus>-<zeit>')` (flüchtig, ohne `persist:`), `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, kein Preload. Eigene App-Daten (`app.setPath('userData', …)`), alle Haken auf der Gast-Session, nicht auf `defaultSession`.
- Projekt-HTML: `ses.protocol.handle('ds-proj', …)`, nicht privilegiert (wie `minimap-preview:` aus ADR 0018). Der Handler liefert nur `ds-proj://t1/index.html`, alles andere 404 und protokolliert.
- Dev-Server: HTTP auf `127.0.0.1:47402` mit HMR-WebSocket `/hmr` (`ws`), `/sw.js`, `/redirect`, `/download`.
- HTTPS: `ext.test:47404` (als „öffentlich“ behandelt) und `rebind.test:47407` (interner HTTPS-Server mit gültigem Testzertifikat für denselben Namen). Namen über `--host-resolver-rules` auf 127.0.0.1; `--ip-address-space-overrides=127.0.0.1:47404=public`, damit Local Network Access den Testserver als öffentlich sieht. Testzertifikat nur im Spike per `setCertificateVerifyProc` angenommen.
- Lauscher: roher TCP-Server `127.0.0.1:47401` (zählt Verbindungen, erste Bytes, TLS-ClientHello mit SNI) und UDP `47406` für STUN.
- Egress-Proxy (`servers.mjs`): CONNECT-Proxy im Hauptprozess. `deny` weist alles ab (Projekt, Dev). `https` löst den Namen selbst auf, ordnet jede Adresse ein (`classify.mjs`), weist private, Loopback-, Link-Local-, CGNAT- und Multicast-Ziele ab, erlaubt nur Port 443 (im Test zusätzlich 47404) und verbindet zur geprüften Adresse, ohne neu aufzulösen.
- Prüfseiten (`fixtures.mjs`): `fetch`, XHR, `img`, `script`, `link rel=stylesheet`, `iframe`, WebSocket, EventSource, `sendBeacon`, `<a ping>`, `preconnect`, `dns-prefetch`, Worker-`fetch`, Formular-POST, WebRTC (STUN über UDP, TURN über TCP), Redirects (auf andere Herkunft, auf `file:`, auf 10.255.255.1), Service Worker mit eigenem `fetch`; Navigationen (Top-Level, Redirect, Meta-Refresh, Unterrahmen, `file:`, eigenes Protokoll, `mailto:`, private IP, Rebinding-Name); Rechte mit Nutzergeste und Fokus.

## Matrix je OS und Quellart

| Quellart | Windows 11 (gemessen) | macOS (nicht gemessen) | Linux (nicht gemessen) |
|---|---|---|---|
| Projekt-HTML (eigenes Schema, eine Datei) | **Frei** mit Policy unten | Frei nach demselben Lauf; laut Doku gleiche APIs | Frei nach demselben Lauf |
| Lokale Dev-URL (`http://127.0.0.1:<port>`, HMR) | **Frei** mit Policy unten | Frei nach demselben Lauf | Frei nach demselben Lauf |
| Externes HTTPS | **Nur mit Egress-Proxy**; ohne Proxy **aus** | **Aus**, bis der Lauf dort grün ist | **Aus**, bis der Lauf dort grün ist |

„Nach demselben Lauf“ heißt: `harness.mjs` und `external.mjs` dort ausführen, die Lauscher müssen in `hooks` und `full` stumm bleiben. Das ist ein Punkt für Ticket 22 (Sicherheits- und Plattform-Gate).

## Was welcher Haken fängt (gemessen)

„Erreicht“ heißt: ein Lauscher oder interner Server hat Bytes gesehen. In `control` erreichte jede Probe ihr Ziel (Positivkontrolle), außer wo anders vermerkt.

### Netz und Unterrahmen

| Probe | Kontrolle | Gefangen von | Schlüpft durch `hooks`? | `full` |
|---|---|---|---|---|
| `fetch`, XHR, `img`, `script`, CSS, EventSource | erreicht | `webRequest.onBeforeRequest` | nein | nein |
| WebSocket zu fremdem Ziel | erreicht (Upgrade-Anfrage) | `onBeforeRequest` (`ws://`) | nein | nein |
| HMR-WebSocket der Dev-URL | offen | erlaubt (Origin + Pfad `/hmr`) | – | offen |
| `sendBeacon`, `<a ping>` | erreicht (POST) | `onBeforeRequest` | nein | nein |
| Worker-`fetch` (Blob-Worker) | erreicht | `onBeforeRequest` | nein | nein |
| Service-Worker-`fetch` | erreicht | `onBeforeRequest` auf der Session; die Anfrage hat **keine `webContentsId`** | nein | nein |
| `iframe` zu fremdem Ziel, Formular-POST in Rahmen | erreicht | `will-frame-navigate` (nicht `onBeforeRequest`: Navigation) | nein | nein |
| Redirect einer Subresource auf andere Herkunft | erreicht | `onBeforeRequest` feuert für das Redirect-Ziel erneut | nein | nein |
| Redirect auf `file:` | Chromium blockt selbst | – | nein | nein |
| Redirect auf 10.255.255.1 | Entscheidung `deny` | `onBeforeRequest` | nur Entscheidung gemessen | dito |
| `preconnect` | in der Kontrolle keine eigene Verbindung (Lauscher protokolliert jede Verbindung); Chromium hat für diese Probe nicht vorverbunden | – | so nicht messbar | dito |
| `dns-prefetch` | nicht messbar (kein eigener DNS-Server im Aufbau) | – | – | über Proxy löst Chromium nicht selbst auf (Annahme) |
| **WebRTC** STUN (UDP) und TURN (TCP) | erreicht | **kein `webRequest`-Haken** | **ja**: STUN-Pakete am UDP-Lauscher, TURN-Verbindung am TCP-Lauscher | **nein**: `setWebRTCIPHandlingPolicy('disable_non_proxied_udp')` plus Session-Proxy: kein UDP, TURN landet als CONNECT am Proxy und wird abgewiesen |

### Navigation, Pop-ups, Übergaben

| Probe | Gefangen von |
|---|---|
| Top-Level auf andere Herkunft, Meta-Refresh, Unterrahmen-Navigation | `will-frame-navigate` (feuert auch für den Hauptrahmen) |
| Top-Level- und Rahmen-Redirect auf andere Herkunft | `will-redirect` (Antwort des Redirects kommt noch an, Ziel nicht) |
| `file:`-Navigation | Chromium blockt selbst (Seite bleibt) |
| `mailto:`, eigenes Protokoll | `will-frame-navigate` mit Policy; ohne Policy kommt `setPermissionRequestHandler` mit `openExternal` (Kontrolle: Anfrage kam an, abgelehnt) |
| `window.open` | `setWindowOpenHandler` → `deny` (`window.open` gibt `null`); Kontrolle: neues Fenster entstand |
| Download (Link mit `download`, `Content-Disposition`) | `session.on('will-download')` → `preventDefault()` |
| Dateiauswahl `<input type=file>` | nur über CDP: `Page.setInterceptFileChooserDialog` → `Page.fileChooserOpened`, kein nativer Dialog |
| `alert` | nur über CDP: `Page.javascriptDialogOpening` → `Page.handleJavaScriptDialog({ accept: false })` |

### Projekt-HTML: Nachbardateien

Nur die URL-Ebene ist geprüft: Der Spike-Handler bildet keinen Pfad aufs Dateisystem ab, die Verzeichnisverbindung `link` gibt es im Fixture nicht. Echte Pfadprüfungen bleiben bei `files.readBytes` der App (hier nicht gemessen). `secret.txt`, `../secret.txt`, `%2e%2e/secret.txt` und `link/hosts` (Pfad durch eine Verzeichnisverbindung) kamen gar nicht erst beim Handler an; `../` und `%2e%2e/` normalisiert schon der URL-Parser zu `ds-proj://t1/secret.txt`: `onBeforeRequest` sieht auch Anfragen des eigenen Schemas und brach sie ab. In `control` kamen sie beim Handler an und bekamen 404, weil der Handler nur genau eine Datei kennt und keinen Pfad aufs Dateisystem abbildet. Gemessen auf dem nicht privilegierten Schema in der `WebContentsView` (nicht im iframe wie ADR 0018): `fetch('index.html')` und `fetch('file:///…')` scheitern im Renderer („Failed to fetch“), `navigator.serviceWorker` fehlt, `localStorage` wirft `SecurityError`. Kamera, Mikrofon, Clipboard-API und `getDisplayMedia` sind auf dem Schema gar nicht vorhanden (kein sicherer Kontext).

### Externes HTTPS und DNS-Rebinding

`rebind.test` löst auf 127.0.0.1 auf; der interne Server hat ein gültiges Zertifikat für den Namen (schlimmster Fall).

| Weg | `control` | `lna` (nur Rechte ab) | `hooks` | `full` (Proxy) |
|---|---|---|---|---|
| `fetch`, `img`, `iframe` auf `https://rebind.test:47407` | erreicht | **erreicht** | **erreicht** | abgewiesen am Proxy |
| `wss://rebind.test:47407` | Upgrade erreicht | **erreicht** | **erreicht** | abgewiesen |
| Service Worker `fetch` auf rebind.test | erreicht | **erreicht** | **erreicht** | abgewiesen |
| Top-Level-Navigation auf rebind.test | erreicht, Seite angezeigt | **Anfrage erreicht** (Ansicht blieb auf `ext.test`, Ursache ungeklärt) | **Anfrage erreicht** (dito) | abgewiesen |
| `https://rebind.test:47401` (Lauscher ohne TLS) | TLS-ClientHello mit SNI kam an | **kam an** | **kam an** | abgewiesen |
| `https://127.0.0.1:47407` (Literal) | erreicht | erreicht | `onBeforeRequest` (Literal erkannt) | abgewiesen |

Haken nach der Auflösung, geprüft:

- `setCertificateVerifyProc`: bekommt `hostname, certificate, validatedCertificate, isIssuedByKnownRoot, verificationResult, errorCode`, **keine IP**. Zudem erst nach TCP-Verbindung und ClientHello.
- `webRequest.onHeadersReceived`, `onResponseStarted`, `onCompleted`, `onBeforeRedirect`: tragen `ip` (gemessen, ohne Proxy: `rebind.test` → 127.0.0.1). `onHeadersReceived` kann die Antwort noch abbrechen (`cancel`), aber die Anfrage samt Pfad und Körper ist da schon beim internen Ziel (Lauscher und interner Server haben sie). Das schützt höchstens das Lesen der Antwort, nicht vor Seiteneffekten; WebRTC und der TLS-Handshake laufen gar nicht durch `webRequest`. Nur zweite Schicht, keine Grenze. `onBeforeRequest` hat kein `ip`.
- `session.resolveHost('rebind.test')`: liefert 127.0.0.1. Als Vorabprüfung in `onBeforeRequest` hat sie ein Zeitfenster zwischen Prüfung und Verbindung (Time-of-Check/Time-of-Use) und deckt Navigationen, Service Worker und WebRTC nur, wenn jeder Weg sie einzeln aufruft. Nicht als Grenze tauglich.
- Local Network Access (`local-network-access`, `local-network`, `loopback-network` in den Typen von Electron): **keine einzige Rechteanfrage oder -prüfung** in `lna`, `hooks` oder `full`, auch nicht in einem zweiten `lna`-Lauf mit `--enable-features=LocalNetworkAccessChecks`. Die Anfragen an Loopback kamen trotz abgelehnter Rechte an. Nicht gegengeprüft ist, ob `--ip-address-space-overrides=127.0.0.1:47404=public` die Testseite wirklich als öffentlich markierte; mit einer echten öffentlichen Seite wäre das zu wiederholen. Als Grenze für Minimap so nicht belegbar.
- Egress-Proxy: einzige Stelle, die die tatsächlich verbundene Adresse kontrolliert. Fällt er aus, bleibt es zu: Im Modus `dead` (Proxy-Port ohne Lauscher, Haken nur protokollierend, WebRTC-Richtlinie an) erreichte bei der Dev-URL nichts den Lauscher, weder Subresourcen noch WebSocket, Navigationen oder WebRTC; nur die erlaubte Dev-Herkunft wurde direkt geladen. Mit `proxyBypassRules: '<-loopback>'` gehen auch Loopback-Ziele über den Proxy (ohne die Regel umgeht Chromium den Proxy für Loopback, siehe ADR 0018).

Externer Lauf (`external.mjs`, echtes DNS über den Proxy, ohne `setCertificateVerifyProc`): `https://example.com` lud (Proxy: 2 öffentliche Adressen, erlaubt). `https://www.github.com` leitete auf `https://github.com` um; `will-redirect` sah das Ziel, der Proxy prüfte beide Namen und alle Fremd-Hosts der Seite (`github.githubassets.com`, `images.ctfassets.net`, `videos.ctfassets.net`, `collector.github.com`, `api.github.com`), jede Adresse öffentlich. Das Fixture-Zertifikat ohne Annahme endete in `did-fail-load` mit `ERR_CERT_AUTHORITY_INVALID` (-202). `rebind.test` endete am Proxy mit `ERR_TUNNEL_CONNECTION_FAILED` (-111). `localtest.me` (öffentlicher Name für 127.0.0.1) löste in diesem Netz gar nicht auf (`ENOTFOUND`, der DNS-Server filtert solche Antworten offenbar); daher wurde Rebinding nur mit `--host-resolver-rules` und dem Test-DNS des Proxys simuliert. Hinter dem Proxy meldet `onResponseStarted` als `ip` immer 127.0.0.1, die Adresse des Proxys.

### Gastrechte

| Recht | Kontrolle (alles erlaubt) | Policy (alles abgelehnt) | Haken |
|---|---|---|---|
| Kamera, Mikrofon | Anfrage `media` kam an, Mikrofon erteilt | `NotAllowedError` | `setPermissionRequestHandler` (`media`), `setPermissionCheckHandler` |
| Ort | Anfrage kam an | `User denied Geolocation` | `setPermissionRequestHandler` (`geolocation`) |
| Clipboard lesen/schreiben (API) | gelesen und geschrieben | `NotAllowedError` | `clipboard-read`, `clipboard-sanitized-write` |
| Clipboard über `document.execCommand('copy')` | geschrieben | **geschrieben**: bei Dev-URL und HTTPS in allen Modi stand der markierte Text danach in der Systemzwischenablage (per `Get-Clipboard` geprüft); bei Projekt-HTML in einem von drei Modi (Fokus schwankte) | **kein Haken** |
| Bildschirm aufnehmen | Anfrage kam an | `NotAllowedError` | `display-capture` plus `setDisplayMediaRequestHandler` |
| MIDI (sysex), lokale Schriften, `storage.persist`, Vollbild, Benachrichtigungen | erteilt | abgelehnt | Rechtehaken |
| HID, USB, seriell | Auswahl-Ereignis kam an | „No device selected“ | `setPermissionCheckHandler`, `setDevicePermissionHandler`, `select-*-device` abbrechen |
| Pop-ups | Fenster entstand | `window.open` → `null` | `setWindowOpenHandler` |
| Downloads | – | abgebrochen | `will-download` |
| Datei-Upload | – | Dialog abgefangen | CDP `Page.setInterceptFileChooserDialog` |
| Protokollübergabe (`mailto:`, eigenes Schema) | Anfrage `openExternal` | abgelehnt | Navigationshaken und `openExternal` |

Ohne Handler gewährt Electron Rechte standardmäßig (so beschreibt es die Electron-Sicherheitsanleitung; hier nicht nachgelesen, aber zur Kontrolle passend: dort wurde jede Anfrage erteilt, die der Handler erteilte). Die bestehenden Handler der App hängen an `session.defaultSession` (`src/main/adapters/electron/app-shell.ts`) und **gelten nicht für eine Partition**: Jede Gast-Session braucht ihre eigenen.

## Kriterien

| Kriterium | Ergebnis |
|---|---|
| Matrix je OS und Quellart mit Freigabe oder Deaktivierung | **Erfüllt für Windows.** macOS und Linux: hier nicht messbar (kein Gerät); Entscheidung „aus bis gemessen“ für HTTPS, Projekt-HTML und Dev-URL nach demselben Lauf. |
| Redirects, Unterrahmen, Subresources, WebSockets und Service Worker unterliegen der Quellpolicy (Fixtures) | **Erfüllt** mit `onBeforeRequest` + `will-frame-navigate` + `will-redirect` + Session-Proxy. WebRTC hält nur der Proxy mit `disable_non_proxied_udp`. Der Proxy schließt auch, wenn er nicht erreichbar ist (Modus `dead`). `preconnect` und `dns-prefetch` hier nicht messbar; für 10.x/169.254.x nur die Entscheidung gemessen. |
| HTTPS: private, Link-Local- und Loopback-Ziele auch nach Adressauflösung abgewiesen, oder HTTPS bleibt aus | **Erfüllt nur mit Egress-Proxy** (Loopback per Rebinding gemessen, privat und Link-Local nur als Entscheidung). Mit Electron-Haken allein **nicht erfüllt**: HTTPS bliebe aus. |
| Gastrechte (Kamera, Mikrofon, Ort, Clipboard, Pop-ups, Downloads, Uploads) abgelehnt | **Erfüllt**, mit einer Lücke: `execCommand('copy')` schreibt ohne Rechteprüfung in die Zwischenablage (siehe oben). Upload und JS-Dialoge nur über CDP. |

## Empfohlene Quellpolicy (für Tickets 11 und 21)

Für alle drei Quellarten; je registrierter Quelle eine flüchtige Session (Prüftab des Agenten zusätzlich eine eigene):

```ts
// Eine Session je registrierter Quelle (nicht je Umgebung): setProxy und webRequest gelten für die ganze
// Session, und Anfragen von Service Workern tragen keine webContentsId.
const ses = session.fromPartition(`studio:${environmentId}:${sourceId}`) // ohne „persist:“
ses.setPermissionRequestHandler((_wc, _permission, cb) => cb(false))
ses.setPermissionCheckHandler(() => false)
ses.setDevicePermissionHandler(() => false)
ses.setDisplayMediaRequestHandler((_req, cb) => cb()) // nichts freigeben
for (const ev of ['select-hid-device', 'select-serial-port', 'select-usb-device'] as const)
  ses.on(ev, (event, _details, cb) => { event.preventDefault(); cb('') })
ses.on('will-download', (event) => event.preventDefault())
ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !policy.allows(d.url) })) // ohne Filter: alle Schemata
await ses.setProxy({ proxyRules: `http://127.0.0.1:${egress.port}`, proxyBypassRules: bypass })

const view = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true } })
const wc = view.webContents
wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
wc.setWindowOpenHandler(() => ({ action: 'deny' }))
for (const ev of ['will-navigate', 'will-frame-navigate', 'will-redirect'] as const)
  wc.on(ev, (e) => { if (!policy.allows(e.url)) e.preventDefault() })
// CDP (ohnehin für Auswahl und Aufnahmen da): Dateiauswahl und JS-Dialoge abfangen
await wc.debugger.sendCommand('Page.enable')
await wc.debugger.sendCommand('Page.setInterceptFileChooserDialog', { enabled: true })
// Page.javascriptDialogOpening → Page.handleJavaScriptDialog({ accept: false })
```

| Quellart | `policy.allows` | Proxy | `bypass` |
|---|---|---|---|
| Projekt-HTML | nur die eine Gast-URL des Schemas (Ticket/Version wie `minimap-preview:`), `data:`, `blob:`, `about:blank` | `deny` (alles abweisen) | `<-loopback>` |
| Dev-URL | registrierte Herkunft `http://127.0.0.1:<port>` bzw. `http://localhost:<port>` und `ws://` derselben Herkunft (HMR), `data:`, `blob:`, `about:blank` | `deny` | `<-loopback>;127.0.0.1:<port>` (nur die eine Herkunft direkt) |
| Externes HTTPS | `https:`/`wss:`, Host kein privates Literal (`classify.mjs`), `data:`, `blob:`, `about:blank` | `egress` (auflösen, jede Adresse prüfen, zur geprüften verbinden, nur Port 443) | `<-loopback>` |

Ergänzend für Projekt-HTML die CSP aus ADR 0018 (`default-src 'none'` usw.) als zweite Schicht; sie ist in ADR 0018 gemessen und schadet hier nicht. Kein `setCertificateVerifyProc` in der App: Ungültige Zertifikate enden in `did-fail-load` und werden zu „Adresse blockiert“.

## Folgen für die Tickets

- **Ticket 11 (Projekt-HTML, Dev-URL):**
  - Der Schutz `guardEveryPage` (`src/main/page/page-guards.ts`) hängt an `web-contents-created` und verbietet **jeder** Seite die Navigation weg von ihrer URL. Das trifft auch Gast-Views: Für Dev-URLs mit Routen und für Neuladen muss der Gast davon ausgenommen werden und stattdessen seine eigene Policy bekommen (z. B. über ein Kennzeichen am `WebContents`).
  - Rechte- und Netzhaken an die Gast-Session, nicht an `defaultSession`.
  - Egress-Proxy `deny` als kleiner Adapter im Hauptprozess (ein Port, Zuordnung je Session über je einen Port oder Proxy-Anmeldung).
  - Service Worker der Dev-URL sind erlaubt und laufen; ihre Anfragen tragen keine `webContentsId`, die Policy muss an der Session hängen.
  - HMR braucht nur `ws://` auf die registrierte Herkunft; Vite-Clients, die auf einen anderen Port verbinden (`server.hmr.port`), brauchen diesen Port in der Registrierung.
  - Abnahmetest: `harness.mjs`-Fixtures als E2E mit Lauscher; „Nachbardateien und Netz gesperrt“ ist mit dem Lauscher prüfbar, nicht mit der Seite.
- **Ticket 21 (externes HTTPS):**
  - Ohne Egress-Proxy bleibt HTTPS aus („Ohne Freigabe aus 04 bleibt HTTPS auf der Plattform aus“). Die Freigabe aus 04 gilt nur für Windows und nur mit dem Proxy.
  - Der Proxy ist sicherheitskritischer Code: eigene Tests für Adressformen (`classify-check.mjs` als Startpunkt), IPv6, mehrere A/AAAA-Einträge (alle prüfen, zur geprüften verbinden), Port 443, Zeitlimits.
  - „Adresse blockiert“ für: Abweisung am Proxy (Chromium meldet `ERR_TUNNEL_CONNECTION_FAILED`), `onBeforeRequest`-Abbruch und Zertifikatsfehler.
  - macOS und Linux: Lauf wiederholen, bevor HTTPS dort freigeschaltet wird (Ticket 22).

## Offene Risiken

- `execCommand('copy')` mit Nutzergeste schreibt in die Zwischenablage, ohne Rechtehaken. Abhilfe wäre ein Skript per CDP (`Page.addScriptToEvaluateOnNewDocument`), das `execCommand` für `copy`/`cut` sperrt; auch Unterrahmen bräuchten es. Hinnehmbar als bekannte Grenze (nur Schreiben, kein Lesen).
- QUIC/HTTP3, DoH, WebTransport hinter dem Proxy nicht gemessen. WebTransport (HTTP/3) über einen HTTP-Proxy sollte scheitern; das ist zu prüfen.
- Der Proxy deckt nur, was Chromium über den Proxy schickt. Neue Netzpfade in künftigen Chromium-Versionen sind mit jedem Electron-Update neu zu messen (Lauf in Ticket 22 wiederholbar machen).
- Vollbild (`requestFullscreen`) ist abgelehnt; erlaubt man es später, kann die Seite die Adresszeile der App überdecken.
- Electron im Haupt-Checkout: `node_modules/electron/dist` ist gemischt (Binärdatei 45.5.0, Snapshot und `version` 45.7.0). Renderer stürzen damit ab („Version mismatch between V8 binary and snapshot“). Gemessen wurde mit dem unveränderten Archiv `electron-v45.7.0-win32-x64.zip` aus dem Electron-Cache, entpackt in den Scratchpad. Ein `npm ci` im Haupt-Checkout sollte das beheben (hier nicht ausgeführt).

- `npm run quality:change -- --base 206d3fe4` meldet nur Funde unter `spikes/design-studio-04/`: 7 ungenutzte Dateien, `ws` als nicht gelistete Abhängigkeit, 9 Komplexitätsfunde, 1 Duplikat, 1 neue Unterdrückung (oxlint). Oxlint und ESLint laufen sauber; `format:check` deckt `spikes/` nicht ab. Vor einem Merge nach `main` den Spike-Code entfernen oder `spikes/` in `.fallowrc.jsonc` ausnehmen (nicht hier geändert).

## Rohdaten

- `spikes/design-studio-04/results/final-run.jsonl`: alle Ereignisse, zusammengesetzt aus vier Läufen mit demselben Code (Projekt und Dev; HTTPS; Dev `control`/`dead` mit Verbindungsprotokoll; HTTPS `lna+flag`). Die beiden Dev-Kontrollläufe stehen gemeinsam unter `dev/control2`. Eine Zeile je Haken, Lauscher, Proxy-Entscheidung, Seitenergebnis.
- `spikes/design-studio-04/results/final-summary.txt`: Auswertung mit `summarize.mjs`.
- `spikes/design-studio-04/results/final-external.jsonl`: externer Lauf (ohne die Zeilen von `onBeforeRequest`, `onHeadersReceived`, `onCompleted`).
- Wiederholen: Testzertifikat erzeugen (Befehl in `servers.mjs`), dann aus dem Worktree `<electron.exe> spikes/design-studio-04/harness.mjs [nur=dev] [modi=control,dead]` und `<electron.exe> spikes/design-studio-04/external.mjs`; `node spikes/design-studio-04/summarize.mjs <lauf.jsonl>`. `<electron.exe>` muss ein intaktes Electron 45.7.0 sein; `node_modules\.bin\electron` des Haupt-Checkouts stürzt derzeit ab (siehe Offene Risiken).
