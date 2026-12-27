---
stage: verify
---

# 30: Befunde und Belege im Bericht erkunden

**What to build:** Zeige Befunde, gebundene Quellstellen und offene Prüfungen aus einer lokalen Berichtsfassung. Teste die Ansichten gegen denselben Datenbestand.

**Type:** task

**Blocked by:** 13, 26

**Status:** needs-triage

Plan: [E3, Q81](../specs/entscheidungen.md) · [Auftrag 30](../specs/uebergabe.md#auftrag-30) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Filter, Tabelle, Diagrammalternative und Belegansicht verwenden dieselben IDs und dieselbe Revision. Eine Ansicht lässt sich mit der Tastatur bedienen.
- [x] Die Quelle öffnet an der gebundenen Stelle. Fehlende, veraltete und nicht prüfbare Belege werden erkennbar. Ein fehlender Test erscheint nie als bestanden.
- [ ] Eine Informationsseite erhöht keinen Zähler. Eine daraus erzeugte verknüpfte Entscheidung zählt exakt einmal.
- [x] Ein Test prüft, dass eine fehlende Quelle und eine ungeprüfte Behauptung als solche sichtbar bleiben. Eine ausgewählte Quelle ist keine Freigabe für weitere Lesezugriffe.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `ReportBlock.vue` liest Filter, Tabelle, Diagramm und Beleg aus einer Zeilenliste mit Revision, Pfeiltasten über `report-view.ts`; `ReportBlock.test.ts` („dieselben Befunde mit derselben Revision“, „mit den Pfeiltasten“); 2 `ReportEvidence.vue` öffnet die gebundene Zeile, Zustände Belegt, Veraltet, Quelle fehlt, Nicht prüfbar, Ungeprüft, fehlender Test bleibt „Kein Test · Ungeprüft“ (`ReportBlock.test.ts`, `report-view.node.test.ts`); Review-Befund B19 behoben (veralteter Beleg öffnet „Heutigen Stand“, fehlende Datei hat Vorrang), IPC-Fehler zeigt jetzt „openFailed“ statt „nicht gefunden“; 4 `ReportBlock.test.ts` („fehlende Quelle und ungeprüfte Behauptung“), die gewählte Quelle fragt nur diesen Pfad ab und erteilt keine Freigabe (`transmitted(api)` falsch). Offen: Kriterium 3, Satz 2. Eine Informationsseite erhöht keinen Zähler (`report-view.node.test.ts`, `quick-report.test.ts`), aber eine aus dem Bericht erzeugte, verknüpfte Entscheidung gibt es nicht (Review-Befund B20): das Schema kennt keinen Bezug zum Bericht, der Test zählt nur eine unabhängige Auswahl. Das braucht eine Produktentscheidung zu Schema und Ablauf. Randfall ohne Test: scheitert der erste `existingFiles`-Aufruf, zeigen alle Quellen „Quelle fehlt“ statt eines eigenen Worts. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
