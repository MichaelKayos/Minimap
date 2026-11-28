# 32: Subagents anzeigen

**What to build:** Kachel und Vollbild zeigen die **Subagents** einer Session mit Name und Subagent-Status *läuft*, *fertig* oder *unbekannt*. [Spezifikation](../spec.md) Abschnitt 3.2, 5.3 und 5.4.

**Blocked by:** 22 (Status und Ort live)

**Status:** ready-for-agent

- [ ] Subagents kommen aus `agent-*.meta.json`, beobachtet mit chokidar; das Lesen gehört zum JSONL-Leser, mit Vitest-Tests
- [ ] Status: `"finished": true` → *fertig* (grau); fehlt das Feld → *läuft* (blau); Eltern-Session weg und Feld fehlt → *unbekannt* (kursiv, ohne Farbe)
- [ ] Gegenprobe per `<task-notification>` mit `<status>` im Eltern-Transkript
- [ ] Name: `name`, wenn vergeben, sonst `agentType` · `description`
- [ ] Kachel: eingerückte Liste, sonst „keine Subagents“; Vollbild: eine Zeile unter der Kopfzeile; Zahl in der Kopfzeile stimmt
- [ ] Abschnitt 11 ausprobiert und im Ticket notiert: Feld `finished` bei Vordergrund-, fehlgeschlagenen, gestoppten und fortgesetzten Subagents
