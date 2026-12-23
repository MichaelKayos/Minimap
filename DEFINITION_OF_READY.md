---
kind: definition-of-ready
schema_version: 1
applies_to:
  - ready-for-dev-pr
updated: 2026-12-20
---

# Definition of Ready

Ein Pull Request bekommt `ready-for-dev` erst, wenn jede Regel unten erfüllt ist. Der Skill `ready-for-dev-pr` prüft jede Regel einzeln und nennt die nicht erfüllten; der Nutzer entscheidet, ob das Label trotzdem gesetzt wird. Regeln sind die Punkte unter `## Regeln`, je eine Zeile, prüfbar ohne Rückfrage. Pflegen: Punkte ergänzen, ändern oder streichen und `updated` setzen.

## Regeln

- Jedes Ticket, das der PR nennt, hat den Status `ready-for-agent` oder `ready-for-human`.
- Jedes Ticket hat Abnahmekriterien, und jedes Kriterium hat eine Zeile `Prüfung:`.
- Die Entscheidungen, auf die sich ein Ticket stützt, sind im Plan des Bereichs nummeriert (`.scratch/<area>/spec.md` oder `specs/<topic>.md`).
- Ein Blocker außerhalb des PRs ist `resolved`, oder das Ticket ist ausdrücklich zurückgestellt.
- Ein Ticket mit eigener Oberfläche hat einen abgenommenen Clickdummy oder die Entscheidung „kein Clickdummy“ im Plan.
- Die Beschreibung des PRs nennt die Tickets und den ersten Schritt.
