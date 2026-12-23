---
stage: verify
---

# 23: Vorlagen, Favoriten und Werkzeuge verwalten

**What to build:** Verwalte bereinigte, nach Herkunft getrennte Vorlagen und angeheftete Werkzeuge im bestehenden Katalog. Prüfe Import mit und ohne Agentenverbindung.

**Type:** task

**Blocked by:** 20, 22

**Status:** needs-triage

Plan: [Q41, Q48, Q58–59, Q69, Q81](../specs/entscheidungen.md) · [Auftrag 23](../specs/uebergabe.md#auftrag-23) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Das Sidepanel zeigt ausschließlich eine Liste. Angeheftete Favoriten erscheinen oben, ohne dafür einen Gast zu starten.
- [x] „Komponenten“ steht am Ende des Sidepanels „Entscheidungen“. Der Katalog zeigt die Interaktionsmöglichkeiten für Agenten mit Beispielen.
- [x] Bereinigungsvorschau trennt App-, persönliche, Projekt- und Teamvorlagen. Importierte Inhalte durchlaufen die Prüfung.
- [x] Gespeicherte Werkzeuge funktionieren offline und markieren agentenabhängige Funktionen.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) `tests/unit/renderer/src/components/interactions/DecisionsLibrary.test.ts` („steht oben, auch geschlossen und unter dem Statusfilter, ohne dass sein Gast startet“: eine `nav`, kein `open`), `tests/unit/renderer/src/interactions/decision-pins.node.test.ts`. (2) `DecisionsLibrary.test.ts`: letztes Element der Liste ist „Komponenten“, „zeigt jeden Baustein mit seinem MCP-Beispiel“; `DecisionsList.test.ts` („„Komponenten“ nach allen Einträgen“). (3) Herkunft App/Persönlich/Team in `DecisionsLibrary.test.ts` („trennt Vorlagen nach Herkunft …“), Projekt in `tests/unit/main/interaction-mcp/template-library.test.ts` („trennt persönliche, Projekt- und Teamvorlagen“); Bereinigungsvorschau Bleibt/Entfernt in `TemplateSaveDialog.test.ts`; Prüfung von Importen in `template-library.test.ts` („prüft Importe aus dem Repository bei jedem Lesen …“) und `tests/unit/shared/interactions/templates/library.test.ts` („weist einen manipulierten Import ab …“). (4) `DecisionsLibrary.test.ts` („markiert agentenabhängige Funktionen und öffnet das Werkzeug ohne Agent“, „nennt als Wort, ob die Session des Werkzeugs läuft, ohne eine Verbindung zu behaupten“, B30). Review-Funde behoben: Teamvorlage entfernt genau die gelesene Datei und erst nach Bestätigung (I3/B24, 8caa8abbb); Vorlagen nehmen keine Definition mit, Komponenten-Interaktionen sind gesperrt (I5); gleicher Slug mit anderem Namen ist `conflict` (I6, e1ddbc15e). Offen ohne eigenes Kriterium: Ein Altbestand mit zwei Titeln je ID blockiert das Speichern (Folge von I6). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
