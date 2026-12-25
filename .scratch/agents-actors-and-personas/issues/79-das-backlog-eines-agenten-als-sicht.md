# 79: Das Backlog eines Agenten als Sicht

**What to build:** Eine Operation liefert das Backlog eines Agenten: die ihm zugewiesenen Tickets des Boards und die angenommenen Aufträge aus seiner Inbox, in einer Reihenfolge.

**Type:** task

**Blocked by:** workflow-board/69, agent-inbox/60, workflow-board/71

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 37, 63

**Anforderungen:** A18

Den Namen der Operation legt das Ticket fest (im Plan offen).

## Abnahmekriterien

- [ ] Die Sicht entsteht bei jedem Aufruf aus Board und Inbox; es gibt keine eigene Datei für das Backlog.
  - Prüfung: standard · Test: Zuweisung am Ticket ändern, Sicht ändert sich · manual
- [ ] Die Reihenfolge ist festgelegt und im Doc-Kommentar beschrieben; blockierte Tickets stehen hinter freien.
  - Prüfung: standard · Unit-Test der Reihenfolge · manual
- [ ] Die Agenten-Verwaltung zeigt das Backlog eines Agenten; Status als Wort.
  - Prüfung: review · Komponententest und Live-Prüfung · manual

## Comments
