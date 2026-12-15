# 33: Chats zwischen Inbox und Todo fortsetzen

**What to build:** Verknüpfe beide Ansichten in beide Richtungen mit demselben Entwurf, Verlauf und Lesestand.

**Type:** task

**Blocked by:** 32, agent-inbox/35

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q07, Q20, Q21, Q22, Q24.

Einstieg über src/renderer/src/stores/inbox-chat-open.ts, src/renderer/src/composables/use-inbox-chat-open.ts, #page=inbox. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] In Inbox öffnen funktioniert vor dem ersten Versand als Entwurf und danach mit derselben Thread-ID. Zurück zum Entwurf erhält auch das noch ungespeicherte Elternformular, Selektion und Eingaben.
- [ ] Antworten nach Schließen des Formulars bleiben lesbar. Eine ungelesene Nachricht wird nur über die bestehende Inbox gezählt. Tests decken zwei parallele Unterhaltungen, verspätete Antworten und Umbenennen ab.
- [ ] Ein Empfängerwechsel oder Senden in der Inbox erscheint beim richtigen Todo. Fokus kehrt zur Eingabe zurück. Fehlende lokale Verknüpfung bietet keinen toten Sprung und startet keinen neuen Chat.
- [ ] Die Unterhaltung ist in der Inbox mit Titel, Todo- oder Schrittbezug, Empfängern, Entwurf bzw. letzter Nachricht, Uhrzeit, Aktivität und Ungelesen-Status auffindbar. Vor der ersten Nachricht eröffnet die Inbox-Aktion lediglich den Entwurf.
- [ ] Aus der Inbox wahlweise die gespeicherten Details oder „Zurück zum Entwurf“ mit dessen aktuellem Inhalt öffnen. Tests prüfen Text, Empfänger und Position nach Navigation, zwei Chats mit unterschiedlichen Entwürfen sowie Lesen ohne doppelten Zähler.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
