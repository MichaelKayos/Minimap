# 17: Übergaben je Verbindung steuern

**What to build:** Bei „blockiert“ und „hängt ab von“ zwischen Sessions den Übergabemodus, die Voraussetzung, den Folgeauftrag und die Freigabe einstellen. Die Vorschau an die vorhandene Inbox anbinden. Die automatische Ausführung folgt in 32.

**Type:** task

**Blocked by:** 16

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 13, 38.

## Abnahmekriterien

- [ ] Pro Verbindung lassen sich manuelle, halbautomatische und automatische Übergabe unterscheiden. Beide Beziehungsrichtungen lösen Quelle und Empfänger richtig auf.
- [ ] Eine neue, kopierte oder umgekehrte Verbindung übernimmt keine lokale Startfreigabe. Vor der Aktivierung sind Empfänger, Bedingung und Auftrag sichtbar.
- [ ] Bei manueller Übergabe bleiben Zustellung und Start getrennt. Halbautomatische Übergaben zeigen Ergebnis, Empfänger und änderbaren Folgeauftrag in der Inbox.
- [ ] Regeln gehören zum lokalen Profil. Ohne ausdrückliche Bestätigung wird keine Automatik aktiviert. Dieses Ticket richtet Regeln und Freigabe ein. Automatische Ausführung folgt in 32.

## Comments

[Freigabe](../../whiteboards/prototype/bibliothek/clickdummy.html#uebergabe) · [Zwei Vorgänger](../../whiteboards/prototype/bibliothek/clickdummy.html#parallel) · [Bedingungen und Zusammenführung](../../../src/shared/workflows/engine/routing.ts) · [Inbox-Zustellung](../../../src/renderer/src/stores/inbox-delivery.ts)

15.12.2026 · Übergabe an den Autopilot. Regeln und Freigabe in der Inbox.
