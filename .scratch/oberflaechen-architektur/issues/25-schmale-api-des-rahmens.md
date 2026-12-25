# 25: Die schmale API des Rahmens statt des Stores `view`

**What to build:** Ansichten lesen den Zustand des Rahmens und wünschen Navigation über eine schmale API; neue Dateien außerhalb des Rahmens importieren keinen Rahmen-Store mehr, außer den vier gemeinsamen Diensten.

**Type:** task

**Blocked by:** 02, 18, 22

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 1 · Entscheidungen 17, 31, 53, 97, 123, 127, 128

**Anforderungen:** A17, A21

## Abnahmekriterien

- [ ] Eine API des Rahmens bietet Lesen (was gezeigt wird) und `navigate`, dessen Vertrag den leisen Wechsel `quiet` kennt (Entscheidung 123); sie gibt keinen Zugriff auf Fokus, Esc, Verlauf oder Tabs. Ansichten bekommen sie als Prop, Stores über den Store `frame-api`; Typ und reine Rechnung liegen in `src/renderer/src/frame/frame-api.ts`, reine Module bekommen sie als Argument.
  - Prüfung: standard · Exporte der API gegen A17 abgeglichen; Unit-Tests · test
- [ ] Die Sperre ist scharf: Der Test aus Ticket 18 scheitert, wenn eine Datei, die nicht auf der Liste steht, einen Rahmen-Store importiert. Frei bleiben `environment`, `settings`, `dialogs` und `notices` als gemeinsame Dienste, benannt an einer Stelle in `scripts/lib/app-frame.mjs`; ihre 217 Zeilen entfallen aus den Listen. Importe, die mit einem Merge von `main` kamen und in keinen der vier Dienste gehen, kommen dabei einmalig als Zeile dazu (Entscheidung 127).
  - Prüfung: standard · Probe-Import in einem Wegwerf-Commit ist rot, ein Import eines Dienstes grün; jede dazugekommene Zeile steht im Kommentar · test
- [ ] `back` geht einen Schritt zurück, auch leise, und sagt, ob es gelang. `onCommit` läuft ohne Rückfrage noch im selben Aufruf, nach „Abbrechen“ nie. `mayShow` bekommt alle Inhalte der geplanten Ansicht (Entscheidung 128).
  - Prüfung: standard · Unit-Test je Fall; `workflow-navigation.node.test.ts` und `agent-steering.test.ts` unverändert grün · test
- [ ] Gebaut sind die Mitglieder, die die Stufen 1 und 3 und Ticket 83 brauchen, in der Form des Entwurfs. Die Tabelle [Wege der Importe in Rahmen-Stores](../research/wege-rahmen-stores.md) stimmt mit den Listen überein: kein Store ohne Weg.
  - Prüfung: standard · Tabelle gegen die Listen nachgezählt · manual
- [ ] Die Listen aus Ticket 18 können nicht wachsen: Ein neuer Import samt neuer Zeile ist ebenso rot, wie bei den Listen aus Ticket 17 über die Zahl in der ersten Zeile jeder Liste (`Zeilen: <n>`).
  - Prüfung: standard · Probe mit Import und Zeile in einem Wegwerf-Commit ist rot · test
- [ ] Mindestens eine bestehende Datei eines Bereichs ist auf die API umgestellt und von der Liste gestrichen; das Rezept für den Umstieg steht in `docs/howto/`.
  - Prüfung: standard · Diff der Liste zeigt die Streichung · manual
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Kriterium zur Obergrenze ergänzt (Befund IMPORTEURE-3 aus dem Review von Ticket 18): Mit `STORE_IMPORTERS_ENFORCED` allein ließe sich die Sperre mit einer neuen Zeile umgehen, A17 verlangt eine Liste, die nur schrumpft.
- 2026-12-25: Der Merge von #333 brachte sieben neue Importe von Rahmen-Stores, die `importeure-der-rahmen-stores.test.ts` nur meldet (Liste im Kommentar von Ticket 18). Bevor dieses Ticket die Prüfung scharf stellt, sind sie zu lösen.
- 2026-12-25, nachgeführt: Die Zahl der Zeilen steht seit TICKET-3 in jeder Liste selbst und wird in `scripts/lib/app-frame.mjs` geprüft; hier bleibt der Schalter `STORE_IMPORTERS_ENFORCED`. Wer Zahl und Zeile zusammen erhöht oder innerhalb einer Liste tauscht, fällt nur im Diff auf (Kommentar in Ticket 17).
- 2026-12-25, Kriterium 3 steht wieder im alten Wortlaut, eine Änderung gilt erst mit Zustimmung des Nutzers. Vorschlag, offen für Luis: „Die Listen aus Ticket 18 können nicht wachsen: Ein neuer Import samt neuer Zeile ist ebenso rot, wie bei den Listen aus Ticket 17 über die Zahl in der ersten Zeile jeder Liste (`Zeilen: <n>`).“
- 2026-12-25, Vorschlag zu Kriterium 3 angenommen (Entscheidung 81), Wortlaut geändert.
- 2026-12-25, Maß beim Scharfstellen (TICKET-10 aus dem Review): „Nur weniger“ misst sich an 492 Importen in 296 Dateien, `main` vor dem Umbau (`bd8fa8bdc`, Tabelle im Plan). Berichtigt und nachgemessen auf `a8a312c26`: heute 532 Importe in 320 Dateien, 498 davon in den Listen, 34 nur gemeldet. Von den 40 mehr kamen 33 mit `main` herein (dort jetzt 525, `9f02c1e28`), 7 entstanden durch die Teilung in Ticket 03. Beim Scharfstellen die Zahl der Importe neben 492 nennen: Kürzere Listen allein belegen noch keinen Fortschritt gegenüber `main`.
- 2026-12-25, nach dem Merge von #351 sind es 15 gemeldete Importe statt sieben (Liste im Kommentar von Ticket 18).
- 2026-12-25, nach dem Merge von #79 sind es 34 gemeldete Importe statt 15 (Liste im Kommentar von Ticket 18).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Die schmale API nimmt keinen Fokus, wo es heute keiner tut (Fälle in Ticket 22), und `showRight` ändert die Spalte rechts nur so wie heute (Ticket 36); bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test je Fall.
- 2026-12-25, nach dem Merge von #284 und #336 sind es 41 gemeldete Importe statt 34 (Liste im Kommentar von Ticket 18); drei der sieben neuen gehen in den Dienst `environment` und bleiben frei.
- 2026-12-25, Entscheidung 123: `quiet` steht im ersten Kriterium. Alter Wortlaut des ersten Satzes: „Eine API des Rahmens bietet Lesen (was gezeigt wird) und `navigate`; sie gibt keinen Zugriff auf Fokus, Esc, Verlauf oder Tabs.“
- 2026-12-25, Entscheidung 127 ersetzt den Kommentar „sind sie zu lösen“: Die Importe aus `main` kommen beim Scharfstellen einmalig auf die Listen. Entscheidung 128: Kriterium zu `back`, `onCommit` und `mayShow` ergänzt. Ein leiser Wechsel achtet bis zum Umzug eines Bereichs auch auf `pageGuarded` ([Bericht](../../../docs/review/abgleich-main-rueckfrage-navigation-app-rahmen-2026-12-25.md)).
