# 27: Inbox liest den Kanal

**What to build:** Die Inbox zeigt den Kanal einer Factory mit allen Nachrichten und Fäden, nur lesend.

**Type:** task

**Blocked by:** 20, 25, 26

**Status:** needs-triage

Plan: [Kanal in der Inbox](../specs/kanal-in-der-inbox.md)

**Anforderungen:** A1, A2, A6, A7, A8, A10

Braucht den ADR aus K2. Lesen eines Branches ohne Arbeitsordner entsteht als gemeinsame Grundlage mit #388.

## Abnahmekriterien

- [ ] Jede Nachricht steht genau einmal da, auch nach Neustart und bei gleichzeitigem Schreiben anderer.
  - Prüfung: critical · Test mit zwei Klonen · manual
- [ ] Fragen an den Nutzer stehen in „Braucht dich“, andere nicht.
  - Prüfung: critical · Test · manual
- [ ] Eine eingehende Nachricht startet nichts und erteilt keine Rechte; der Absender ist als Angabe gekennzeichnet.
  - Prüfung: critical · Test mit gefälschtem Auftrag · manual
- [ ] Ohne Netz bleibt alles lesbar, mit Alter des Standes.
  - Prüfung: standard · Test · manual
- [ ] Arbeitsordner, Index und Branch des Nutzers bleiben unverändert.
  - Prüfung: critical · Test · manual
- [ ] Die Zustellung der Inbox sieht keine Nachricht des Kanals; weder `.minimap/chats` noch das Journal ändern sich.
  - Prüfung: critical · Test · manual
- [ ] Suche, MCP-Server und Kontext lokaler Agenten enthalten keinen Text aus dem Kanal.
  - Prüfung: critical · Test · manual
- [ ] Der Abgleich läuft einmal für alle Fenster, in einer eigenen Ablage, und fragt nie nach Zugangsdaten.
  - Prüfung: critical · Test · manual
- [ ] Mit 5000 Nachrichten öffnet und gleicht der Kanal ab, ohne dass das Fenster stockt; die Grenze steht als Zahl im Test.
  - Prüfung: critical · Messung · manual

## Comments
