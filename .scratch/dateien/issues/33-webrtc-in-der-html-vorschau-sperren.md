# 33: WebRTC in der HTML-Vorschau sauber sperren

**What to build:** Ein Skript in einer HTML-Datei der gerenderten Vorschau kann über WebRTC einen STUN- oder TURN-Server seiner Wahl ansprechen, ohne Zutun des Nutzers. Dabei kann es den Inhalt der Datei und die Adresse des Rechners verraten. Electron 45 kennt die Direktive `webrtc 'block'` der CSP nicht. Das ist seit Ticket 19 eine bekannte Grenze (Entscheidung des Nutzers, 10. Dezember 2026). Gesucht ist eine saubere Sperre, die nur den Rahmen der Vorschau trifft und die App nicht.

**Type:** bug

**Status:** needs-triage

Bezug: [ADR 0018](../../../docs/adr/0018-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md) (Befund und geprüfte Sperren), [Spec](../specs/html-vorschau.md) 4.4 und 4.5, [19](19-nachweis-und-doku.md) unter „Comments“.

## Was passiert

Gemessen in Electron 45 unter macOS (Ticket 19): Eine Datei mit `new RTCPeerConnection({ iceServers: [{ urls: 'turn:<host>:<port>?transport=tcp', username, credential }, { urls: 'stun:<host>:<port>' }] })`, einem Datenkanal, `createOffer` und `setLocalDescription` schickt ein STUN-Paket über UDP und öffnet eine TCP-Verbindung zum TURN-Server (mit STUN-Anfrage). Die Konsole meldet „Unrecognized Content-Security-Policy directive 'webrtc'“.

Schon geprüft (Wegwerf-Proben, nicht eingecheckt):
- `webContents.setWebRTCIPHandlingPolicy('default_public_interface_only')`: STUN über UDP bleibt aus, TURN über TCP kommt an.
- `'disable_non_proxied_udp'` allein: TURN über TCP kommt an (an einer Adresse im lokalen Netz).
- `'disable_non_proxied_udp'` mit totem Proxy für die Standard-Session (`socks5://127.0.0.1:9`): An einer Adresse im lokalen Netz kommt nichts an; an `127.0.0.1` TURN trotzdem (Loopback geht am Proxy vorbei; `proxyBypassRules: '<-loopback>'` ungeprüft). Der Proxy gälte für die ganze Standard-Session.
- Ein Skript vor der Datei, das `RTCPeerConnection` entfernt: umgangen durch ein `iframe srcdoc` in der Datei, das sein eigenes hat.
- `dns-prefetch`/`preconnect` sind dicht bzw. lösen nichts auf (siehe ADR); hier nicht Thema.

## Was passieren sollte

Aus dem Rahmen der Vorschau erreicht WebRTC keinen Server, auch nicht über `srcdoc` oder andere eingebettete Rahmen. Die App selbst und ihr übriges Verhalten bleiben unberührt, oder die Nebenwirkung ist benannt und vom Nutzer entschieden.

## Schritte zum Nachstellen

1. In einer Umgebung eine HTML-Datei mit dem Skript oben gegen einen Lauscher an einer Adresse im lokalen Netz (TCP für TURN, UDP für STUN) ablegen.
2. Die Datei in der Vorschau öffnen. Der Lauscher zählt Verbindung und Pakete.

## Abnahmekriterien

- [ ] Ein E2E-Fall (wie der frühere `test.fixme` aus Ticket 19 in `tests/e2e/fake/23-html-vorschau.e2e.mjs`, Lauscher für TURN über TCP und STUN über UDP, auch an einer Adresse außer Loopback) zählt keine Verbindung und kein Paket, auch aus einem `iframe srcdoc`.
- [ ] Die App lädt und arbeitet wie vorher; jede Nebenwirkung der Sperre steht im ADR.
- [ ] Spec 4.4/4.5 und ADR 0018 nennen die Grenze nicht mehr oder nur noch, was bleibt.

## Comments
