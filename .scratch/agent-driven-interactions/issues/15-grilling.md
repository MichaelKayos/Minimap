---
stage: verify
---

# 15: Fragerunden und Empfehlungen umsetzen

**What to build:** Verbinde die geführte Frage mit der kompakten Übersicht auf demselben lokalen Entwurf. Nutze den Release-Ablauf aus dem Clickdummy einschließlich Zweigwechsel und Überspringen.

**Type:** task

**Blocked by:** 14, 26

**Status:** needs-triage

Plan: [Q20, Q50, E1, Q81](../specs/entscheidungen.md) · [Auftrag 15](../specs/uebergabe.md#auftrag-15) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Eine Runde zeigt nur entscheidbare Fragen mit Empfehlung, Gründen und Kommentar. Sammelauswahl warnt vor Überschreiben.
- [x] Bedingte Folgefragen, Zurück und Wiederaufnahme behalten Antworten. Geänderte Voraussetzungen markieren Folgeantworten.
- [x] Eigene Antwort und Ablehnung sind erreichbar. Die Übersicht trennt offene und bestätigte Entscheidungen.
- [x] Standard ist eine Frage oder eng gekoppelte Gruppe. Die Übersicht und die geführte Ansicht verwenden denselben Entwurf. Pausieren, Überspringen, Recherche und Ablehnen haben unterschiedliche Ergebnisse.
- [x] Der Wechsel Pilotteam → Alle Nutzer entfernt Pilotdauer und Kommentar aus Vorschau, Pflichtprüfung und Versand. Zurückwechseln stellt sie zur erneuten Bestätigung bereit.
- [x] Lokale Schritte brauchen keinen Modellaufruf. Ein notwendiger Zwischenversand zeigt Empfänger und Umfang. Eine unbekannte Restlänge erhält keine Prozentanzeige.
- [x] Für den späteren Quick-Aufruf grilling ist der Renderer über stabile Schritt- und Options-IDs ansprechbar. Die Fachlogik lässt sich mit lokalen Testdaten ohne MCP-Client prüfen.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Fachlogik ohne MCP-Client in `src/shared/interactions/quick/grilling-round.ts` mit `tests/unit/shared/interactions/quick/grilling-round.test.ts` (nur entscheidbare Fragen `:39`, Zurück `:68`, eigene Antwort `:82`, Pilotteam → Alle Nutzer und zurück `:109`, `:124`, Übersicht offen/bestätigt auf demselben Entwurf `:154`, Sammelwahl-Warnung `:176`, veraltete Folgeantwort `stale` `:186`, keine Gesamtzahl bei offenem Pfad `:201`, Gruppen `:246`); Wiederaufnahme über Neustart `tests/unit/main/interaction-frame/grilling-block.test.ts:82`, lokale Schritte ohne Ereignis und Modellaufruf `:68`; im Rahmen `tests/unit/renderer/src/components/interactions/GrillingBlock.test.ts` (Empfehlung ohne Vorauswahl und Prozent `:76`, Rückfrage mit Empfänger und Umfang `:147`, Später/Überspringen/Rückfrage/Ablehnen getrennt `:163`, Sammelwahl `:199`); stabile Schritt- und Options-IDs in `tests/unit/shared/interactions/quick/grilling.test.ts:41`, `:76`. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
