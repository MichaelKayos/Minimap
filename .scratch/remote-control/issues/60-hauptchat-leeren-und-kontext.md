---
stage: verify
---

# 60: Hauptchat leeren, und wie voll sein Kontext ist

**What to build:** Oben rechts steht, wie viel vom Kontext belegt ist. Von dort lässt sich der Hauptchat leeren: Er beginnt frisch, das bisherige Gespräch bleibt als Session erhalten.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 20, 61, 62

**Anforderungen:** A1

## Anlass

Vom Nutzer am 25.12.2026: „ich brauche auch die möglichkeit einen hauptchat zu clearen, ich brauche auch eine context größen indikator oben rechts“

## Abnahmekriterien

- [x] Am Handy steht in jedem nativen Chat oben rechts der belegte Kontext in Prozent, bernsteinfarben und rot ab denselben Schwellen wie am Rechner. Antippen nennt die Zahlen.
  - Prüfung: standard · Unit- und Komponententest · manual
- [x] „Chat leeren“ beginnt den Hauptchat neu, am Handy und am Rechner. Das bisherige Gespräch geht nicht verloren: Es steht am Rechner als gewöhnliche Session da.
  - Prüfung: critical · Unit-Test · manual
- [x] Solange ein Auftrag läuft oder eine Anfrage offen ist, leert nichts den Chat.
  - Prüfung: critical · Unit-Test · manual
- [x] Am Handy braucht es das Recht, Sessions zu starten; der Rechner prüft es.
  - Prüfung: critical · Unit-Test · manual

## Comments

- 25.12.2026: Ohne Messwert (direkt nach dem Verdichten oder wenn der Anbieter nichts nennt) bleibt der Kreis als Weg zum Leeren stehen. Vom Handy ist das geleerte Gespräch danach nicht mehr zu lesen, siehe Ticket 65.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)).
- 26.12.2026: Archivieren ersetzt „Chat leeren“, siehe Tickets 67 und 69. Die Anzeige des Kontexts bleibt.
