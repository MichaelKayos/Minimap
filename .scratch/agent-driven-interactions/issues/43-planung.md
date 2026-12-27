---
stage: verify
---

# 43: Tagesplanung und Auftragsrahmen bereitstellen

**What to build:** Registriere budget und scope im Quick-Pfad. Binde die bestehenden Eingaben und die Vorschau in Übersicht und nativen Chat ein. Das Ergebnis ist ein Auftragstext mit Grenzen oder eine geordnete Aufgabenliste.

**Type:** task

**Blocked by:** 11, 42, native-agent-sessions/47

**Status:** needs-triage

Plan: [Q20, Q38, E4, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 43](../specs/uebergabe.md#auftrag-43) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nutze den lokalen Zeitplan und den CSV-Auftrag im Clickdummy als Testdaten. Die Simulation ist eine Referenz für das Verhalten. Kein Start eines Arbeitsauftrags.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs budget`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [x] Mit 90 Minuten passen 20, 45 und 25 Minuten genau. Eine weitere Aufgabe mit 15 Minuten sperrt das Senden. Bei 120 Minuten bleiben 15 übrig. Leere Auswahl und doppelte Aufgaben-IDs scheitern auch im Host.
- [x] Tastaturaktionen ändern Priorität und Budget. Das bestätigte Ergebnis enthält minutes und nur die geordneten taskIds. Die Vorschau folgt der Reihenfolge. Ursprüngliches Budget und geänderter Nutzerwert sind getrennt.
- [x] scope verlangt nach dem Trimmen include und acceptance. exclude darf leer sein. Grenzen bleiben in Vorschau und Antwort sichtbar. Das Ergebnis erteilt keine Datei- oder Ausführungsrechte.
- [x] Ein Test wechselt zwischen Session, Übersicht und zurück. Beide Komponenten erhalten ihren Entwurf und lassen den normalen Composertext unverändert. Erst die bestätigte Vorschau erzeugt genau ein Ereignis.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `quick/budget.ts`, `tests/unit/shared/interactions/quick/budget.test.ts` und `PlanningBlocks.test.ts` („90 von 90“, „15 Min. zu viel“ sperrt Senden, „15 Min. frei“), leere Auswahl und doppelte IDs im Host abgewiesen; 2 Priorität per Alt+Pfeil (`PlanningBlocks.test.ts`), Budget über natives Zahlenfeld (Test setzt den Wert, kein Tastenereignis), Antwort nur `minutes` und geordnete `taskIds`, Vorschau in Reihenfolge, ursprüngliches Budget getrennt („120 Min. statt 90“, `quick-planning.test.ts`); 3 `quick/scope.ts` mit `scope.test.ts` (include und acceptance nach Trimmen, exclude leer erlaubt, `grants` ist `unknown_field`), Grenzen in Vorschau (`plan-view.node.test.ts`); 4 `NativeChat.planning.test.ts` wechselt Session, Übersicht und zurück, beide Entwürfe und der Composertext bleiben, genau ein Senden nach Bestätigung (für scope nur „nichts gesendet“, das eine Ereignis belegt `quick-planning.test.ts` im Hauptprozess). Q97: die App öffnet die Seite „Entscheidungen“ nie von selbst. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
