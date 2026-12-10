# 30: Shell: Ende nach `exit` und Schließen der Kachel

**What to build:** Endet die Shell mit Code 0, verschwindet ihre Kachel; mit einem anderen Code bleibt sie mit *beendet (Code n)*, „Schließen“ und „Neu öffnen“ stehen. Wer eine offene Shell-Kachel schließt, wird gefragt, und danach lebt kein Prozess aus ihr mehr.

**Type:** task

**Blocked by:** 25, 29, app-rahmen/38, app-rahmen/41

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidungen 3, 8, 10, 15.

## Abnahmekriterien

- [ ] `exit` mit Code 0 entfernt die Kachel.
- [ ] Ein anderer Code (auch ein Absturz der Shell) lässt die Kachel mit „beendet (Code n)“ als Wort stehen; die letzte Ausgabe bleibt lesbar.
- [ ] „Schließen“ entfernt eine beendete Kachel, „Neu öffnen“ startet im selben Ordner eine neue Shell an derselben Stelle.
- [ ] Schließen einer *offenen* Shell-Kachel fragt immer nach („„Terminal“ ist noch offen. Schließen?“); ohne Zustimmung bleibt sie.
- [ ] Nach dem Schließen lebt kein Prozess aus der Shell mehr, auch kein Kind wie `npm run dev` (Test mit Fake-PTY; von Hand auf Windows und macOS geprüft, im Ticket vermerkt). Das nutzt die Zusage aus `terminal/25`.
- [ ] ✕ in der Kopfzeile einer Shell und `Strg+Umschalt+W` / `⌘⇧W` schließen die Shell wie die Kachel (Rückfrage, solange offen) und damit ihr Feld, auch ohne Teilung; bei Sessions und leeren Feldern bleibt es „Feld schließen“ (Entscheidung 21).
- [ ] Endet die Shell mit Code 0, verschwindet auch ihr Feld; mit anderem Code zeigt die Kopfzeile „beendet (Code n)“ und vorn „Neu öffnen“.
- [ ] Texte auf Deutsch und Englisch.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
