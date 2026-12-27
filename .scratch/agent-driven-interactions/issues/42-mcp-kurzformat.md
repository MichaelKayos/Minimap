---
stage: verify
---

# 42: MCP-Kurzformat und Rückweg umsetzen

**What to build:** Ergänze die bestehende Werkzeugdefinition um das Kurzformat. Implementiere Normalisierung, Typregistrierung und den vollständigen Pfad für choice mit Test-Renderer. Verwende den Controller und die Zustelllogik aus 04 und 08.

**Type:** task

**Blocked by:** 01, 02, 04, 08

**Status:** needs-triage

Plan: [Q22–24, Q28, E8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 42](../specs/uebergabe.md#auftrag-42) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Vertrag und Controller mit Fake-Uhr. Der Produktcode liest keine Dateien aus .scratch. Baue den Rendereranschluss über den vorhandenen Port. Weitere Typen werden erst bei verfügbarem Handler gemeldet.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs choice`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [x] Ein Test normalisiert einen Aufruf mit nur requestKey und content. Das Kurzformat liefert optionId, der ausführliche v1-Aufruf mit eigenem Antwortschema weiter sein bisheriges Ergebnis. Unbekannte Typen liefern unsupported.
- [x] 0 und 30 000 ms sind gültig. Ein höherer Wert scheitert vor der Anlage. Ein Test deckt sowohl die Antwort im ersten Aufruf als auch pending mit anschließendem wait_for_response ab.
- [x] Ein Retry mit anderer JSON-RPC-ID oder Wartezeit behält interactionId und cursor. Abweichender fachlicher Inhalt erzeugt conflict. Zwei Sessions mit gleichem requestKey können einander weder lesen noch bestätigen.
- [x] Fehler liefern isError, stabilen Grund, Feldpfad und Korrekturregel ohne Eingabewerte. Ein korrigierter ungültiger Aufruf darf denselben Schlüssel nutzen. Freitext, Ablehnung, Ablauf und Abbruch wählen keine Option.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `readCreateRequest` in `src/shared/interactions/interaction.ts` und `quick/choice.ts`, `tests/unit/shared/interactions/quick/choice.test.ts` (Normalisierung, optionId, v1 mit eigenem Schema), `tests/unit/main/interaction-mcp/quick-choice.test.ts` (unbekannter Typ `unsupported`, nichts angelegt); 2 `MAX_WAIT_MS`, 0/30 000 gültig, 30 001 scheitert vor der Anlage, Antwort im ersten Aufruf und pending mit `wait_for_response` (`quick-choice.test.ts`); 3 Retry mit anderer Wartezeit behält interactionId und cursor, anderer Inhalt conflict, zweite Session `unauthorized` (`quick-choice.test.ts`); die JSON-RPC-ID wechselt dort über den SDK-Client, der Test setzt sie nicht selbst; 4 Fehler mit isError, Grund, Pfad und Regel ohne Eingabewerte, korrigierter Aufruf mit gleichem Schlüssel, Freitext, Ablehnung, Ablauf und Abbruch ohne Option (`quick-choice.test.ts`, `choice.test.ts`). Q94: `get_response` mit Ereignis gilt als beantwortet. Keine Kriterien offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
