# 34: Gespeicherte Felder bleiben erhalten: `stored-layout` wird offen

**What to build:** Art und Angaben eines Feldes sind offen und werden mit dem Schema der Erweiterung geprüft, die die Art anmeldet; was niemand mehr anmeldet, bleibt gespeichert und steht als „nicht verfügbar“.

**Type:** task

**Blocked by:** 03, 24

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 18, 22, 51, 98, 104, 105, 106

**Anforderungen:** A10, A21

**Geteilte Dateien:** `src/shared/contract/stored-layout.ts`, `src/shared/contract/stored-tabs.ts`, `frame/tab-memory.ts`, `src/renderer/src/frame/layout.ts`, `frame/layout-memory.ts`.
**Hinweis (Entscheidung 76):** `viewSubjectSchema` in `src/shared/agent-api/view.ts` kennt eine geschlossene Menge dessen, was der Hauptbereich zeigt. Wird `Content` offen, führt dieses Ticket die Menge nach oder nennt unter `## Comments`, warum sie bleibt.


## Abnahmekriterien

- [ ] Das Schema in `src/shared/contract/stored-layout.ts` nimmt Felder mit unbekannter Art an und gibt sie unverändert zurück; der Hauptprozess speichert weiter nur.
  - Prüfung: critical · Unit-Test: Lesen und Schreiben einer Anordnung mit unbekannter Art verliert nichts · test
- [ ] `Content` in `frame/layout.ts` ist keine geschlossene Vereinigung von neun Arten mehr; die Angaben einer Art prüft das Schema ihrer Ansicht.
  - Prüfung: standard · Typ und Unit-Tests der Anordnung · test
- [ ] Die heutigen Arten prüft das Schema weiter streng: Ein Pfad aus dem Ordner hinaus fällt weg wie heute (Entscheidung 115). Angaben einer unbekannten Art sind auf Form und Größe begrenzt.
  - Prüfung: critical · `layout-store.test.ts` und `stored-tabs.test.ts` unverändert grün; Unit-Test mit zu großen Angaben · test
- [ ] Ob ein Inhalt noch gilt, sagt `resolve` der Ansicht: neue ID, Leseansicht, weg oder lädt noch (Entscheidung 114). „Weg“ schließt das Feld, die Nachbarn bekommen den Platz; ein Feld mit Ungespeichertem schließt nie von selbst.
  - Prüfung: critical · `layout-memory.node.test.ts` unverändert grün; Unit-Test je Antwort und ohne `resolve` · test
- [ ] Ein Feld mit unbekannter Art oder Angaben, die das Schema der Ansicht ablehnt, zeigt „nicht verfügbar“ und wird nie gelöscht; nach dem Einschalten der Erweiterung zeigt es wieder seinen Inhalt.
  - Prüfung: critical · Unit-Test vor und nach dem Anmelden · test
- [ ] Dasselbe gilt für ein solches Feld in einem gemerkten Tab. Ansichten mit `stored: false` werden wie heute nie gemerkt.
  - Prüfung: critical · Unit-Test über `stored-tabs.ts` und `tab-memory.ts` mit unbekannter Art; je nie gemerkte Art ein Fall · test
- [ ] Die Grenze beim Zurückgehen auf eine ältere App steht in `docs/breaking-changes.md` (Entscheidung 98).
  - Prüfung: standard · Eintrag gegen ADR 0060 abgeglichen · manual
- [ ] Jede Anordnung aus `fixtures/` von vor der Änderung liest sich unverändert.
  - Prüfung: critical · Unit-Test über die Fixtures · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidungen 95 und 116).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe außer den genannten · manual

Ausnahmen von der Testregel:

- Keine. Die Fälle in `layout-store.test.ts` (152 bis 157), `stored-tabs.test.ts` (103 bis 108) und `right-sidebar-store.test.ts` (50 bis 63) prüfen heutige Arten und bleiben.

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Gemerkter Stand beim Start: Solange ein Inhalt noch lädt oder beim Laden von selbst wegfiel, wird nichts gespeichert, bis der Nutzer etwas ändert; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6 (`stores/layout-memory.ts`). Test (critical, gemerkte Stände): Neustart mit spät gelesener Session-Liste und mit gescheitertem Lesen, `layouts.json` bleibt unverändert.
