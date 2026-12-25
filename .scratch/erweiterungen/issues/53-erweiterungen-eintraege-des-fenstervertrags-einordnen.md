# 53: Erweiterungen: Einträge des Fenstervertrags einordnen

**What to build:** Der Nutzer ordnet die Einträge des Fenstervertrags im Bereich Erweiterungen ein: Operation des Katalogs (lesend oder schreibend, mit Stufe), fensterprivat oder entfällt.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 107, 128

**Anforderungen:** A2

## Abnahmekriterien

- [x] Eine Tabelle unter `.scratch/architecture/research/einordnung/` nennt je Eintrag die Einordnung; für jede Operation Wirkung, Stufe und ob nur der Mensch sie auslöst (A23). Zählung vom 24. Dezember 2026: 27 Anfragen, 8 Nachrichten, 7 Ereignisse; 18 fachlich, 0 fensterprivat, 9 unklar.
  - Prüfung: review · Tabelle der Erhebung; Entscheidungen im Plan · manual
  - Beleg: manuell · Tabelle: [c-erweiterungen](../../architecture/research/einordnung/c-erweiterungen.md); entschieden mit E128
- [x] Für die unklaren Einträge (die neun unklaren aus der Zählung, darunter die `events.*`-Einträge) steht eine Entscheidung.
  - Prüfung: review · Zeilen in der Tabelle · manual
  - Beleg: manuell · Die Zeilen, die die Tabelle als `offen` führt, entscheidet E128; der Nachtrag am Ende der Tabelle nennt je Zeile den Ausgang und das Ticket
- [x] Für jeden Eintrag, dessen Antwort heute nur als Ereignis kommt, steht fest, ob die Operation mit einem Ergebnis oder als Strom antwortet.
  - Prüfung: review · Spalte in der Tabelle · manual
  - Beleg: manuell · Spalte „Antwortform“ der Tabelle
- [x] Umfasst lesend oder schreibend mehr als etwa 15 Operationen, nennt die Einordnung den Schnitt in mehrere Tickets, und die Folgetickets sind danach geteilt.
  - Prüfung: review · Tickets im Bereich · manual
  - Beleg: manuell · Die Gruppentickets des Bereichs stehen im Plan unter „Tickets des Umbaus“; jedes nennt seine Einträge und verweist auf die Tabelle

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E128); geschlossen nach E112.
