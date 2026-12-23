# 92: Unteraufträge in der Aktivität gruppieren

**What to build:** Erkenne Subagent-Aufrufe von Claude und Codex und zeige sie in der Aktivität als Unterauftrag.

**Type:** task

**Blocked by:** 48

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Kriterium 1 von Ticket 48 bleibt offen. `src/shared/sessions/native-values.ts` (Zeile 43) kennt nur `command`, `file`, `read` und `other`.

## Was zu bauen ist

Eine neue Art `subagent` in den Aktivitätswerten. Claude (Werkzeug `Task` bzw. Agent) und Codex (entsprechender Aufruf) werden darauf abgebildet. Die Aktivität zeigt den Unterauftrag mit Statuswort und fasst dessen Schritte darunter zusammen.

## Abnahmekriterien

- [ ] `native-values.ts` kennt die Art `subagent` mit Valibot-Schema; alte Journale ohne sie werden weiter gelesen.
- [ ] Claude- und Codex-Adapter bilden Subagent-Aufrufe darauf ab; Test je Anbieter mit aufgezeichneter Ausgabe.
- [ ] Die Aktivität zeigt den Unterauftrag als Gruppe mit Statuswort (läuft, fertig, fehlgeschlagen) und Titel; Texte nur aus den Katalogen de/en.
- [ ] Verschachtelte und parallele Unteraufträge bleiben getrennt; ein abgebrochener Lauf schließt offene Gruppen als abgebrochen.
- [ ] Aufklappen ist mit Tastatur erreichbar und wird angesagt.

## Comments
