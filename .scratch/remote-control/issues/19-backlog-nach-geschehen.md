---
stage: verify
---

# 19: Backlog nach Geschehen, mit Fortschritt und Abgleich

**What to build:** Die Liste der Pull Requests auf dem Handy heißt Backlog, ist nach Geschehen gruppiert, zeigt gebaute von allen Tickets und gleicht sich mit GitHub ab, solange sie offen ist.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 7, 8

**Anforderungen:** A4

## Abnahmekriterien

- [x] Die Gruppen Braucht dich, Autopilot arbeitet, Wartet auf Autopilot, Zur Prüfung und In Arbeit stehen in dieser Reihenfolge; leere fehlen, die alten Filter entfallen.
  - Prüfung: standard · Unit-Test der Zuordnung · studio
  - Beleg: test · tests/unit/renderer/src/phone/pull-list.node.test.ts („nennt die Gruppen in fester Folge, darin die jüngste Änderung zuerst und unbekannte am Ende“, „lässt leere Gruppen weg und zeigt auf Wunsch nur ein Projekt“) · c932bac28
- [x] Je Pull Request stehen „n von m Tickets gebaut“, Stufe und CI da; der Balken trägt den Text als Namen.
  - Prüfung: standard · Komponententest · studio
  - Beleg: test · tests/unit/renderer/src/phone/Pulls.test.ts („ordnet nach Geschehen, mit gebauten Tickets, und behält das Projekt auf dem Weg in einen und zurück“) · c932bac28
- [x] Eine Änderung auf GitHub erscheint bei offener Liste ohne Zutun innerhalb einer Minute; bei geschlossener Liste fragt der Rechner nicht ab.
  - Prüfung: standard · Unit-Test mit falscher Uhr · manual
  - Beleg: test · tests/unit/renderer/src/phone/Pulls.test.ts („sieht mehrmals je Minute selbst nach, aber nur solange der Reiter offen ist“) · c932bac28
  - Beleg: test · tests/unit/main/ipc/plugins/pull-request-view.test.ts („gleicht im Hintergrund ab, zählt die Tickets am Commit und lässt den Stand am Rechner gültig“) · c932bac28
- [x] Ist GitHub nicht erreichbar oder das Limit erreicht, steht der Grund mit dem Alter des letzten Stands da.
  - Prüfung: standard · Unit-Test je Grund · studio
  - Beleg: test · tests/unit/main/remote-control/pulls.test.ts („gleicht nur ab, wenn jemand die Liste ansieht, und nennt Grund und Alter des letzten Stands“) · c932bac28

## Comments

- Entwurf: [Clickdummy](../prototype/ausbau/README.md)
- Gebaut am 24.12.2026 in PR #372; Kriterien werden nach dem CI-Lauf abgehakt. Der Rechner holt nur offene Pull Requests, höchstens alle 25 Sekunden und nur, solange ein Handy die Liste zeigt; das Ergebnis bleibt im Speicher (`live.ts`), damit offene Ansichten am Rechner gültig bleiben. Fortschritt: Tickets am Kopf-Commit auf GitHub, sonst aus der Arbeitskopie. Die Gruppen „Autopilot arbeitet“ und „Braucht dich“ liest er aus `autopilot:running` und `autopilot:question`; gesetzt werden sie erst mit Ticket 24 und 25. Der Pull Request braucht dafür die Marke `minimap-pr` in seiner Beschreibung oder den Abschnitt „Tickets“.
- 25.12.2026, nach Prüfung des ganzen Vorhabens und Behebung der Befunde: `Entwurf grün` für `c932bac28` ([CI-Lauf 51699601835](https://github.com/MichaelKayos/Minimap/actions/runs/51699601835)). `quality:change` lief wegen des knappen Speichers nicht; Komplexität und CRAP misst der volle Lauf auf dem fertigen Pull Request.
- Nichts davon lief gegen echtes GitHub; die Tests stellen es nach.
- Der Fortschritt braucht die Marke der App oder einen Abschnitt „Tickets“ in der Beschreibung.
