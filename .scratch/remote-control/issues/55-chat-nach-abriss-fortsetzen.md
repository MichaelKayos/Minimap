---
stage: verify
---

# 55: Ein Chat geht nach einem Abriss weiter

**What to build:** Der Hauptchat stand mit „Ausgang unbekannt“ fest, und jede weitere Nachricht wurde als besetzt abgewiesen. Ein langer Shell-Befehl des Agenten beendet den Lauf nicht mehr, und nach einem echten Abriss setzt die nächste Nachricht den Chat fort.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidung 57

**Anforderungen:** A1

## Abnahmekriterien

- [x] Ein Shell-Befehl bis 65536 Zeichen steht ganz in der Freigabe und im Verlauf; ein längerer wird abgelehnt, und der Lauf geht weiter.
  - Prüfung: critical · Unit-Test · `output.test.ts`, `decisions.platform.test.ts`
- [x] Nach einem Abriss endet die Reservierung, sobald der alte Prozess nachweislich weg ist, und nicht früher.
  - Prüfung: critical · Unit-Test · `provider.test.ts`
- [x] Die nächste Nachricht setzt den Chat mit seinem Verlauf fort, auch nach einem Neustart der App; ohne den Nutzer geht nichts weiter.
  - Prüfung: critical · Unit-Test · `provider.test.ts`, `main-chat.test.ts`
- [x] Auch ein gewöhnlicher Chat, dessen Lauf abriss, bleibt auf dem Handy und lässt sich fortsetzen.
  - Prüfung: standard · Unit-Test · `main-chat.test.ts`

## Comments

- Befund vom 25.12.2026: Beide Abrisse (20:03 und 22:19 Uhr) kamen 24 bis 28 Sekunden nach der letzten Anfrage an das Modell. Vermutlich schrieb der Agent da einen Befehl über 4096 Zeichen; das Transkript bricht vorher ab. Belegt ist im Code: Einen solchen Befehl las `activities.ts` nicht, und der Leser beendete darauf den Prozess.
- Danach vergaß der Claude-Adapter die Session, bevor die Reservierung sein Ende abfragte. Die Antwort „kenne ich nicht“ ließ sie bis zum Ende der App stehen: „besetzt“. Nach einem Neustart lehnte er das Fortsetzen wegen des unbekannten Ausgangs ab.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)).
