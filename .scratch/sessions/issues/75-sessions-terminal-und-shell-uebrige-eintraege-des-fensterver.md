# 75: Sessions, Terminal und Shell: übrige Einträge des Fenstervertrags einordnen

**What to build:** Der Nutzer ordnet die Einträge der Bereiche Sessions (mit Harness-Details und Import) und Terminal und Shell ein, die der Session-Kern und der Harness nicht schon tragen.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 75, 76, 92, 100, 114, 115, 117

**Anforderungen:** A2

## Abnahmekriterien

- [x] Eine Tabelle unter `.scratch/architecture/research/einordnung/` nennt je Eintrag: Operation des Katalogs mit Stufe, fensterprivat, entfällt oder „gehört nicht zum Session-Kern dieses Plans“ (`fork`, `archive`, `compact`, `revert`; E75). Zählung vom 24. Dezember 2026: Sessions 93 Anfragen, 88 fachlich, 5 fensterprivat, 5 unklar; Terminal und Shell 0 fachlich, 14 fensterprivat, 3 unklar.
  - Prüfung: review · Tabelle der Erhebung; Entscheidungen im Plan · manual
  - Beleg: manuell · Tabellen: [b-sessions](../../architecture/research/einordnung/b-sessions.md), [b-terminal-shell](../../architecture/research/einordnung/b-terminal-shell.md); entschieden mit E114, E115, E117
- [x] Für `terminal.close`, `terminal.reconnect` und `shell.startAgent` steht eine Entscheidung.
  - Prüfung: review · Zeilen in der Tabelle · manual
  - Beleg: manuell · E117: Alle 17 Einträge von Terminal und Shell bleiben beim Fenster; der fachliche Teil von `shell.startAgent` geht in `sessions.start`
- [x] Für jede Fähigkeit, die eine Operation wird und kein Ticket hat, entsteht ein Ticket im Bereich.
  - Prüfung: review · Tickets im Bereich · manual
  - Beleg: manuell · Die Gruppentickets des Bereichs stehen im Plan unter „Tickets des Umbaus“; jedes nennt seine Einträge und verweist auf die Tabelle

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E114, E115, E117); geschlossen nach E112.
