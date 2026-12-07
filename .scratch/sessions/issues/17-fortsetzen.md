# 17: Fortsetzen

**Früher:** `session-app/28`

**What to build:** Eine beendete Session (Ort *nirgends*) lässt sich mit einem Knopf weiterführen und läuft dann in der App. [Spezifikation](../specs/session-app.md) Abschnitt 9.3 und 9.6.

**Blocked by:** 12 (Session im Vollbild bedienen), 16 (Leseansicht)

**Status:** resolved

- [x] Knopf „Fortsetzen“ in der Leseansicht und in der Kopfzeile bei beendeten Sessions
- [x] Die App wählt den Befehl selbst: `claude attach <id>` für eine im Hintergrund gestoppte Session, sonst `claude --resume <id>`
  > **Geändert am 2026-11-29 auf Entscheidung des Nutzers:** sonst `claude --bg --resume <id>`, danach `claude attach <id>`. Siehe Kommentare.
- [x] Direkt vor dem Start prüft die App den Ort noch einmal; `--resume` nur, wenn die Session *nirgends* läuft
- [x] Danach erscheint die Session im Vollbild, Ort *App*; die Kachel steht im Raster an der Stelle, die ihr Status vorgibt ([Spezifikation](../specs/session-app.md) Abschnitt 5.2)
- [x] Keine Kopie mit `--fork-session`

## Comments

### Beim Bauen festgelegt (2026-11-29, Claude Code 2.1.326, macOS arm64)

Nur mit eigenen Wegwerf-Sessions ausprobiert.

- **Gestoppt im Hintergrund erkennen:** Die Session fehlt in `claude agents --json` und steht in `--json --all` als `kind: background` mit kurzer `id`, ohne `pid` und `status`. `state` allein taugt nicht: Auch `done` kommt vor, neben `stopped` und `failed`. Der Eintrag bleibt in `--all`, während dieselbe Session interaktiv läuft. Darum fragt die App zuerst `--all` ab und direkt vor dem Start die Liste ohne `--all`.
- **`claude attach` auf eine gestoppte Session** weckt sie im Hintergrund mit derselben ID. Läuft sie in einem Terminal, endet es mit Code 1 („running in another terminal“).
- **`claude --resume <id>` in der PTY** behält die ID, die Session läuft dann aber als `interactive` ohne kurze ID. **Schließt die PTY, endet sie.** Läuft sie schon in einem Terminal, wird ein zweiter Start nicht abgelehnt: Es entstünde ein zweiter Schreiber. Beides sprach gegen diesen Weg; der Nutzer hat sich für `--bg --resume` entschieden.
- **`claude --bg --resume <id>`** behält die ID, wenn die Session nirgends läuft. Läuft sie schon, startet es eine Kopie mit neuer ID. Die App erkennt das an der Meldung „started a copy as …“ oder an der ID danach und entfernt die Kopie mit `claude stop` und `claude rm`. Solange ein Fortsetzen läuft, wartet jedes Anhängen, damit die Kopie nicht vorher eine Kachel bekommt.
- **Nicht abgedeckt:** Überschreitet `claude --bg --resume` das Zeitlimit der Login-Shell oder wird die App währenddessen beendet, räumt sie nichts weg. Scheitert nur die Abfrage danach, nennt die Meldung die gestartete Session; die App entfernt sie nicht, weil es das Original sein kann.
- **Arbeitsordner:** Die fortgesetzte Session übernimmt den Ordner, in dem `--bg --resume` läuft. Darum startet die App es im Arbeitsordner der Session. Fehlt der Ordner, gibt es eine Meldung.
- **Unbekannte ID:** `--bg --resume` meldet trotzdem Erfolg und legt eine leere Session an. Die App setzt darum nur Sessions fort, die ein Transkript haben und zur Umgebung gehören.
- **Doppelklick und zwei Fenster:** Je Session läuft höchstens ein Fortsetzen. Ein zweites Fenster bekommt keines, solange das erste noch nicht angehängt hat.
- **Anzeige:** Während des Fortsetzens steht „Wird fortgesetzt …“ auf dem gesperrten Knopf. Wer inzwischen ins Raster oder zu einer anderen Session geht, bleibt dort; die Kachel wird trotzdem live. Scheitert der Start, zeigt die Leseansicht die Meldung, auch wenn der Knopf in der Kopfzeile gedrückt wurde. Wer die Leseansicht verlässt, verwirft sie. Kommt sie, während man woanders ist, steht sie beim nächsten Öffnen da.
- **Nicht vertrauter Ordner:** `claude --bg` bricht ab; die Leseansicht zeigt die Meldung. Nur mit einem nachgebauten `claude` geprüft, ebenso die entfernte Kopie und ein gescheitertes `attach`.
- **Offen:** Welche Sessions aus der Claude-Desktop-App oder VS Code `claude agents --json` nennt, klärt Ticket 29. Eine dort laufende, nicht gelistete Session hielte die App für beendet.

