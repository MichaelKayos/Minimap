# 15: Dialog „Neue Session“

**Früher:** `session-app/26`

**What to build:** Mit Alt+Klick oder Cmd+Shift+N wählt der Nutzer vor dem Start Ordner, Model, Effort, Berechtigungsmodus, Name und erste Nachricht. Die Werte merkt sich die App pro Umgebung für den Schnellstart. [Spezifikation](../specs/session-app.md) Abschnitt 7.2 und 7.3.

**Blocked by:** 14 (Neue Session per Schnellstart)

**Status:** resolved

- [x] Dialog als Fenster über dem Raster; Cmd+Enter startet, Esc bricht ab
- [x] Felder und Schalter wie in Abschnitt 7.3; `bypassPermissions` steht unten und ist rot markiert; kein `--agent`
- [x] Startordner: Suchfeld wie Cmd+P, nur Ordner, nichts außerhalb der Umgebung
- [x] „Standard“: Findet die App einen Wert in den Claude-Einstellungen, steht „Standard (Wert)“, sonst „Standard“; bei „Standard“ wird kein Schalter gesetzt
- [x] Gemerkt pro Umgebung: Model, Effort, Berechtigungsmodus, Startordner; nie `bypassPermissions`; Name und erste Nachricht sind jedes Mal leer
- [x] Abschnitt 11 geklärt und im Ticket notiert: genaue Einstellungs-Schlüssel und Reihenfolge der Quellen

## Comments

### Abschnitt 11: Einstellungs-Schlüssel und Reihenfolge der Quellen (2026-11-29)

Belegt aus der offiziellen Dokumentation unter `https://code.claude.com/docs/en/`, abgerufen am 2026-11-29: [settings](https://code.claude.com/docs/en/settings.md), [settings-reference](https://code.claude.com/docs/en/settings-reference.md), [managed-settings](https://code.claude.com/docs/en/managed-settings.md), [server-managed-settings](https://code.claude.com/docs/en/server-managed-settings.md), [model-config](https://code.claude.com/docs/en/model-config.md), [env-vars](https://code.claude.com/docs/en/env-vars.md), [agent-view](https://code.claude.com/docs/en/agent-view.md). Die Doku beschreibt den aktuellen Stand; an `claude` 2.1.326 sind diese Regeln nicht nachgemessen.

**Dateien, die höchste zuerst**

1. **Firma.** Es zählt nur die höchste Quelle, die etwas liefert: vom Server geholt (Cache `~/.claude/remote-settings.json`), dann ein Profil der Geräteverwaltung (Domain `com.anthropic.claudecode`), dann `/Library/Application Support/ClaudeCode/managed-settings.json` mit `managed-settings.d/*.json` (alphabetisch, spätere ersetzen frühere).
2. **Lokal:** `.claude/settings.local.json`. In einem Unterordner eines Git-Repositorys an dessen Wurzel, im Worktree an der des Haupt-Checkouts. Außerhalb eines Repositorys, oder wenn die Wurzel der Benutzerordner ist, im Startordner. Eine ältere Datei im Startordner wird weiter gelesen; die an der Wurzel geht vor.
3. **Projekt:** `.claude/settings.json` im Startordner. Von Ordnern darüber sagt die Doku nichts.
4. **Benutzer:** `~/.claude/settings.json`; mit `CLAUDE_CONFIG_DIR` in diesem Ordner.

Umgebungsvariablen sind keine eigene Stufe, die Reihenfolge gilt je Schlüssel. Ein Eintrag unter `env` in einer dieser Dateien ersetzt den Wert aus der Shell.

**Model** (die erste vorhandene Angabe gilt)

1. Variable `ANTHROPIC_MODEL`
2. Schlüssel `model`
3. Variable `ANTHROPIC_DEFAULT_MODEL`

**Effort**

1. Variable `CLAUDE_CODE_EFFORT_LEVEL` (`low` bis `max`; sie geht sogar `--effort` vor; `auto` und `unset` heißen: kein Wert)
2. Je Datei, in der Reihenfolge oben: `modelSettings.<Model>.effortLevel`, dann `effortLevel`. Erlaubt sind `low`, `medium`, `high`, `xhigh`, nicht `max`. Die erste Datei mit einem passenden Wert gilt.

Die Namen unter `modelSettings` sind Model-Namen wie `claude-opus-5-5`; Alias, Datum und `[1m]` zählen zum selben Eintrag. `effortLevel` in der Datei des **Benutzers** gilt nur für Opus 5, Fable 5.1 und ältere.

**Berechtigungsmodus:** Schlüssel `permissions.defaultMode`, in der Dateireihenfolge oben. `default` ist ein anderer Name für `manual`. `auto` und `bypassPermissions` wirken nicht aus Projekt- und lokalen Dateien. `permissions.disableAutoMode`, `disableAutoMode` und `permissions.disableBypassPermissionsMode` mit dem Wert `"disable"` sperren den jeweiligen Modus. Eine Umgebungsvariable dafür nennt die Doku nicht.

**Wie die App das umsetzt** (`src/main/claude-settings.ts`; nur lesend, nur diese Schlüssel, keine Ausgabe ins Protokoll)

- **Nicht gelesen:** das Profil der Geräteverwaltung (die Doku nennt keinen Dateipfad), `managedSourcesBehavior: "merge"` und `--settings`. Ob die lokale Datei wegen fremder Besitzrechte im Startordner bleibt, prüft die App nicht.
- **Aliase:** Für `modelSettings` übersetzt die App `fable`, `opus`, `sonnet`, `haiku` fest in `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, außer `ANTHROPIC_DEFAULT_<ALIAS>_MODEL` ist gesetzt. Mit neuen Modellen veraltet die Liste.
- **Lieber „Standard“ als raten:** Der Effort hängt vom Model ab, darum zählt die Model-Wahl im Dialog. Lässt sich kein Model feststellen, zeigen Einträge je Model und `effortLevel` des Benutzers nur „Standard“. Die Vorgabe eines Models selbst (etwa `medium`) zeigt die App nicht, sie steht in keiner Einstellung.
- **Variablen** kommen aus der Login-Shell (`printenv`, nur die genannten und `CLAUDE_CONFIG_DIR`). **Offen:** Laut [agent-view](https://code.claude.com/docs/en/agent-view.md) übernimmt eine `--bg`-Session aus der startenden Shell unter anderem `PATH` und `ANTHROPIC_DEFAULT_*_MODEL`. Ob `ANTHROPIC_MODEL` und `CLAUDE_CODE_EFFORT_LEVEL` aus der Shell ankommen, sagt die Doku nicht, und ausprobiert ist es nicht. Ein Fehler hier verfälscht nur die Anzeige.
- Auf dem Mac, auf dem gebaut wurde, war nichts davon gesetzt. Alle Fälle sind mit eigenen Wegwerf-Dateien geprüft.

### Beim Bauen festgelegt (2026-11-29, Claude Code 2.1.326, macOS arm64)

- **Befehl:** `claude --bg --model='…' --effort='…' --permission-mode='…' --name='…' '--' '<erste Nachricht>'`. `--name=` ist die Langform von `-n`; so gilt auch ein Name mit führendem `-`. Jeden Wert quotet der Baustein „Plattform“ für zsh, auch passend zur Option `RC_QUOTES`. Ein leerer Name oder eine leere Nachricht fällt weg.
- **Quoting geprüft** mit echter `zsh -l -i`, eigenem `ZDOTDIR` und nachgebautem `claude`: 922 Läufe (feste Fälle und Zufallstexte mit Anführungszeichen, `$`, Backticks, mehreren Zeilen, führendem `-`), auch mit störenden zsh-Optionen und Aliasen. Jedes Argument kam unverändert an, nichts wurde ausgeführt.
- **Erste Nachricht aus einem Wort:** `claude -- mcp` ruft trotz `--` den Unterbefehl auf. Darum bekommt eine Nachricht ohne Leerraum ein Leerzeichen angehängt.
- **Echtes `claude --bg`:** geprüft nur bis zur Meldung „Workspace not trusted“ im eigenen Testordner; bis dahin nahm es Schalter und Nachrichten mit führendem `-` an. **Offen:** ob eine gestartete Session Name und erste Nachricht genau so erhält. Dafür müsste der Testordner von Hand als vertraut bestätigt werden.
- **`bypassPermissions`:** wird nie gemerkt. Nach so einem Start bleibt der Modus gemerkt, der vorher galt. Echt gestartet wurde keine solche Session.
- **Wann gemerkt wird:** beim Starten aus dem Dialog, auch wenn der Start dann scheitert. Abbrechen merkt nichts. Gespeichert in `new-session.json` im Datenordner der App.
- **Fehlt der gemerkte Startordner** inzwischen, beginnen Schnellstart und Dialog mit der Umgebung selbst.
- **Startordner:** Die Suche listet alle Ordner, auch `.git` und `node_modules`, höchstens 100 000 (die tiefsten fehlen dann, mit Hinweis), und zeigt bis zu 50 Treffer. Verweisen auf Ordner folgt sie nicht. Vor dem Start prüft die App, dass der Ordner wirklich in der Umgebung liegt. Beim Verlassen des Suchfelds gilt der markierte Treffer; findet die Suche nichts, startet der Dialog nicht.
- **Berechtigungsmodus** ist keine Auswahlliste, sondern eine Reihe von Optionsfeldern: Eine macOS-Liste ließe sich nicht rot markieren.
- **Dialog:** Er liegt über dem Raster, auch wenn er aus dem Vollbild oder dem Archiv geöffnet wird. Ein Klick daneben schließt ihn nicht. Solange er offen ist, wirkt Cmd+N nicht. Während ein Start läuft, öffnet er sich nicht; die App zeigt dann diesen Start.
- **„Erneut versuchen“** startet mit derselben Eingabe, samt Name und erster Nachricht. Wer mit ◀ zurückgeht, verwirft sie.
- **Menü:** „Neue Session mit Optionen …“ (Cmd+Shift+N) im Menü „File“.
