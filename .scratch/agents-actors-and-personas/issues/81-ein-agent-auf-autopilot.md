# 81: Ein Agent auf Autopilot

**What to build:** Ein Agent auf Autopilot ist eine Zeile in der Liste der Autopiloten aus Pull Request #333, mit demselben Stapel und denselben Grenzen: An holt sich das Mini-Brain die nächste Arbeit aus dem Backlog des Agenten, aus reagiert der Agent nur, wenn er angesprochen wird.

**Type:** task

**Blocked by:** 80, 79, 78, sessions/74

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 39, 51, 72, 90, 105, 151, 176

**Anforderungen:** A20, A23, A25

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Der Agent erscheint als Zeile in der Liste der Autopiloten, ab Werk aus; es gibt kein zweites Modell und keine zweite Liste. Einschalten ist eine Operation mit dem Merkmal „nur der Mensch“.
  - Prüfung: critical · Test über das Tor je Art von Aufrufer; Test: eine Liste · manual
- [ ] Braucht der Agent eine Operation über seiner Stufe, landet eine Anfrage in der Inbox des Nutzers; er stellt die Arbeit zurück und nimmt die nächste (E51).
  - Prüfung: critical · Test: Anfrage in der Inbox, nächstes Ticket begonnen, kein Ausweichen auf einen anderen Weg · manual
- [ ] Nach einem Neustart des Kerns arbeitet er erst weiter, wenn jeder frühere Lauf abgeglichen ist (E105); `max_concurrent_runs` und die Grenzen der Liste begrenzen ihn (E90).
  - Prüfung: critical · Test mit `unclear`-Lauf und mit erreichter Grenze · manual
- [ ] Die Läufe sind native Läufe über den Harness (E72).
  - Prüfung: standard · Test: Eintrag im Register mit Herkunft Autopilot · manual
- [ ] Läuft im selben Ordner auch der Autopilot je Ordner, laufen beide nebeneinander als zwei Zeilen derselben Liste, jede mit ihren Grenzen (E176, E151); eine Session hat weiter höchstens einen Schreiber (A24).
  - Prüfung: critical · Test mit beiden Zeilen an: Jede hält ihre Grenzen, keine Session bekommt zwei Schreiber · manual

## Comments
