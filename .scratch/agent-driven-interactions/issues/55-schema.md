# 55: Datenmodell und Migrationsvorschlag anzeigen

**What to build:** Visualisiere Tabellen mit Schlüsseln und eine neue Spalte samt Beispieldaten und SQL-Vorschau für PostgreSQL.

**Type:** task

**Blocked by:** 37, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 55](../specs/uebergabe.md#auftrag-55) · [Prüfwege](../prototype/auswahlseiten/index.html#database) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs database` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [ ] Eine Beziehung und beide Schlüssel bleiben im Text und per Tastatur erkennbar. Ungültige und bereits belegte Spaltennamen sperren die Übernahme.
- [ ] TEXT und INTEGER erzeugen unterschiedliche Vorschläge. Pflichtfelder weisen auf die Zahl betroffener Zeilen und den vorgesehenen Füllwert hin.
- [ ] Die Vorschau gibt nur den strukturierten Vorschlag zurück. Kein Datenbankzugriff oder SQL-Vollzug. Tests decken Wechsel von Pflicht zu optional ab.

## Comments
