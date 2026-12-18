# 21: Externe HTTPS-Seiten

**What to build:** Externe HTTPS-Seiten im Nutzer-Tab öffnen und markieren, nur wenn SP-02 die Netzgrenze für die Plattform freigibt.

**Type:** task

**Blocked by:** 04, 11

**Status:** needs-info — geparkt nach Spec S1, bis ein Egress-Proxy im Hauptprozess einen eigenen Spike oder ein eigenes Ticket hat und unter Windows, macOS und Linux besteht

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Quellpolicy aus 04 an Navigation und Netzgrenze umgesetzt.
- [ ] Ungültige Zertifikate und interne Ziele führen zu „Adresse blockiert“.
- [ ] Kein Screenshot im Auftrag ohne ausdrückliche Auswahl.
- [ ] Ohne Freigabe aus 04 bleibt HTTPS auf der Plattform aus.

## Comments

- 2026-12-12: geparkt nach Spec S1. [Spike 04](../research/spikes/04-quellen-isolation.md) zeigt: Die Haken von Electron halten DNS-Rebinding nicht auf (`fetch`, `img`, `iframe`, `wss`, Service Worker und Navigation erreichten einen internen Server), Local Network Access löste keine Rechteanfrage aus. Nur ein Egress-Proxy im Hauptprozess, der selbst auflöst, jede Adresse prüft und zur geprüften Adresse verbindet, hielt alle Wege auf, gemessen nur unter Windows. Vor dem Bau fehlen: ein Spike oder Ticket für diesen Proxy (Adressformen mit `classify-check.mjs` als Startpunkt, IPv6, mehrere A/AAAA-Einträge, nur Port 443, Zeitlimits, QUIC/DoH/WebTransport) und sein Lauf unter macOS und Linux. Bis dahin ergibt `https:` in Ticket 11 „Adresse blockiert“.
