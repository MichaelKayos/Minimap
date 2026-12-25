# 67: Bibliothek: ein Befund statt der Annahme über den Schaden

**What to build:** Ob die gezählte Streuung bei Meldungen, Fokus und Ansagen jemanden hindert, ist nicht beobachtet; ein Blick in die laufende App und in die Bug-Tickets macht daraus einen Befund.

**Type:** research

**Blocked by:** –

**Status:** ready-for-human

Plan: [Komponenten-Bibliothek des Rahmens](../specs/komponenten-bibliothek.md) · Discovery · Entscheidungen 5, 8

Läuft zuerst und allein (Entscheidung 8): Findet es nichts, was ein Nutzer merkt, endet der Plan nach G2. Antwort auf Befund 1 (P0) der [Prüfung](../../../docs/review/plan-komponenten-bibliothek-2026-12-24.md). Mit `npm run live`; nie in eine Session des Nutzers schreiben.

## Abnahmekriterien

- [ ] Drei bis fünf der gezählten Abweichungen sind in der laufenden App angesehen: ein Dialog ohne `return-focus` (wo steht der Fokus nach dem Schließen), ein Fehlertext je mit `alert`, `status` und ohne Rolle, eine `popover`-Fläche ohne Anmeldung im Stapel (Esc, Fokus).
  - Prüfung: review · Je Fall Bild oder Film und ein Satz, was ein Nutzer merkt · manual
- [ ] Die Bug-Tickets des Repos sind nach Fällen durchgesehen, in denen ein uneinheitliches Muster der Fehler war (bekannt: workflow-board/26).
  - Prüfung: review · Liste der Tickets mit Muster im Kommentar · manual
- [ ] Das Ergebnis steht im Plan unter „Problem“ und ersetzt den Satz „Annahme, nicht belegt“ durch den Befund, auch wenn er heißt: Niemand merkt es.
  - Prüfung: standard · Plan nachgeführt · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „Komponenten-Bibliothek des Rahmens“.
- 2026-12-24, Person: Der Befund entsteht in einer Sitzung mit dem Nutzer, nicht im Lauf des Orchestrators (Entscheidungen 70 und 75 des Schwesterplans).
