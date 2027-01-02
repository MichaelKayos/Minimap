# 20: Der Kanal liest seine Nachrichten in einem Zug

**What to build:** `lesen`, `warten` und `fortschritt` holen alle Nachrichten mit einem Git-Aufruf statt mit einem je Nachricht.

**Type:** task

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md) · Entscheidungen D1

**Anlass:** Bei 399 Nachrichten brauchte `fortschritt` unter Linux 1,4 s (Delivery Manager, 28.12.2026). Unter Windows ist es nicht gemessen und vermutlich deutlich langsamer, und die Zahl der Nachrichten wächst jeden Tag.

## Abnahmekriterien

- [ ] Die Zahl der Git-Aufrufe wächst nicht mit der Zahl der Nachrichten.
  - Prüfung: standard · Test zählt die Aufrufe bei 5 und 50 Nachrichten · manual
- [ ] Ausgabe und Lesezeichen sind dieselben wie vorher.
  - Prüfung: critical · vorhandene Tests unverändert · manual
- [ ] Die Dauer mit rund 400 Nachrichten ist unter Windows vorher und nachher gemessen.
  - Prüfung: standard · Messung in der CI · manual

## Comments
