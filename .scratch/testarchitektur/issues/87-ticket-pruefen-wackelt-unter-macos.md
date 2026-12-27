# 87: „Ticket prüfen“ wackelt unter macOS beim Wechsel zwischen Rückgabe und Prüfchat

**What to build:** Unter macOS scheiterte `jobs/07-backlog-steuern/ticket-pruefen.e2e.mjs` › „behält Prüfnotiz, Frage und Textauswahl beim Wechsel zwischen Rückgabe und Prüfchat“ einmal: Der Chat zeigte „Prüfchat nicht verfügbar“ statt „Antwort ausstehend“. Einzeln wiederholt lief der Fall grün.

**Type:** bug

**Status:** needs-triage

## Was passiert

- [Lauf 50564005922](https://github.com/MichaelKayos/Minimap/actions/runs/50564005922), „macOS / Electron (2/3)“: `expect(locator).toContainText("Antwort ausstehend")` an `getByRole('region', { name: 'Chat' })`, erhalten „… Prüfchat nicht verfügbar …“. Die Wiederholung meldet „Wackelt (einzeln grün)“.
- Schon früher einmal als Nachtlauf-Issue gemeldet (Liste der geschlossenen Issues mit dem Label `nachtlauf`).

## Abnahmekriterien

- [ ] Die Ursache ist benannt: Wann zeigt der Chat „Prüfchat nicht verfügbar“, obwohl der Fall eine Antwort erwartet?
  - Prüfung: standard · Trace oder Protokoll unter `## Comments` · manual
- [ ] Der Fall läuft im Flake-Lauf unter macOS in allen Durchgängen grün.
  - Prüfung: standard · Link auf den Lauf unter `## Comments` · manual

## Comments
- 2026-12-20, macOS, Stufe fake, [Lauf 50592023992, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50592023992): `behält Prüfnotiz, Frage und Textauswahl beim Wechsel zwischen Rückgabe und Prüfchat` scheitert mit `toContainText`; GitHub-Issue #271 hierher übernommen und geschlossen.
