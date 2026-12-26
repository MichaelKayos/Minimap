# 59: Politur der Handyseite

**What to build:** Die Handyseite wirkt aus einem Guss: Abstände, Schrift, Knöpfe, Übergänge und Zustände folgen überall denselben Regeln.

**Type:** task

**Blocked by:** 52, 56, 58

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 44, 45, 49

**Anforderungen:** A1

## Anlass

Vom Nutzer am 25.12.2026: „die approvals im main chat scheinen nicht korrekt zu funktionieren. Ich werde immer gefragt und es sprint zwischen den buttons. Generell fühlt sich die seite sluggish an. Manchmal verschwindet der seiten titel. Inhalte laden oft spät rein, es gibt viel flash of content und wenig user feedback. Auch die UI beäuchte noch etwas polishing“

Der Nutzer nennt keine einzelnen Stellen. Darum beginnt das Ticket mit einer Durchsicht, nachdem die Umbauten aus 52, 56 und 58 stehen.

## Abnahmekriterien

- [ ] Bilder aller Ansichten bei 320, 390 und 430 px, hell und dunkel, mit Lade-, Leer- und Fehlerzustand; daraus eine nach Wirkung sortierte Liste von Befunden im Kommentar.
  - Prüfung: review · Bilder und Liste · manual
- [ ] Der Nutzer hat die Liste gesehen und gewählt, was gebaut wird.
  - Prüfung: review · Antwort im Kommentar · Nutzer
- [ ] Das Gewählte ist gebaut, mit Bildern vorher und nachher; Bewegung achtet „Bewegung reduzieren“.
  - Prüfung: review · Bilder · manual
- [ ] Am iPhone abgenommen.
  - Prüfung: review · am Gerät · Nutzer

## Comments

- 25.12.2026, drei Reviews (Bedienung, Zuverlässigkeit und Sicherheit, Produkt und Markt). Behoben: Freigabe ohne sichtbaren Befehl; „Alles erlauben“ ohne Rückfrage; Benachrichtigungen nach dem Neuladen aus; Springen bei kurzem Funkloch; „Unterbrechen“ wechselte den Platz; angefangener Auftrag wurde zur Antwort; Lesefehler sah aus wie Laden; Antwortknopf ohne Wort; Freigaben ohne Gegenstand für VoiceOver; Projektfilter verdeckte Wartende; Fokus ging beim Schließen verloren.
- Offen: Die Handyseite folgt der großen iOS-Schrift nicht (feste Pixelwerte in `tokens.css`), und sie hat kein helles Design.
- Lücken gegenüber anderen Produkten, je ein Ticket: 61 bis 65. Ohne Ticket, weil sie Entscheidungen ändern: Änderungen einer laufenden Session ansehen, Ausgabe gescheiterter Befehle (ändert 18), Slash-Befehle und Skills (ändert 11), Modellwechsel im laufenden Chat, Push bei geschlossener Seite, Zugriff über ein privates VPN.
