# 39: PTY-Helfer: Neustarts begrenzen

**What to build:** Der PTY-Helfer unter Windows startet nach einem Absturz nicht mehr endlos neu, sondern höchstens eine feste Zahl von Malen; danach bleibt er aus, und die Terminals zeigen das als Wort.

**Type:** task

**Status:** ready-for-agent

Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 1, Nr. 12 (VS Code: `MaxRestarts = 5`, Herzschlag meldet nur). Bezug: ADR 0008, `src/main/adapters/node-pty/win32/pty.ts`.

## Entwurf

- Heute: Neustart außer bei Absturz in der ersten Sekunde, auch nach drei gescheiterten Starts; kein Herzschlag.
- Entschieden 2026-12-10: höchstens 5 Neustarts in 5 Minuten; nach 5 Minuten ohne Absturz zählt es neu. Danach zeigen die Terminals „Verbindung verloren“ (Entscheidung 8 im Plan Shell) und statt „Neu öffnen“ den Knopf „Neu verbinden“, der den Helfer startet und den Zähler zurücksetzt. Keine eigene Meldung, kein Banner.
- Offen für später: ein Herzschlag wie in VS Code (nur melden), erst wenn ein Hänger nach dem Start beobachtet wird.

## Abnahmekriterien

- [ ] Der Helfer startet höchstens 5-mal in 5 Minuten neu; nach 5 Minuten ohne Absturz zählt es neu.
- [ ] Danach zeigen betroffene Terminals „Verbindung verloren“ und „Neu verbinden“; der Knopf startet den Helfer neu und setzt den Zähler zurück. Kein Banner, keine Benachrichtigung.
- [ ] Texte auf Deutsch und Englisch.
- [ ] Tests mit Fake-Helfer für Grenze und Rücksetzen.
- [ ] `npm run check` und `npm run quality:change` grün.


## Comments
