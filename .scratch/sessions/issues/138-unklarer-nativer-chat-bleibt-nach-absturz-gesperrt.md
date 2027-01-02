# 138: Ein unklarer nativer Chat bleibt nach einem Absturz gesperrt, bis der Nutzer ihn freigibt

**What to build:** Nach einem Absturz des Kerns gibt nur das Ja des Nutzers im Fenster einen unklaren nativen Chat frei. Dass der Kern beendet ist, belegt nicht, dass der Agent beendet ist.

**Type:** bug

**Status:** ready-for-agent

Plan: [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2, [Session-Dienst](../../architecture/specs/session-dienst.md) · Entscheidungen 105, 395 · Gehört zu [108](108-fortsetzen-anhalten-und-klaeren-im-session-dienst.md)

**Gefunden in:** [Minimap-Fork #30](https://github.com/Luis85/Minimap-Fork/pull/30), am Code gelesen auf `894481b98c`. Der Code liegt noch nicht in `main`. Nach Empfehlung des Architekten vor dem Merge von #30 beheben.

## Befund

- Für native Chats speichert das Register die Prozessnummer des Kerns, nicht die des Agenten (`src/main/sessions/session-owners.ts`).
- Ist dieser Kern beendet, meldet `processState` `ended`. `settle` in `src/main/sessions/session-service.ts` antwortet dann `clear`, auch ohne Fenster, und der Chat lässt sich neu belegen.
- `tests/unit/main/sessions/session-control.test.ts` schreibt das für `native` mit den Fällen „weg“ und „neu“ fest.
- Folge: Lebt der Agentenprozess noch, können zwei Prozesse in denselben Chat schreiben. Ob er einen Absturz des Kerns überlebt, ist nicht belegt.

## Abnahmekriterien

- [ ] Ein nativer Chat mit `unclear` wird nicht frei, nur weil der alte Kern beendet oder seine Prozessnummer neu vergeben ist.
  - Prüfung: critical · Test mit beiden Fällen, der auf `894481b98c` scheitert · manual
- [ ] Nur das Ja im zuständigen Fenster gibt ihn frei. Handy, Workflow, Autopilot, CLI und MCP werden abgewiesen; ein Nein lässt ihn gesperrt.
  - Prüfung: critical · Test je Art von Aufrufer ohne Fenster, dazu Ja und Nein · manual
- [ ] Ein Chat, der beim Absturz nachweislich ruhte (kein Schreiber, kein Lauf), lässt sich ohne zusätzliche Frage fortsetzen.
  - Prüfung: standard · Test · manual
- [ ] Der Commit begründet die geänderte Erwartung in `session-control.test.ts`; kein Test wird abgeschaltet.
  - Prüfung: review · Diff · manual

## Comments

- 2027-01-01: Die Anfrage dazu ging über den Team-Kanal an Codex 1. Er hat den Nutzer um Zusage gebeten.
- 2027-01-01 (Entscheidung des Nutzers, in der Session des Solution Architects): Codex 1 soll dieses Ticket übernehmen, vor dem Merge von Minimap-Fork #30. Den Auftrag gibt der Nutzer ihm in seiner eigenen Session. 139 ist davon nicht erfasst.

- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Gezielter Vitest-Lauf unter Linux mit 305 bestandenen Tests in 20 Dateien. `session-control.test.ts` unterscheidet den beendeten Kern vom beendeten Terminal. Commit `8d5c3098f5` begründet die Änderung. Die Tests `native-restart.test.ts` in App und Fernsteuerung prüfen gesperrte Zugriffe nach dem Neustart. Die manuelle Gegenprobe am zuständigen Fenster mit Ablehnen, Bestätigen und ruhendem Chat sowie der Vergleich mit `894481b98c` stehen aus.
