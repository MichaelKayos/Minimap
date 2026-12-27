---
description: "Soll ein lokaler Client (CLI, Agent in einer Session, Browser für dev:web) die laufende App über einen Socket steuern, und was darf er?"
---

# 116: Grilling: Live-Zugriff von außen auf die laufende App

**Früher:** `architecture/116`

**What to build:** Klärt mit dem Product Owner, ob die CLI (the-minimap-cli) die laufende App live erreichen soll oder ohne App über dieselben Module arbeitet, und welche Einträge ein lokaler Client dann darf.

**Type:** grilling

**Status:** ready-for-human

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [ ] Entschieden: Live-Zugriff ja oder nein; wenn ja, für welche Bereiche (lesen, Tickets schreiben, Session starten) und nie für Terminals.
- [ ] Entschieden: Wer ein Token bekommt; ob Agenten in Sessions, die Minimap startet, es sehen dürfen (Repo-Inhalte und Agentenausgaben gelten als nicht vertrauenswürdig).
- [ ] Entschieden: was ohne laufende App geschieht (Fehler, App starten, ohne Fenster laufen; Bezug autopilot-ohne-fenster/01).
- [ ] Ergebnis in `the-minimap-cli/spec.md` und als Nachtrag zu ADR 0024; 243 entsprechend triagiert.

## Comments

2026-12-15: Aus dem Grilling zu ADR 0024 hierher verschoben (Q23), noch offen: Dürfen Agenten in Sessions das Token sehen? Muss `build` von CLI und Kern gleich sein, oder reicht `protocol`? Alles zum Socket (Ort, Einstellung, Freigaben). Bis dahin arbeitet die CLI ohne laufende App über dieselben Module (Q3).

- 2026-12-20: Für die CLI entschieden im Grilling von agenten-zugriff (Q4, Q5, [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md)): Live-Zugriff ja, über eine eigene versionierte Tür, die nur den Katalog der Agenten-API spricht (kein internes `build`); Zugriff je Aufrufer mit Token je Session oder benanntem Client-Token; ohne App `app-not-running`, die App startet nicht. Offen hier nur noch Bereiche außerhalb der Agenten-API.

- 2026-12-23: Vom Nutzer entschieden: Lokale Clients bekommen nichts außerhalb der Agenten-API; neue Fälle werden Operationen im Katalog ([Zielarchitektur](../../../docs/architecture.md#zielarchitektur)).
