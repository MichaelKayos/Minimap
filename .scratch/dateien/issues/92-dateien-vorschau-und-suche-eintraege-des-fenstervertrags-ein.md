# 92: Dateien, Vorschau und Suche: Einträge des Fenstervertrags einordnen

**What to build:** Der Nutzer ordnet die Einträge des Fenstervertrags im Bereich Dateien, Vorschau und Suche ein: Operation des Katalogs (lesend oder schreibend, mit Stufe), fensterprivat oder entfällt.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 107, 116, 122, 126

**Anforderungen:** A2

## Abnahmekriterien

- [x] Eine Tabelle unter `.scratch/architecture/research/einordnung/` nennt je Eintrag die Einordnung; für jede Operation Wirkung, Stufe und ob nur der Mensch sie auslöst (A23). Zählung vom 24. Dezember 2026: 21 Anfragen, 7 Nachrichten, 18 Ereignisse; 22 fachlich, 1 fensterprivat, 5 unklar.
  - Prüfung: review · Tabelle der Erhebung; Entscheidungen im Plan · manual
  - Beleg: manuell · Tabelle: [a-dateien](../../architecture/research/einordnung/a-dateien.md); entschieden mit E116, E122, E126
- [x] Für die unklaren Einträge (etwa `preview.show` an einem Slot; dazu `explorer.showFolders` → `listing` und `search.start` → `files`) steht eine Entscheidung.
  - Prüfung: review · Zeilen in der Tabelle · manual
  - Beleg: manuell · Die Zeilen, die die Tabelle als `offen` führt, entscheidet E116, E122, E126; der Nachtrag am Ende der Tabelle nennt je Zeile den Ausgang und das Ticket
- [x] Für jeden Eintrag, dessen Antwort heute nur als Ereignis kommt, steht fest, ob die Operation mit einem Ergebnis oder als Strom antwortet.
  - Prüfung: review · Spalte in der Tabelle · manual
  - Beleg: manuell · Spalte „Antwortform“ der Tabelle
- [x] Umfasst lesend oder schreibend mehr als etwa 15 Operationen, nennt die Einordnung den Schnitt in mehrere Tickets, und die Folgetickets sind danach geteilt.
  - Prüfung: review · Tickets im Bereich · manual
  - Beleg: manuell · Die Gruppentickets des Bereichs stehen im Plan unter „Tickets des Umbaus“; jedes nennt seine Einträge und verweist auf die Tabelle

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E116, E122, E126); geschlossen nach E112.
