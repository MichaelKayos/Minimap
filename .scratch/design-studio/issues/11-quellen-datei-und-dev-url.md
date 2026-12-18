---
stage: verify
---

# 11: Quellen: Projekt-HTML und lokale Dev-URL

**What to build:** Projekt-HTML über ein eigenes Gastprotokoll und registrierte Loopback-Dev-URLs laden, mit der Quellpolicy aus Spike 04 und Neuladen bei Dateiänderung (S1, S9).

**Type:** task

**Blocked by:** 04, 10

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S1, S9), [Konzept](../specs/design-studio.md), [Spike 04](../research/spikes/04-quellen-isolation.md) „Empfohlene Quellpolicy“ und „Folgen für die Tickets“, [ADR 0018](../../../docs/adr/0018-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md).

## Abnahmekriterien

- [ ] Je registrierter Quelle eine flüchtige Gast-Session (`studio:<umgebung>:<quelle>`, ohne `persist:`); alle Haken hängen an ihr, keiner an `defaultSession`.
- [x] An der Gast-Session: `setPermissionRequestHandler` und `setPermissionCheckHandler` lehnen alles ab, `setDevicePermissionHandler` ebenso, `setDisplayMediaRequestHandler` gibt nichts frei, `select-hid-device`/`select-serial-port`/`select-usb-device` werden abgebrochen, `will-download` verhindert; am Gast `setWindowOpenHandler` → `deny`.
- [x] Gast-Views sind vom Schutz `guardEveryPage` (`src/main/page/page-guards.ts`) ausgenommen und bekommen stattdessen ihre Quellpolicy an `will-navigate`, `will-frame-navigate` und `will-redirect`; Routen der Dev-URL und Neuladen gehen (E2E).
- [x] `webRequest.onBeforeRequest` ohne Filter (alle Schemata) bricht ab, was die Policy nicht erlaubt: Projekt-HTML nur die eine Gast-URL, `data:`, `blob:`, `about:blank`; Dev-URL nur die registrierte Herkunft (`http://127.0.0.1:<port>` bzw. `http://localhost:<port>`), `ws://` derselben Herkunft und ein ausdrücklich registrierter HMR-Port, dazu `data:`, `blob:`, `about:blank`.
- [x] Proxy im Hauptprozess, der jede Verbindung abweist; Gast-Session mit `setProxy` auf ihn und `proxyBypassRules` `<-loopback>` (Dev-URL zusätzlich nur ihre eine Herkunft); ist der Proxy nicht erreichbar, bleibt alles zu (Test wie Modus `dead`).
- [x] `setWebRTCIPHandlingPolicy('disable_non_proxied_udp')` am Gast.
- [x] Vom ersten Laden an kein nativer Dateiauswahl- und kein JS-Dialog: über CDP `Page.setInterceptFileChooserDialog` und `Page.javascriptDialogOpening` → `Page.handleJavaScriptDialog({ accept: false })`.
- [x] Projekt-HTML über ein nicht privilegiertes eigenes Schema, dessen Handler genau eine Datei liefert (alles andere 404), dazu die CSP aus ADR 0018; läuft offline.
- [x] E2E mit TCP- und UDP-Lauscher nach den Fixtures aus Spike 04 (`fetch`, XHR, `img`, `script`, CSS, WebSocket, EventSource, `sendBeacon`, `<a ping>`, Worker- und Service-Worker-`fetch`, `iframe`, Formular-POST, WebRTC STUN und TURN, Redirects auf andere Herkunft, Pop-up, Download, `mailto:`): für beide Quellarten erreicht keine Probe einen Lauscher; Nachbardateien (`secret.txt`, `../secret.txt`, `%2e%2e/secret.txt`) kommen nicht an.
- [x] Gastrechte abgelehnt (E2E): Kamera, Mikrofon, Ort, Clipboard-API, Bildschirmaufnahme, Benachrichtigungen, Vollbild, HID/USB/seriell.
- [x] Dev-URL nur nach ausdrücklicher Herkunftsentscheidung; HMR läuft; Service Worker der Dev-URL laufen und unterliegen der Policy der Session.
- [x] Speichern der Datei lädt gebündelt neu (neue `documentEpoch`); während eines Entwurfs erscheint „Neue Version verfügbar“ statt Neuladen.
- [x] Kein `setCertificateVerifyProc`; externe Adressen und `https:` ergeben „Adresse blockiert“ (S1).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Policy aus Spike 04 (S9). Bekannte Lücke aus Spike 04: `document.execCommand('copy')` mit Nutzergeste schreibt ohne Rechteprüfung in die Zwischenablage (nur Schreiben); hier nicht geschlossen, Abhilfe wäre ein Skript über `Page.addScriptToEvaluateOnNewDocument`. Spike 03 hängt den Debugger erst bei Bedarf an; die CDP-Abfangregeln oben brauchen ihn vom ersten Laden an. Externes HTTPS ist Ticket 21 (geparkt, S1).
- 2026-12-12: gebaut in Welle 3 (Branch feature/design-studio-11, Commits 7a5d97d3, 40fecb19, 12a66883, 15521166, 02c75eaa, ad107ce7, db7aface, e1d8c696, b74fd6ae; Merge 2ec2100b), Prüfung am Ende. Eigenes Schema minimap-studio:, Sperr-Proxy (403) mit Ausnahme der Dev-Origin und ihres HMR-Ports, Umleitung beim ersten Laden endet als 'Adresse blockiert'. Registriert = ein Prototyp dieser Umgebung nennt die Origin (Entscheidung offen für die Übergabe). E2E geschrieben, nicht gelaufen. Offen: neue Sessionzuordnung greift erst nach erneutem Öffnen des Tabs.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Partition heißt studio:<Fenster-ID>:<Quelle>, nicht je Umgebung (guest-policy.ts:50).
