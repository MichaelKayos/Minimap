---
stage: verify
---

# 55: Datenmodell und Migrationsvorschlag anzeigen

**What to build:** Visualisiere Tabellen mit Schlüsseln und eine neue Spalte samt Beispieldaten und SQL-Vorschau für PostgreSQL.

**Type:** task

**Blocked by:** 37, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 55](../specs/uebergabe.md#auftrag-55) · [Prüfwege](../prototype/auswahlseiten/index.html#database) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs database` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [x] Eine Beziehung und beide Schlüssel bleiben im Text und per Tastatur erkennbar. Ungültige und bereits belegte Spaltennamen sperren die Übernahme.
- [x] TEXT und INTEGER erzeugen unterschiedliche Vorschläge. Pflichtfelder weisen auf die Zahl betroffener Zeilen und den vorgesehenen Füllwert hin.
- [x] Die Vorschau gibt nur den strukturierten Vorschlag zurück. Kein Datenbankzugriff oder SQL-Vollzug. Tests decken Wechsel von Pflicht zu optional ab.

## Comments

**2026-12-20, Erweiterung des Kurzformats (Entscheidung des Nutzers):** Die feste Regel (jede Tabelle `id`, die erste bekommt die Spalte, alle weiteren verweisen 1:n auf sie) erfüllte Kriterium 1 nur teilweise: Ab drei Tabellen zeigte die UI Fremdschlüssel, die kein Agent geliefert hat. Deshalb trägt das Kurzformat jetzt optional `tables[i].columns:[{name,type,primaryKey?,references?:{tableId,column}}]` (1 bis 50, Name nach `^[a-z][a-z0-9_]{0,62}$`, `type` kurzer Anzeigetext bis 63 Zeichen, nie im SQL) und `targetTableId` für die Tabelle, die die neue Spalte bekommt.
- Ohne beide Felder gilt die feste Regel unverändert (abwärtskompatibel, das bisherige Beispiel bleibt gültig, Fixture `example`).
- Sobald eines der Felder da ist, gilt nur, was der Agent liefert: Ziel ist `targetTableId` (ohne Angabe die erste Tabelle), belegte Namen sind die `columns` der Zieltabelle (ohne `columns` keiner), Schlüssel und Beziehungen stammen nur aus den Spalten. Eine Tabelle ohne `columns` hat dann keine Schlüssel. `tableId` der Antwort ist die Zieltabelle, `rows` zählt deren Zeilen.
- Fachregeln: unbekannte Zieltabelle, Verweis auf unbekannte Tabelle oder auf eine Spalte, die die Tabelle nicht nennt (auch bei Tabelle ohne `columns`): `known_option`; doppelte Spaltennamen: `unique_ids`; zweiter Primärschlüssel einer Tabelle: `too_many` am Pfad `…/primaryKey`. Ein Verweis auf die eigene Tabelle ist erlaubt.
- Nachgezogen: `quick.mjs` (Schema, Beispiel in `prototype/auswahlseiten/engineering.js`, fünf neue Negativfälle in `check`), Fixture (`declared`, `declaredAnswer`, zehn neue Negativfälle), `COMPONENT_DOCS`, `QUICK_ERRORS`, Werkzeugtext in `tools.ts`, Serverversion 1.37.0.

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege (mit dem erweiterten Kurzformat oben): 1 `tests/unit/renderer/src/components/interactions/DatabaseBlock.test.ts:74`, `:95`, `database-declared-view.node.test.ts:63`, `:99`, `tests/unit/shared/interactions/quick/database-declared.test.ts:61`. 2 `tests/unit/shared/interactions/quick/database.test.ts:97`, `DatabaseBlock.test.ts:114`. 3 Nutzlast ohne SQL, „Nicht ausgeführt“, kein Abruf, Pflicht→optional (`database.test.ts:105`, `:122`, `DatabaseBlock.test.ts:114`, `tests/unit/main/interaction-frame/quick-database.test.ts:59`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
