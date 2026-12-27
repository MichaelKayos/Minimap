# 05: Fassungen und Migrationen der App-Daten je Datei

**What to build:** Entscheiden und festhalten, wie eine einzelne Datei der App-Daten ihr Format wechselt: wo ihre Fassung steht, wo die Umwandlung liegt und was eine ältere App mit der neuen Datei tut.

**Type:** grilling

**Status:** needs-triage

## Befund

- `src/main/adapters/app-data/index.ts:10`: eine Fassung `VERSION = 1` für alle Dateien. Hebt man sie, sperrt jede ältere App alle Dateien zugleich (`isNewer`, `:12`), nicht nur die geänderte.
- `src/main/adapters/app-data/index.ts:21`: die einzige Umwandlung (`environments.json` von Liste zu `{ entries }`) ist im Adapter fest verdrahtet; es gibt keinen Ort für die nächste.
- Daneben führen Stores ein eigenes `format`: `src/main/sessions/native-store.ts:41` (ab 2 „neuer“) und `:101`, `src/main/workflow/assignment.ts:92`. Zwei Mechanismen für dieselbe Frage.
- PR #49 (gemergt) hat weitere Dateien angelegt (`extension-trust.json`, `extension-tools.json`, `extension-development.json`, `extension-data/<id>/…`, `src/main/ports/app-data.ts:62–80`); die Antwort betrifft sie mit.

## Abnahmekriterien

- [ ] Die Entscheidung steht als ADR unter `docs/adr/`: Fassung je Datei oder global, Ort der Umwandlungen, Verhalten bei neuerer Fassung, Verhältnis zu `format` in den Stores.
  - Prüfung: standard · ADR beantwortet die vier Fragen mit Begründung · manual
- [ ] Für die Umsetzung sind Folgetickets in diesem Bereich angelegt, je eines pro Session.
  - Prüfung: standard · Tickets mit Befund und Kriterien vorhanden · manual
- [ ] Die Karte (`specs/karte.md`, Befund 7) verweist auf die Entscheidung.
  - Prüfung: standard · Verweis vorhanden · manual

## Comments
