# 96: Prüfnotiz nur in das Terminal der gewählten Session

**What to build:** Minimap fügt Prüfnotizen und Fragen zu einem Dokument nur ein, wenn im Terminal noch die gewählte Session läuft.

**Type:** task

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Folge aus Ticket 94 (Entscheidung 251)

**Blocked by:** 94

Seit Ticket 94 prüft Minimap vor dem Einfügen, ob der Anbieter ein Muster hat und die Eingabe leer ist (`pastePrompt` in `src/renderer/src/composables/use-session-terminal.ts`). Hat jemand im selben Terminal die Session gewechselt, etwa mit `/resume`, landet der Text in der anderen Session. Gesendet wird nichts, Enter drückt der Nutzer selbst. Das Verhalten ist älter als Ticket 94. Die Oberfläche kennt den Namen in der Eingabe nicht sicher, weil der Titel auch eine Zusammenfassung sein kann.

## Abnahmekriterien

- [ ] Zeigt das Terminal erkennbar eine andere als die gewählte Session, fügt Minimap nichts ein und nennt den Grund.
  - Prüfung: critical · Test: Session im selben Terminal gewechselt, kein Schreiben ins PTY · manual
- [ ] Lässt sich die Session am Bildschirm nicht erkennen, bleibt das heutige Verhalten.
  - Prüfung: standard · Test: Eingabe ohne Namen, leere Eingabe wird gefüllt · manual

## Comments
