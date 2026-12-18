# 04: SP-02: Quellen und Isolation prüfen

**What to build:** Für Projekt-HTML, lokale Dev-URL mit HMR und externes HTTPS nachweisen, welche Netz- und Rechtegrenzen je Plattform sicher halten.

**Type:** research

**Status:** resolved

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §9, §12 SP-02, ADR-B02.

## Abnahmekriterien

- [ ] Matrix je OS und Quellart mit Freigabe oder Deaktivierung.
- [x] Redirects, Unterrahmen, Subresources, WebSockets und Service Worker unterliegen der Quellpolicy (Fixtures).
- [x] Für HTTPS: private, Link-Local- und Loopback-Ziele auch nach Adressauflösung abgewiesen, oder HTTPS bleibt aus.
- [x] Gastrechte (Kamera, Mikrofon, Ort, Clipboard, Pop-ups, Downloads, Uploads) abgelehnt.

## Comments

- 2026-12-12: Spike auf Branch `spike/design-studio-04`, Bericht [04-quellen-isolation.md](../research/spikes/04-quellen-isolation.md). Windows 11, Electron 45.7.0: Projekt-HTML und Dev-URL frei mit der Quellpolicy aus dem Bericht (Spec S9); externes HTTPS nur mit einem Egress-Proxy, der selbst auflöst; die Haken von Electron allein halten DNS-Rebinding nicht auf, Local Network Access löste keine Rechteanfrage aus. Nach Spec S1 bleibt HTTPS aus, Ticket 21 ist geparkt.
- Kriterium 1 nur für Windows erfüllt; macOS und Linux: `harness.mjs` dort wiederholen (Ticket 22). Kriterium 3 ist über „HTTPS bleibt aus“ erfüllt. Bekannte Lücke: `document.execCommand('copy')` schreibt ohne Rechteprüfung in die Zwischenablage. Nicht gemessen: `preconnect`, `dns-prefetch`, QUIC, DoH, WebTransport hinter dem Proxy, Verbindungen nach 10.x und 169.254.x (nur die Entscheidung). Der Spike-Code bleibt auf dem Branch.
