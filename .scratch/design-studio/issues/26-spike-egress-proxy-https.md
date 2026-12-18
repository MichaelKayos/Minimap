# 26: Spike: Egress-Proxy für externe HTTPS-Seiten

**What to build:** Einen Egress-Proxy im Hauptprozess prüfen, der Namen selbst auflöst, jede Adresse gegen private, Link-Local- und Loopback-Ziele prüft und zur geprüften IP verbindet; Voraussetzung, um Ticket 21 zu entparken (S1).

**Type:** research

**Blocked by:** —

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Spike 04](../research/spikes/04-quellen-isolation.md)

## Abnahmekriterien

- [ ] Rebinding-Fälle aus Spike 04 (fetch, img, iframe, wss, Service Worker, Navigation) auf Windows, macOS und Linux abgewiesen.
- [ ] QUIC/HTTP3, DoH und WebTransport hinter dem Proxy gemessen.
- [ ] Entscheidung: Ticket 21 bauen oder HTTPS dauerhaft aus.

## Comments

- 2026-12-12: angelegt nach den Spikes 03–07 (S1, Ticket 21 geparkt).
