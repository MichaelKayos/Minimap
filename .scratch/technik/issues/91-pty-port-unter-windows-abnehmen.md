# 91: PTY-Port unter Windows abnehmen

**What to build:** Die Tickets 53, 69, 70 und 81 ändern den Weg der Terminals unter Windows, wurden aber auf einer Linux-Maschine gebaut und dort nur gegen Fakes geprüft. Dieses Ticket ist die Abnahme auf einer Windows-Maschine.

**Type:** review

**Blocked by:** 69, 70, 81

**Status:** ready-for-human — braucht eine Windows-Maschine

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `npm run check:full` unter Windows (E2E und Paket).
- Die Konformitätssuite gegen den Windows-Adapter (`npm run test:pty`).
- Von Hand: Session anhängen und trennen, Stoppen, App beenden mit offenen Terminals (keine `attach`- oder `OpenConsole`-Prozesse danach), Helfer im Task-Manager beenden (Hinweis „Verbindung verloren“, Neustart des Helfers).
- `scripts/measure-pty-start.mjs` und `scripts/measure-terminal.mjs` vorher und nachher.

## Abnahmekriterien

- [ ] `npm run check:full` unter Windows grün; die Ausgabe steht unter „Comments“.
- [ ] Die Konformitätssuite läuft gegen den Windows-Adapter grün.
- [ ] Die Punkte von Hand sind geprüft und unter „Comments“ festgehalten.
- [ ] Die Messwerte liegen innerhalb der bisherigen Streuung.

## Comments
