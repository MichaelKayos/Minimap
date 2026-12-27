---
stage: verify
---

# 35: Freigegebene Netzaufrufe vermitteln

**What to build:** Leite eine konkret freigegebene Anfrage durch den Host. Nutze einen simulierten Transport und die Rechte aus 10.

**Type:** task

**Blocked by:** 10

**Status:** needs-triage

Plan: [Q31–32, Q81](../specs/entscheidungen.md) · [Auftrag 35](../specs/uebergabe.md#auftrag-35) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Die Anfrage zeigt Zweck, Methode, Ziel und Daten. Einmalrechte werden atomar verbraucht.
- [x] Tests blockieren fremde Zielwechsel, unerlaubte Weiterleitungen, lokale Adressen und widerrufene Rechte. Keine impliziten Cookies oder Zugangsdaten.
- [x] Offline bleibt der letzte Stand lesbar. Keine allgemeine Netzwerkfreigabe für die Gastseite.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `InteractionNetwork.vue` zeigt Zweck, Methode, Ziel und Daten (`InteractionFrame.network.test.ts`), Einmalrecht synchron geprüft und verbraucht (`network-grants.ts`, `network-grants.test.ts`: zwei Gäste, genau ein Abruf); 2 Zielbindung, Weiterleitungen, lokale Adressen, Widerruf und Header-Positivliste in `network-grants.test.ts`, `network-relay.test.ts`, `network-targets.test.ts`, `network-access.test.ts`; Review-Befund A12 (Widerruf während des Abrufs verwirft die Antwort) behoben; 3 letzter Stand offline lesbar (`network-grants.test.ts`), keine allgemeine Netzfreigabe der Gastseite (`interaction-policy.test.ts`). Grenze, wie im Ticket vorgesehen: geprüft mit dem simulierten Transport `tests/fakes/network-transport.ts`. In der App ist kein echter Transport verdrahtet, die Netzroute antwortet `unavailable`, die Doku nennt `content.network` als noch nicht verfügbar (Review-Befund S5). Der echte Transport samt „kein Cookie-Speicher, kein App-Proxy“ folgt in [66](66-netz-transport.md). Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
