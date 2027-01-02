# 109: Autopilot, Workflows und Inbox starten durch das Tor

**What to build:** Autopilot, Workflow, Automation und Inbox rufen das Tor mit eigener Kennung und einem festen Recht: Sie starten Sessions setzen fort, was ein Starter begonnen hat, und halten nur an, was sie selbst gestartet haben. Der Chat zeigt, wer ihn gestartet hat.

**Type:** task

**Blocked by:** 108

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2 · Entscheidungen 72, 105, 381, 387, 396, 397, 398

**Anforderungen:** A3, A9, A11, A24

Diese Starts entstehen im Kern ohne Aufrufer (Liste in 103). Das Tor kennt `owner`, `device`, `minimap-agent`, `external` und `plugin` (`src/shared/agent-api/caller.ts`), aber keine Art für Minimaps eigene Automaten. Das Handy geht schon als `device` durch das Tor.

Der Starter ist nicht der Agent (E387): Er steht als Herkunft am Chat; gearbeitet wird mit den Rechten des Agenten. Antwortet der Nutzer auf eine Rückfrage eines Autopilot-Laufs, setzt die Inbox dessen Session unter der Kennung `autopilot` fort. Zustellungen in einem Faden bleiben Läufe, bis agent-inbox/72 sie umstellt.

## Abnahmekriterien

- [ ] Der Aufrufer hat eine neue Art für Minimaps eigene Starter, mit einer Kennung je Starter (`autopilot`, `workflow`, `automation`, `inbox`). Nur der Zusammenbau erzeugt sie; kein Token, kein MCP-Client und keine Erweiterung kann sie annehmen.
  - Prüfung: critical · Test: Aufrufe mit gefälschter Art über CLI, MCP und HTTP werden abgewiesen · manual
- [ ] Die feste Liste erlaubt `sessions.start`, auch zum Fortsetzen einer Session mit derselben Herkunft, und `sessions.end` für eine selbst gestartete. Dazu kommt für Workflows der Auftrag in einen Chat, den der Nutzer ausgewählt und bestätigt hat. Jede andere Operation antwortet mit einem geschlossenen Grund, und niemand kann die Liste über eine Erteilung erweitern.
  - Prüfung: critical · Test über alle Operationen des Katalogs je Starter · manual
- [ ] Ein Starter hält nur an, was er selbst gestartet hat (Zeitgrenze des Autopiloten, Halt eines Workflows, Rückfrage der Inbox zu einem Autopilot-Lauf). Hat der Nutzer in diesem Chat inzwischen geschrieben, lässt der Starter ihn in Ruhe, auch wenn die Zeitgrenze erreicht ist (E397).
  - Prüfung: critical · Test je Starter: eigener Chat, fremder Chat, eigener Chat mit Nachricht des Nutzers aus Fenster, Terminal und Handy · manual
- [ ] Der Eintrag sagt, ob der Nutzer in den Chat geschrieben hat, seit ein Starter ihn begonnen hat. Das übersteht einen Neustart. Gezählt wird, was durch Minimap geht: Fenster, Terminal der App und Handy. Wer von außen mit `claude attach` schreibt, wird nicht erkannt, wie heute an der Zeitgrenze.
  - Prüfung: critical · Test je Weg einer Eingabe; Test nach Neustart · manual
- [ ] Ein Workflow schreibt in einen ausgewählten Chat nur nach der Bestätigung des Nutzers und mit den Rechten des Agenten dieses Chats, nie mit eigenen (E398).
  - Prüfung: critical · Test mit und ohne Bestätigung; Test: Token des Laufs nennt den Agenten des Chats · manual
- [ ] Der Lauf bekommt das Token des Agenten, nie die Rechte des Starters. Bis 120 ist das `minimap`.
  - Prüfung: critical · Test: Token eines Autopilot-Laufs nennt `minimap` · manual
- [ ] Der Eintrag nennt den Starter als Herkunft, dazu Ticket oder Workflow-Lauf als Kennung. Die Liste im Fenster zeigt ihn als Wort (de/en) an der Stelle, an der heute „automatisch“ steht.
  - Prüfung: standard · Test je Starter; Komponententest · manual
- [ ] Nach einem Neustart beginnt kein Starter, bevor sein Projekt abgeglichen ist. Danach wartet beim Autopiloten nur das Ticket mit der unklaren Session, samt seinem Worktree; es zählt weiter als belegter Platz, die übrigen Tickets laufen (E396). Ein Start, den der Absturz traf, wird nicht wiederholt.
  - Prüfung: critical · Test mit einem unklaren und zwei freien Tickets, auch bei erreichter Zahl der Plätze; Test mit Absturz nach der Übergabe · manual
- [ ] Limits, Konto, belegter Ordner und Zeitplan wirken wie vorher. In der Liste der Starts am Tor vorbei (103) bleibt keiner von ihnen.
  - Prüfung: standard · Bestehende Tests der Starter; Regeltest aus 103 · manual

## Comments

- 2026-12-28 (Entwurf des Session-Dienstes): Die zwei offenen Fragen sind beantwortet (E397, E398), dazu E396 zum Autopiloten.
- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Über #40 in #30. `starter-commands.ts` prüft Herkunft und Nutzereingaben. Alle 15 Tests in `starter-access.test.ts` bestanden, darunter der Neustart nach unklarem Auftrag, parallele Reservierungen und der Schutz nach Eingabe aus einem zweiten Kern. Offen bleiben die durchgängige Prüfung der Bestätigung beim Workflow und die Anzeige der Herkunft auf Deutsch und Englisch. Der Nachweis der grünen PR-CI für diesen Stand steht aus.
