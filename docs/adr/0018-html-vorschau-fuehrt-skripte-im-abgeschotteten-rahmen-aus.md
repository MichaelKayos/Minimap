# HTML-Vorschau führt Skripte in einem abgeschotteten Rahmen aus

Die Vorschau zeigt `.html`/`.htm`-Dateien gerendert, mit laufenden Skripten, in einem `iframe sandbox="allow-scripts allow-forms"`. Der Hauptprozess liefert die Datei über das eigene Schema `minimap-preview:` unter einem Ticket aus, mit einer eigenen, strengen CSP; die App selbst bleibt bei ihrer CSP.

Warum: KI-Agenten legen immer öfter interaktive HTML-Dateien ab (Berichte, Klick-Dummys, kleine Werkzeuge), die Styles, Skripte und Bilder in sich tragen. Nur der Quelltext reicht dafür nicht; Maßstab ist `docs/clickdummy.html`.

Verworfen:
- `iframe srcdoc`: erbt die CSP der App. Skripte liefen nur, wenn die App Inline-Skripte erlaubte.
- Eigene `WebContentsView` mit eigenem Prozess und eigener Session: liegt als natives Fenster über Dialogen und Menüs, ihre Lage müsste von Hand dem Layout folgen. Viel Aufwand für wenig mehr Schutz.

Was der Rahmen darf: Inline-Skripte, `eval`, Inline-Styles, Bilder, Medien und Schriften als `data:`/`blob:`, Formulare mit eigenem `submit`-Handler, Sprünge in der Seite. Was nicht: Laden aus Netz oder Datei, `fetch`, `XMLHttpRequest`, WebSocket, Formulare abschicken, Navigation, neue Fenster, Dialoge, Downloads, `localStorage` und Cookies (eigene, leere Herkunft), Berechtigungen, die Brücke der App. Die CSP der Antwort und ein Wächter für `will-frame-navigate` sperren das; die CSP der App hat dafür nur `frame-src minimap-preview: http: https:` dazubekommen (Entscheidung des Nutzers, 9. Dezember 2026: mit `minimap-preview:` allein sperrt Chromium einen Link schon an der CSP der App, der Wächter erfährt nichts, und der Rahmen endet auf einer Fehlerseite). Links nach außen öffnet erst der Knopf „Im Browser öffnen“ in einer Leiste über dem Rahmen.

Gemessen in Electron 45 (macOS):
- Schema: Der Rahmen lädt ohne `registerSchemesAsPrivileged`; `location.origin` ist `null`, `localStorage` wirft, `window.api` und `window.minimap` gibt es nicht, `parent.minimap` wirft (Ticket `dateien/17`).
- `WebFrameMain.executeJavaScript` läuft im abgeschotteten Rahmen ohne weiteres Recht. Das Skript endet mit `void 0` und fängt, was die Seite wirft: Eine Seite mit überschriebenem `addEventListener` trägt so keinen Wert und keinen Fehler in den Hauptprozess. Überschreibt sie `addEventListener`, `closest` oder `location.assign`, schaltet sie nur den Klick-Wächter für sich selbst ab; jede Navigation hält weiter der Wächter für `will-frame-navigate` auf. Darüber setzt der Hauptprozess nach `did-frame-finish-load` einen Klick-Wächter, der Links mit `target="_blank"` (und mittlere Taste, Cmd-/Umschalt-Klick) im selben Rahmen öffnet, wo der Wächter sie aufhält; die Datei bleibt unverändert (Ticket `dateien/18`).
- Eigener Prozess: Der Rahmen läuft in einem eigenen Renderer-Prozess (anderer `osProcessId` als die Seite der App). Eine Datei mit `while (true) {}` lässt die App bedienbar: Umschalten auf „Quelltext“ und eine andere Datei öffnen gehen sofort (E2E „eine Endlosschleife in der Datei hält die App nicht auf“).
- Prüfseite gegen Lauscher an `127.0.0.1` (E2E „rendert eine HTML-Datei abgeschottet …“): `fetch`, `XMLHttpRequest`, WebSocket, `<img>`, `<script src>`, `<link rel="stylesheet">`, `<iframe src>` und `<link rel="preconnect">` erreichen keinen Lauscher; `window.open` gibt `null`. Ein eingebetteter Rahmen mit `srcdoc` läuft, erbt aber CSP und Sandbox (`fetch` scheitert, Herkunft `null`).
- `dns-prefetch`: Im Netzprotokoll von Electron (`netLog`, alles erfasst) löst der Rahmen den Namen nicht auf, mit und ohne `X-DNS-Prefetch-Control: off`. Ob Chromium im Rahmen überhaupt vorab auflöst, ließ sich lokal nicht zeigen, eine Gegenprobe mit Auflösung fehlt. Die Kopfzeile bleibt als Vorkehrung.
- **WebRTC ist offen.** Electron 45 kennt die Direktive `webrtc 'block'` nicht („Unrecognized Content-Security-Policy directive“). Seit infrastructure/27 steht sie darum nicht mehr in der CSP. `new RTCPeerConnection` mit TURN über TCP und STUN über UDP entsteht ohne Fehler; nach `setLocalDescription` kommen am Lauscher ein STUN-Paket über UDP und eine Verbindung zum TURN-Server mit einer STUN-Anfrage an. Eine Datei kann so ohne Zutun des Nutzers einen Server ihrer Wahl ansprechen und dabei sich selbst (ihren eigenen Inhalt) und die Adresse des Rechners verraten. Andere Dateien, die App und die Brücke bleiben ihr verschlossen. Als bekannte Grenze hingenommen (Entscheidung des Nutzers, 10. Dezember 2026, siehe unten).

Geprüfte Sperren gegen WebRTC (Probe, nicht eingecheckt):
- `webContents.setWebRTCIPHandlingPolicy('default_public_interface_only')`: STUN über UDP an `127.0.0.1` bleibt aus, die TURN-Verbindung über TCP kommt an.
- `'disable_non_proxied_udp'` allein: Die TURN-Verbindung über TCP kommt an (an der Adresse im lokalen Netz gemessen).
- `'disable_non_proxied_udp'` zusammen mit einem toten Proxy für die Standard-Session (`session.setProxy({ proxyRules: 'socks5://127.0.0.1:9' })`): an der Adresse im lokalen Netz kommt nichts an. An `127.0.0.1` kommt die TURN-Verbindung trotzdem an, weil Chromium Loopback am Proxy vorbeileitet (wäre mit `proxyBypassRules: '<-loopback>'` zu prüfen). Der Proxy gälte für alles, was die Standard-Session lädt, nicht nur für den Rahmen.
- Ein Skript, das die Antwort vor die Datei setzt und `RTCPeerConnection` entfernt, reicht nicht: Ein `iframe srcdoc` in der Datei hat ein eigenes `RTCPeerConnection`.
- Eine eigene Session nur für den Rahmen gibt es im `iframe` nicht; das wäre der verworfene Weg mit `WebContentsView`, und auch der bräuchte die Sperre über Proxy und Richtlinie.

**Entscheidung des Nutzers, 10. Dezember 2026:** Die Lücke bleibt vorerst als bekannte Grenze. Gründe: Keine der geprüften Sperren ist sauber. Die Richtlinie allein hält TURN über TCP nicht auf; der tote Proxy wirkte auf die ganze Standard-Session und deckte Loopback nicht ab; ein vorgesetztes Skript umgeht ein `iframe srcdoc`. Erreichbar ist nur, was die Datei selbst enthält, und die Adresse des Rechners; Brücke, App und andere Dateien bleiben zu. Eine saubere Sperre sucht das Folgeticket [`dateien/33`](../../.scratch/dateien/issues/33-webrtc-in-der-html-vorschau-sperren.md).

Grenzen:
- WebRTC erreicht STUN- und TURN-Server (siehe oben; Entscheidung des Nutzers, 10. Dezember 2026).
- Liegt der Fokus im Rahmen, erreichen Esc und andere Tasten der Oberfläche die App nicht; ein Klick außerhalb holt sie zurück. Kürzel aus dem Menü wirken weiter.
- Dateien, die `localStorage` ohne Absicherung nutzen, brechen an dieser Stelle ab, ebenso `history.pushState` mit anderem Pfad. Teile vom CDN fehlen; Ausweg ist „Im Standardprogramm öffnen“.
- Der Klick-Wächter greift erst nach `did-frame-finish-load`; ein Klick davor auf einen Link mit `target="_blank"` verwirft Chromium still (Entscheidung des Nutzers, 10. Dezember 2026).
- Strg+Klick unter macOS ist die Geste fürs Kontextmenü: keine Leiste, nichts öffnet. Unter Windows im echten Electron nicht geprüft (Entscheidung des Nutzers, 10. Dezember 2026).
- Höchstens fünf Link-Anfragen je Fenster und zehn Sekunden erreichen die Oberfläche; weitere verfallen still (Entscheidung des Nutzers, 10. Dezember 2026).
- Ein Rahmen lädt nur die zuletzt ausgegebene Version seines Tickets, dieselbe höchstens zehnmal in zehn Sekunden; sonst 404. So liest eine Seite, die sich selbst neu lädt, die Datei nicht ohne Ende neu (Spec 4.4).
- Dateien über 20 MB zeigt die Vorschau nicht gerendert („Keine Vorschau“, „Die Datei ist größer als 20 MB.“), der Quelltext zeigt den Anfang.

Grundlage: [Spec](../../.scratch/dateien/specs/html-vorschau.md), Tickets `dateien/15` bis `19`; entschieden am 4. Dezember 2026.
