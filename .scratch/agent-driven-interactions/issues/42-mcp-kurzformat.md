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

- [ ] Ein Test normalisiert einen Aufruf mit nur requestKey und content. Das Kurzformat liefert optionId, der ausführliche v1-Aufruf mit eigenem Antwortschema weiter sein bisheriges Ergebnis. Unbekannte Typen liefern unsupported.
- [ ] 0 und 30 000 ms sind gültig. Ein höherer Wert scheitert vor der Anlage. Ein Test deckt sowohl die Antwort im ersten Aufruf als auch pending mit anschließendem wait_for_response ab.
- [ ] Ein Retry mit anderer JSON-RPC-ID oder Wartezeit behält interactionId und cursor. Abweichender fachlicher Inhalt erzeugt conflict. Zwei Sessions mit gleichem requestKey können einander weder lesen noch bestätigen.
- [ ] Fehler liefern isError, stabilen Grund, Feldpfad und Korrekturregel ohne Eingabewerte. Ein korrigierter ungültiger Aufruf darf denselben Schlüssel nutzen. Freitext, Ablehnung, Ablauf und Abbruch wählen keine Option.

## Comments
