# 125: App, Fenster, Layout und Browser: Einträge des Fenstervertrags einordnen

**What to build:** Der Nutzer ordnet die Einträge des Fenstervertrags im Bereich App, Fenster, Layout und Browser ein: Operation des Katalogs (lesend oder schreibend, mit Stufe), fensterprivat oder entfällt.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 107, 122, 129, 130, 174

**Anforderungen:** A2

## Abnahmekriterien

- [x] Eine Tabelle unter `.scratch/architecture/research/einordnung/` nennt je Eintrag die Einordnung; für jede Operation Wirkung, Stufe und ob nur der Mensch sie auslöst (A23). Zählung vom 24. Dezember 2026: App 29 Anfragen, 15 Nachrichten, 11 Ereignisse; 10 fachlich, 26 fensterprivat, 8 unklar. Browser 13 Anfragen; 0 fachlich, 11 fensterprivat, 6 unklar.
  - Prüfung: review · Tabelle der Erhebung; Entscheidungen im Plan · manual
  - Beleg: manuell · Tabelle: [c-app-fenster-layout](../../architecture/research/einordnung/c-app-fenster-layout.md), [c-browser](../../architecture/research/einordnung/c-browser.md); entschieden mit E122, E129, E130, E174
- [x] Für die unklaren Einträge (`browser.openTab`, `browser.navigate`, `browser.capture`; dazu Prompts und Einrichtung aus dem Bereich Einstellungen) steht eine Entscheidung.
  - Prüfung: review · Zeilen in der Tabelle · manual
  - Beleg: manuell · Die Zeilen, die die Tabelle als `offen` führt, entscheidet E122, E129, E130, E174; der Nachtrag am Ende der Tabelle nennt je Zeile den Ausgang und das Ticket
- [x] Für jeden Eintrag, dessen Antwort heute nur als Ereignis kommt, steht fest, ob die Operation mit einem Ergebnis oder als Strom antwortet.
  - Prüfung: review · Spalte in der Tabelle · manual
  - Beleg: manuell · Spalte „Antwortform“ der Tabelle
- [x] Umfasst lesend oder schreibend mehr als etwa 15 Operationen, nennt die Einordnung den Schnitt in mehrere Tickets, und die Folgetickets sind danach geteilt.
  - Prüfung: review · Tickets im Bereich · manual
  - Beleg: manuell · Die Gruppentickets des Bereichs stehen im Plan unter „Tickets des Umbaus“; jedes nennt seine Einträge und verweist auf die Tabelle

## Comments

- 2026-12-24: Entschieden vom Nutzer am 24. Dezember 2026 (E122, E129, E130, E174); geschlossen nach E112.
