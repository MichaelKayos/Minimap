# 111: Session und erster Auftrag entstehen zusammen

**What to build:** Eine native Session entsteht mit ihrer ersten Nachricht oder gar nicht. Stürzt Minimap dabei ab, steht der Chat mit der Nachricht als „unklar“ da, und nur der Nutzer sendet erneut.

**Type:** task

**Blocked by:** 106, 110

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 3 · Entscheidungen 367, 372, 382, 401

**Anforderungen:** A24, A25

**Entwurf:** Der Entwurf kommt vom UX Designer, bevor gebaut wird.

Heute öffnet jeder Weg zuerst eine leere Session und schickt danach den Auftrag; zwischen beiden Schritten bleibt nach einem Absturz ein leerer Chat. Vor der Übergabe an den Anbieter steht der Auftrag schon im Verlauf (`item.start`, D22), danach ist der Ausgang ungewiss.

Zwei Dateien sind beteiligt, `session-register.json` und `native-sessions.json`; die Reihenfolge des Schreibens entscheidet, was ein Absturz hinterlässt. Sie steht fest: erst der Eintrag im Register, dann der Auftrag in `native-sessions.json`, dann „übergeben“ am Eintrag, erst danach geht die Nachricht an den Anbieter ([Session-Dienst](../../architecture/specs/session-dienst.md), Abschnitt „Ein Start“).

Als erste Nutzer stellt das Ticket zwei Stellen um, die sofort senden: den Entwurf eines Pull Requests (`src/renderer/src/stores/pr-drafts.ts`) und den Auftrag aus einem Dokument (`markdown-handoff.ts`).

## Abnahmekriterien

- [ ] Der Dienst nimmt Entwurf und Startwahl in einem Aufruf an und antwortet mit der Session oder einem geschlossenen Grund. Nach einer sicheren Ablehnung gibt es keine Session, und der Entwurf ist unverändert da.
  - Prüfung: critical · Test je Grund: Eintrag, Verlauf und Entwurf vorher und nachher · manual
- [ ] Stürzt Minimap ab, bevor „übergeben“ gespeichert ist, wurde sicher nichts gesendet: Der nächste Start räumt Eintrag und Auftrag weg, und der Entwurf steht da. Danach gibt es genau einen Chat mit der Nachricht im Zustand „unklar“. Nie ist die Nachricht weg.
  - Prüfung: critical · Test mit Abbruch vor und nach jedem Speichern und um die Übergabe an den Anbieter · manual
- [ ] Minimap sendet nie von selbst noch einmal, auch nicht nach Neustart, Neuladen oder erneutem Verbinden des Handys. Erneutes Senden ist ein Klick des Nutzers und nutzt die vorhandene Prüfung vor dem Fortsetzen (`confirmLost`), damit kein zweiter Schreiber entsteht.
  - Prüfung: critical · Test zählt die Läufe am Fake-Anbieter; Test: alter Prozess lebt noch, erneutes Senden wird abgewiesen · manual
- [ ] Eine Terminal-Session entsteht mit dem Start ihres Programms: Er zählt als erstes Senden, auch ohne ersten Prompt (E401).
  - Prüfung: standard · Test: direkte PTY ohne Prompt, Eintrag vorhanden · manual
- [ ] Der Chat zeigt „unklar“ als Wort, die Nachricht und eine Aktion zum erneuten Senden, in Deutsch und Englisch, ohne erklärenden Satz; das Handy zeigt dasselbe Wort.
  - Prüfung: review · Komponententest in beiden Sprachen; Live-Prüfung · manual
- [ ] Dieselbe Anfrage zweimal ergibt eine Session, auch nach einem Neustart (heute `alreadyStarted` am Handy und `previous` im Katalog).
  - Prüfung: critical · Test je Gesicht mit Wiederholung nach Neustart · manual
- [ ] `sessions.start` für eine native Session ohne `prompt` und ohne `source` antwortet mit einem geschlossenen Grund, statt einen leeren Chat anzulegen. `docs/breaking-changes.md` nennt das.
  - Prüfung: standard · Test über CLI und MCP; Eintrag im Dokument · manual

## Comments
- 2026-12-29, Architekt: Mit remote-control/375 in #372 heißt „Auftrag in `native-sessions.json`“ in der festen Reihenfolge „in der Datei des Chats“. Die Reihenfolge selbst bleibt.

- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Gezielter Vitest-Lauf unter Linux mit 305 bestandenen Tests in 20 Dateien. `first-turns.test.ts` prüft die einmalige Übergabe und den fehlenden Beleg, `native-prepared.test.ts` die Wiederaufnahme nach Neuladen und den Entzug der Rechte. `catalog-session-commands.test.ts` weist einen leeren nativen Start zurück. Offen bleiben die Abnahme mit echten Anbietern, die Anzeige bei unklarer Übergabe in beiden Sprachen und der Vergleich der Startwege nach einem Absturz.
