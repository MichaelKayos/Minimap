# 46: Komponenten über MCP auffindbar machen

**What to build:** Vervollständige die Typauskunft und die gezielte Hilfe für die elf Kurzformate. Prüfe den vollständigen Rückweg über den lokalen Test-Provider, die bereits implementierten Fachansichten, den Composer und den Terminal-Link.

**Type:** task

**Blocked by:** 14, 15, 29, 30, 34, 43, 44, 45

**Status:** needs-triage

Plan: [Q43, Q68, Q70, E4–5, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 46](../specs/uebergabe.md#auftrag-46) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Verwende die vorhandenen Komponenten. Dieses Ticket ergänzt die Zuordnung und die Tests. Die elf Standardvorlagen aus 13 und die elf Kurzformate sind getrennte Mengen.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs all`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [ ] get_capabilities nennt nur registrierte und in der Session verfügbare Typen. get_docs mit quick/<type> liefert genau ein Schema, einen kopierbaren Aufruf, die Rückgabe und typische Fehler. Ohne Fähigkeit ist der Textweg verfügbar.
- [ ] Ein datengetriebener Vertragstest prüft die elf Basistypen aus quick.mjs all (ohne style und architecture, die in 52 folgen) gegen den tatsächlichen Handler, einschließlich nicht eindeutiger IDs, ungültiger Verzweigungen und unpassender Antworttypen. Bei einer Abweichung scheitert der Test.
- [ ] Je ein E2E-Fall zeigt die Auswahl über das Plus-Menü im nativen Chat und über einen gebundenen Terminal-Link. Teilnehmer, ID, Version und Eingabeentwurf bleiben erhalten. Das Öffnen sendet nichts.
- [ ] Ein Quiz bleibt bis zur Freigabe privat. Ein Bericht ohne Entscheidungsbedarf bleibt informational. Der schnelle Aufruf für choice braucht keinen vorangehenden Katalogabruf und erzeugt bei Wiederholung keine zweite Seite.

## Comments
