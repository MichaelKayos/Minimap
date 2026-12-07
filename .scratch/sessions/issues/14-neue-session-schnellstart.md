# 14: Neue Session per Schnellstart

**Früher:** `session-app/25`

**What to build:** Ein Klick auf „＋ Neue Session“ oder Cmd+N startet sofort eine neue Session und zeigt sie im Vollbild. [Spezifikation](../specs/session-app.md) Abschnitt 7.1, 7.2 und 7.4.

**Blocked by:** 12 (Session im Vollbild bedienen)

**Status:** resolved

- [x] Die App startet `claude --bg` in der Login-Shell im Ordner der Umgebung, liest die ausgegebene Session-ID und hängt sich mit `claude attach <id>` an
- [x] Die neue Session öffnet sich sofort im Vollbild; ihre Kachel steht hinten im Raster („＋ Neue Session“ ist die erste Kachel)
  > **Überholt durch [Raster nach Status sortieren](23-raster-nach-status-sortieren.md):** Die neue Kachel steht nicht mehr fest hinten, sondern dort, wo ihr Status sie einordnet.
- [x] Gemerkte Werte werden genutzt, sobald es sie gibt (Ticket 26); bis dahin ohne Schalter
- [x] Läuft der Hintergrund-Dienst nicht oder fehlt `claude`: Vollbild mit Fehlermeldung im Terminal und Knopf „Erneut versuchen“, keine Kachel

## Comments

### Beim Bauen festgelegt (2026-11-29, Claude Code 2.1.326, macOS arm64)

- **Ausgabe von `claude --bg`** ohne Nachricht und ohne Terminal: auf stdout `backgrounded · <kurze ID> (idle — send a prompt to start)` und Hilfezeilen, Exit-Code 0. `Starting background service…` geht auf stderr. Die volle Session-ID holt die App mit der kurzen aus `claude agents --json`.
- **Nicht vertrauter Ordner:** `claude --bg` endet mit Exit-Code 1 und „Workspace not trusted. Run `claude` in <Ordner> once and accept the trust prompt, then retry.“ Die App zeigt das wie jeden Startfehler.
- **Ohne Nachricht gibt es kein Transkript,** und `listSessions` kennt die Session nicht. Darum bekommt jede Session eine Kachel, die `claude agents --json` im Hintergrund meldet und deren Ordner in der Umgebung liegt. Titel, Model, letzte Nachricht und Zahl der Subagents zeigen bis dahin „–“. Wird eine solche leere Session beendet, verschwindet ihre Kachel. Das gilt auch, solange die Abfrage 5-mal in Folge scheitert; gelingt sie wieder, ist die Kachel zurück.
- **Reihenfolge:** Als Startzeit zählt der frühere Wert aus dem Transkript und dem ersten Start, den `claude agents --json` seit dem Start der App genannt hat. Sonst rutschte eine Session nach hinten, wenn ihre erste Nachricht lange nach dem Start kommt. Nach einem Neustart der App zählt für beendete Sessions nur das Transkript.
- **`--bg` gelingt, die Abfrage danach nicht:** Die Meldung nennt die gestartete Session. Sie bekommt dann doch eine Kachel, weil es sie gibt; „Erneut versuchen“ startet eine weitere.
- **Während des Starts** zeigt das Vollbild „Neue Session wird gestartet …“. Ein weiteres „＋ Neue Session“ oder Cmd+N startet in dieser Zeit keine zweite. Wer mit ◀ ins Raster geht, bleibt dort; die Kachel kommt dazu. Scheitert der Start, öffnet sich das Vollbild mit der Meldung auch dann. ◀ verwirft die Meldung.
- **Zwei Fenster:** Während eines Starts wartet das Anhängen aus anderen Fenstern. Die neue Session hängt nur das startende Fenster an.
- **Cmd+N** steht als „Neue Session“ im Menü „File“ und wirkt nur in einem Umgebungs-Fenster.
- **Alt+Klick** startet vorerst wie ein Klick; den Dialog bringt Ticket 26.
- **Fehlerfälle** nachgestellt mit eigenem `ZDOTDIR`: `claude` fehlt, und `claude --bg` scheitert mit einer erfundenen Dienst-Meldung. Den echten Hintergrund-Dienst nicht zu erreichen, wurde nicht ausprobiert. Der Start bei ruhendem Dienst klappt aus der App.
