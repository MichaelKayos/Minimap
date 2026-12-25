# 13: Läufe mit einem Turn gehen durch den Harness

**What to build:** Die Wege über `AgentTurns` (Inbox, Autopilot mit einem anderen Anbieter als der Vorgabe, Antworten ohne Schreibrecht, Gedanken der Minimap-Agenten) und die unabhängige Prüfung (`NativeAgentProvider.review`) laufen als Session mit einem Turn über den Harness.

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 46, 72

**Anforderungen:** A6

**Wartet auf:** Pull Request #352 (Inbox im Alltag) in `main` (E143): Er bringt eine weitere Implementierung von `AgentTurns` für Codex.

## Abnahmekriterien

- [ ] Jeder dieser Läufe hat einen Eintrag im Session-Register mit seiner Herkunft und endet mit einem Ergebniswort.
  - Prüfung: standard · Test je Weg mit dem Fake-Anbieter · manual
- [ ] Das Verhalten der Aufrufer ist unverändert: Inbox, Interview, Ideation, Workflow-Assistent und Prüfung bekommen dieselben Antworten.
  - Prüfung: standard · Bestehende Tests dieser Bereiche laufen · manual
- [ ] `AgentTurns.startTurn` hat außerhalb des Harness keinen Aufrufer mehr.
  - Prüfung: review · Suche im Code, Ergebnis im Kommentar des Tickets · manual
- [ ] Antworten der Interaktionsseiten erreichen eine Session über `sessions.send` statt über `InteractionReach`, sobald agenten-zugriff/26 gebaut ist; bis dahin bleibt dieser Punkt offen und steht als Kommentar am Ticket.
  - Prüfung: review · Test oder Kommentar · manual

## Comments

**2026-12-25, neuer Aufrufer (REL-11):** Seit agents-actors-and-personas/71 rufen auch die Gedanken des mitgelieferten Agenten `AgentTurns.startTurn` (`src/main/agents/thought.ts`). Sie und die Zustellung der Inbox lesen den Ereignisstrom über einen gemeinsamen Leser, `readTurn` in `src/shared/turn-reader.ts`; er bekommt nur eine Funktion, die den Strom liefert, damit auch ein Wurf beim Start `unclear` ist; `startTurn` und der Abbruch bleiben bei jedem Aufrufer. Eigene Leser haben weiter die Antworten ohne Schreibrecht (`src/main/providers/read-only-reply.ts`) und der Autopilot (`src/main/autopilot/ticket-turn.ts`). Den Agenten hängt agents-actors-and-personas/78 an den Harness; das dritte Kriterium hier bleibt offen, bis auch das gebaut ist. Welches der zwei Tickets zuerst kommt, ist offen.
