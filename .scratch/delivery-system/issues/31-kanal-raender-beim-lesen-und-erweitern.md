# 31: Kanal, seltene Fälle beim Erweitern und Lesen

**What to build:** Vier Randfälle aus der Prüfung von Ticket 23 und 24 sind behoben.

**Type:** bug

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

Herkunft: Prüfung des Delivery Managers vom 28.12.2026. Vor dem nächsten Umstieg nicht nötig; umsetzen mit Ticket 13 (Inkrement I).

## Abnahmekriterien

- [ ] Hängt jemand den ersten Eintrag an ein Dokument, während `erweitern --dateien` läuft, bleibt der Eintrag erhalten.
  - Prüfung: critical · Test · manual
- [ ] Lässt sich der gemerkte Lesestand nicht lesen, etwa in einem flachen Klon, gelten alte Nachrichten nicht ohne Hinweis wieder als neu.
  - Prüfung: standard · Test · manual
- [ ] Eine von Hand gepushte Nachricht mit Umlaut im Dateinamen ist sichtbar.
  - Prüfung: standard · Test · manual
- [ ] Ist der gemeinsame Stand selbst der Branch eines Pull Requests und hat der Nutzer ihn ausdrücklich als Push-Ziel erlaubt, braucht nicht jede Lieferung ein eigenes Ja. Der Auftrag des Delivery Managers sagt das.
  - Prüfung: standard · Test der erzeugten Aufträge · manual

## Comments
