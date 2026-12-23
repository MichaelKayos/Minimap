# 68: Codex mit echtem Konto freischalten

**What to build:** Prüfe Codex mit einem autorisierten OpenAI-Testkonto in einem Testprofil und kläre das Laden von `~/.agents/skills` bei isoliertem `CODEX_HOME`.

**Type:** task

**Blocked by:** 25

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Kriterium 1 von Ticket 25 bleibt offen. Codex ist ohne echtes Konto nicht freigeschaltet. Der Spike hat außerdem gezeigt: Codex lädt `~/.agents/skills` auch mit isoliertem `CODEX_HOME` (Belege unter `research/spikes/25-codex/`).

## Was zu bauen ist

Der Nutzer führt den Lauf mit einem autorisierten OpenAI-Testkonto in einem Testprofil selbst aus; Zugangsdaten gibt er nie in den Chat. Das Ergebnis wird als Beleg festgehalten. Für den Befund zu `~/.agents/skills` wird eine Gegenmaßnahme oder eine dokumentierte Grenze gewählt.

## Abnahmekriterien

- [ ] Der Nutzer hat in einem Testprofil mit eigenem Testkonto einen Lauf ausgeführt; Ablauf und Ergebnis stehen mit Datum unter `research/spikes/25-codex/`, ohne Zugangsdaten.
- [ ] Die Interaktionen laufen mit Codex im echten Lauf: Frage, Antwort, Abbruch; Abweichungen stehen als Befund im Ticket.
- [ ] Zum Befund `~/.agents/skills` ist entschieden und umgesetzt: Gegenmaßnahme (z. B. Start mit leerem Home) oder dokumentierte Grenze im Handbuch und in der Anzeige; Test oder Beleg dafür.
- [ ] Erst danach wird Codex für Interaktionen freigeschaltet; vorher bleibt die Anzeige „nicht verfügbar“.

## Comments
