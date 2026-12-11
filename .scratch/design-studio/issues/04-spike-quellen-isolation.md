# 04: SP-02: Quellen und Isolation prüfen

**What to build:** Für Projekt-HTML, lokale Dev-URL mit HMR und externes HTTPS nachweisen, welche Netz- und Rechtegrenzen je Plattform sicher halten.

**Type:** research

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §9, §12 SP-02, ADR-B02.

## Abnahmekriterien

- [ ] Matrix je OS und Quellart mit Freigabe oder Deaktivierung.
- [ ] Redirects, Unterrahmen, Subresources, WebSockets und Service Worker unterliegen der Quellpolicy (Fixtures).
- [ ] Für HTTPS: private, Link-Local- und Loopback-Ziele auch nach Adressauflösung abgewiesen, oder HTTPS bleibt aus.
- [ ] Gastrechte (Kamera, Mikrofon, Ort, Clipboard, Pop-ups, Downloads, Uploads) abgelehnt.

## Comments
