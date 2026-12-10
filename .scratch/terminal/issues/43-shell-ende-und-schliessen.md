# 43: Shell: Ende nach `exit` und Schließen der Kachel

**What to build:** Endet die Shell mit Code 0, verschwindet ihre Kachel; mit einem anderen Code bleibt sie mit *beendet (Code n)*, „Schließen“ und „Neu öffnen“ stehen. Wer eine offene Shell-Kachel schließt, wird gefragt, und danach lebt kein Prozess aus ihr mehr.

**Type:** task

**Blocked by:** 25, 42, 49, app-rahmen/38, app-rahmen/41

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidungen 3, 8, 10, 15.

## Abnahmekriterien

- [ ] `exit` mit Code 0 entfernt die Kachel.
- [ ] Ein anderer Code lässt die Kachel mit „beendet (Code n)“ stehen, ein Signal mit „beendet (Signal n)“; die letzte Ausgabe bleibt lesbar.
- [ ] Endet die Shell nicht von selbst, zeigt sie stattdessen „von Minimap beendet“, „Verbindung verloren“ oder „Start gescheitert“, ohne Code (Entscheidung 8, Test je Fall).
- [ ] „Schließen“ entfernt eine beendete Kachel, „Neu öffnen“ startet im selben Ordner eine neue Shell an derselben Stelle.
- [ ] Schließen einer *offenen* Shell fragt nur, wenn in ihr gerade ein Programm läuft (Ticket 49): „„npm run dev“ läuft noch. Schließen?“; ohne Zustimmung bleibt sie. Eine Shell ohne laufendes Programm schließt ohne Rückfrage.
- [ ] Nach dem Schließen lebt kein Prozess aus der Shell mehr, auch kein Kind wie `npm run dev` und kein Hintergrund-Job: Windows über ein Job-Objekt je Shell, Unix SIGHUP an die Shell, dann SIGKILL an alle Prozesse ihrer Sitzung (Entscheidung 15; Test mit Fake-PTY; von Hand auf Windows und macOS geprüft, im Ticket vermerkt). Solange das Job-Objekt fehlt, steht im Ticket, was unter Windows überleben kann.
- [ ] Unter Unix wartet die App beim Beenden bis 3 s auf das Ende der Shells.
- [ ] ✕ in der Kopfzeile einer Shell und `Strg+Umschalt+W` / `⌘⇧W` schließen die Shell wie die Kachel (Rückfrage, solange offen) und damit ihr Feld, auch ohne Teilung; bei Sessions und leeren Feldern bleibt es „Feld schließen“ (Entscheidung 21).
- [ ] Endet die Shell mit Code 0, verschwindet auch ihr Feld; mit anderem Code zeigt die Kopfzeile „beendet (Code n)“ und vorn „Neu öffnen“.
- [ ] Texte auf Deutsch und Englisch.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
- 2026-12-10: Job-Objekt unter Windows aus einem eigenen kleinen N-API-Addon im PTY-Helfer (Prebuild nur für win-x64), kein Patch an node-pty (Plan, Entscheidung 15).
