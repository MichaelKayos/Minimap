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

- [ ] Mit 90 Minuten passen 20, 45 und 25 Minuten genau. Eine weitere Aufgabe mit 15 Minuten sperrt das Senden. Bei 120 Minuten bleiben 15 übrig. Leere Auswahl und doppelte Aufgaben-IDs scheitern auch im Host.
- [ ] Tastaturaktionen ändern Priorität und Budget. Das bestätigte Ergebnis enthält minutes und nur die geordneten taskIds. Die Vorschau folgt der Reihenfolge. Ursprüngliches Budget und geänderter Nutzerwert sind getrennt.
- [ ] scope verlangt nach dem Trimmen include und acceptance. exclude darf leer sein. Grenzen bleiben in Vorschau und Antwort sichtbar. Das Ergebnis erteilt keine Datei- oder Ausführungsrechte.
- [ ] Ein Test wechselt zwischen Session, Übersicht und zurück. Beide Komponenten erhalten ihren Entwurf und lassen den normalen Composertext unverändert. Erst die bestätigte Vorschau erzeugt genau ein Ereignis.

## Comments
