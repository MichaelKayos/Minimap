# 93: Gemini mit nativer Session für Überlegungen

**What to build:** Baue eine native Gemini-Session, damit `reasoning` auch für Gemini ankommt.

**Type:** task

**Blocked by:** 56

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Die Kriterien 1 und 4 von Ticket 56 (Gemini-Adapter bildet Überlegung ab, Tests mit Fake-Providern) bleiben offen. Es gibt keine native Gemini-Session; `reasoning` für Gemini ist erst damit möglich.

## Was zu bauen ist

Eine native Gemini-Session wie bei Claude und Codex (Start, Fortsetzen, Abbruch, Journal). Ihr Adapter bildet die Überlegung auf das Ereignis `reasoning` ab; ein Lauf ohne Überlegung liefert keine Zeile.

## Abnahmekriterien

- [ ] Gemini läuft als native Session mit Start, Fortsetzen, Abbruch und Journal, ohne zwei Prozesse in einer Session.
- [ ] Der Adapter bildet Überlegung auf `reasoning` ab; Test mit Fake-Provider: Überlegung vor Text, ohne Text, abgebrochener Lauf, Neustart aus dem Journal, Größengrenze.
- [ ] Ein Lauf ohne Überlegung liefert keine Zeile.
- [ ] Die Zeile zeigt Statuswort und Dauer wie bei den anderen Anbietern (56).

## Comments
