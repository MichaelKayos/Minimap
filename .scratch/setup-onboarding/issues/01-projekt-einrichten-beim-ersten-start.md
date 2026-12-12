---
stage: verify
---

# 01: Projekt einrichten beim ersten Start in einem Ordner

**Früher:** `app-rahmen/22`

**What to build:** Minimap richtet einen Ordner auf Wunsch für die Arbeit mit Agenten ein. Ist der geöffnete Ordner nicht eingerichtet (kein `.minimap/setup.json`), zeigt die App einen unaufdringlichen Hinweis; dazu gibt es jederzeit die Aktion „Projekt einrichten…“. Ein Dialog zeigt, welche Dateien angelegt und welche übersprungen werden, und fragt nach dem Ticket-Ordner. Nach der Bestätigung legt Minimap die Agenten-Datei, `GLOSSARY.md`, die Anleitungen unter `docs/agents/`, den Ticket-Ordner, `.minimap/workflow.json`, die Startvorlagen für Sessions und `.minimap/setup.json` an, ohne Vorhandenes zu überschreiben.

**Type:** task

**Status:** claimed

**Blocked by:** session-templates/02, session-templates/04

## Abnahmekriterien

- [x] Ohne `.minimap/setup.json` im geöffneten Ordner zeigt Minimap einen unaufdringlichen Hinweis mit „Projekt einrichten…“, der sich für diesen Ordner ausblenden lässt; mit `setup.json` erscheint er nicht.
- [x] „Projekt einrichten…“ ist auch ohne Hinweis erreichbar und öffnet den Dialog; ist der Ordner schon eingerichtet, zeigt der Dialog das an.
- [x] Der Dialog fragt nach dem Ticket-Ordner (vorbelegt `.scratch`, relativer Pfad im Ordner, gleiche Prüfung wie `root` im Board) und listet je Datei, ob sie angelegt, um den Minimap-Abschnitt ergänzt oder übersprungen wird. Ohne Bestätigung wird nichts geschrieben.
- [x] Fehlen `AGENTS.md` und `CLAUDE.md`, entstehen `AGENTS.md` mit dem Inhalt und `CLAUDE.md` mit nur `@AGENTS.md`. Gibt es eine oder beide, bekommt die vorhandene Datei (bei beiden: `AGENTS.md`) einen gekennzeichneten Minimap-Abschnitt mit Verweis auf `docs/agents/`, falls er fehlt; sonst bleibt sie unverändert.
- [x] `GLOSSARY.md` und `docs/agents/issue-tracker.md`, `triage-labels.md`, `domain.md` entstehen nur, wenn sie fehlen; der gewählte Ticket-Ordner und der Projektname sind eingesetzt. Vorhandene Dateien bleiben byte-gleich.
- [x] Der Ticket-Ordner wird angelegt, falls er fehlt. `.minimap/workflow.json` entsteht mit Standard-Spalten und dem gewählten `root` über `writeRepoConfig(…, null)`; eine vorhandene Datei bleibt unverändert.
- [x] Die Startvorlagen für Sessions werden über die Funktion aus session-templates/04 in `.minimap/templates/` angelegt; vorhandene Vorlagen bleiben unverändert.
- [x] Die Inhalte kommen aus eingebauten, allgemeinen Vorlagen in der Sprache der App (de/en), ohne Minimap-eigene Bereiche oder Regeln. Eine gleichnamige Vorlage im Benutzerdatenordner von Minimap ersetzt die eingebaute.
- [x] Zuletzt entsteht `.minimap/setup.json` im Format unten, mit einem Eintrag je betrachteter Datei. Schlägt ein Schritt fehl, entsteht keine `setup.json`; der Dialog nennt, was schon angelegt wurde, und ein erneuter Lauf setzt fort, ohne etwas zu überschreiben.
- [x] Eine `setup.json` mit neuerer `version` wird nicht verändert; der Ordner gilt als eingerichtet.
- [x] Nichts wird über einen Verweis (Symlink/Junction) aus dem Ordner hinaus geschrieben.
- [x] Unit-Tests für Planen (anlegen/ergänzen/überspringen), Platzhalter, Überschreiben durch Benutzervorlagen und `setup.json`; ein E2E-Fall richtet einen leeren Ordner ein und einen mit vorhandener `CLAUDE.md`.
- [x] `GLOSSARY.md` (Begriffe „Einrichtung“, „setup.json“) und `docs/agents/issue-tracker.md` beschreiben `.minimap/setup.json`.

## Entscheidungen

- **Auslöser (Frage 1):** Beides: ein unaufdringlicher Hinweis, wenn der Ordner nicht eingerichtet ist, und eine Aktion „Projekt einrichten…“ auf Abruf. Minimap schreibt nie ohne Bestätigung.
- **Kennzeichen:** Die Einrichtung legt `.minimap/setup.json` an. Die Datei hält die Konfiguration des Projekts; ist sie da, gilt das Projekt als eingerichtet.
- **Abstimmung mit `session-templates`:** Dort gehören `.minimap/workflow.json` (session-templates/02) und `.minimap/templates/` (03) hin; 04 bringt eine Funktion, die die Startvorlagen anlegt, ohne vorhandene Dateien anzufassen. Die Einrichtung nutzt diese Bausteine, statt eigene zu schreiben. Bestätigt von der Session-Templates-Session: `setup.json` bleibt frei, `workflow.json` bleibt eine eigene Datei (`REPO_CONFIG_PATH` in `src/shared/workflow/model.ts`, Schreiben mit `writeRepoConfig(environmentPath, config, null)` aus `src/main/workflow/repo-config.ts`, legt `.minimap/` selbst an und überschreibt nicht). Den Namen der Anlege-Funktion aus 04 trägt sie nach, sobald 04 fertig ist.
- **Vorhandene Dateien (Frage 2):** Die Einrichtung legt nur fehlende Dateien an; was da ist, bleibt unverändert. Der Bestätigungsdialog zeigt, was angelegt und was übersprungen wird. Ausnahme: In eine vorhandene `CLAUDE.md`/`AGENTS.md` fügt sie einen kurzen, gekennzeichneten Minimap-Abschnitt mit Verweis auf `docs/agents/` ein, wenn er noch fehlt. Überschrieben wird nichts.
- **Agenten-Datei (Frage 3):** Fehlen beide, legt die Einrichtung `AGENTS.md` mit dem Inhalt an und eine `CLAUDE.md`, die nur `@AGENTS.md` enthält (Claude Code liest `CLAUDE.md`, andere Agenten `AGENTS.md`). Gibt es nur eine der beiden, bekommt diese den Minimap-Abschnitt; die andere wird nicht angelegt.
- **Ticket-Ordner (Frage 4):** Der Dialog fragt nach dem Basisordner, vorbelegt mit `.scratch`. Die Wahl landet als `root` in `.minimap/workflow.json` (Standard-Spalten) und wird in die erzeugte `docs/agents/issue-tracker.md` eingesetzt. Tickets gehören nicht nach `.minimap/`: dort liegt nur Konfiguration.
- **Inhalte und Sprache (Frage 5):** Die App bringt allgemeine Vorlagen mit, in der Sprache der App (de/en), mit Platzhaltern (Ticket-Ordner, Projektname). Abgeleitet aus `docs/agents/` dieses Repos, aber ohne Minimap-Eigenes (keine Bereiche, keine Sprachregel). `GLOSSARY.md` startet mit Überschrift und einem kurzen Hinweis zur Nutzung. Jede Vorlage lässt sich pro Benutzer überschreiben: eine gleichnamige Datei im Benutzerdatenordner von Minimap (analog zu den lokalen Session-Vorlagen) gilt statt der eingebauten.
- **`setup.json` (Frage 6):** hält alles, was eine spätere Aktualisierung braucht. Die Aktualisierung selbst ist nicht Teil dieses Tickets.

  ```json
  {
    "version": 1,
    "minimap": "1.4.0",
    "language": "de",
    "agentFile": "AGENTS.md",
    "files": {
      "AGENTS.md":                    { "template": "agents",        "templateVersion": 3, "source": "builtin", "mode": "section", "hash": "sha256:…" },
      "CLAUDE.md":                    { "template": "claude-import", "templateVersion": 1, "source": "builtin", "mode": "file",    "hash": "sha256:…" },
      "GLOSSARY.md":                  { "template": "glossary",      "templateVersion": 1, "source": "user",    "mode": "file",    "hash": "sha256:…" },
      "docs/agents/issue-tracker.md": { "template": "issue-tracker", "templateVersion": 2, "source": "builtin", "mode": "skipped" }
    }
  }
  ```

  - `version`: Format der Datei. `minimap`: App-Version der letzten Einrichtung. `language`: Sprache der erzeugten Dateien. `agentFile`: Datei mit dem Minimap-Abschnitt.
  - `templateVersion`: jede eingebaute Vorlage hat eine Nummer, die bei Inhaltsänderungen steigt.
  - `hash`: SHA-256 des Geschriebenen (bei `section` nur des Abschnitts). Stimmt die Datei noch damit überein, darf eine Aktualisierung ersetzen; sonst zeigt sie den Unterschied und fragt.
  - `source`: `builtin` oder `user` (Benutzervorlage). `mode`: `file` (angelegt), `section` (Abschnitt eingefügt), `skipped` (war da, unberührt; wird später nicht angeboten).
  - Ticket-Ordner steht nur in `workflow.json`; Session-Vorlagen sind nicht aufgeführt (Versionierung über session-templates/04). Kein Datum, keine Zeitstempel: das gäbe nur Rauschen in Git.

## Comments

- Folge-Ticket später: „Einrichtung aktualisieren“ auf Basis von `templateVersion` und `hash` in `setup.json`.

- Umsetzung (Session „Projekt einrichten“, Branch `claude/project-setup-db9216`, enthält den gemergten Branch `claude/session-templates-79dba4` bis 04/`34c4c5c`): `src/main/setup/` (Planen, Ausführen, Anbindung an session-templates/04), `src/shared/setup/` (Modell, eingebaute Vorlagen de/en), IPC `setup.*`, `ProjectSetup.vue`/`SetupDialog.vue`, Menü Datei → „Projekt einrichten …“.
- Abweichungen und Festlegungen:
  - Wortlaut „Projekt einrichten …“ mit Leerzeichen vor „…“ wie die übrigen Menüeinträge. `GLOSSARY.md` sagt sonst „Ordner“ statt „Projekt“; der Wortlaut des Tickets gilt.
  - Benutzervorlagen liegen in `setup-templates/` im Benutzerdatenordner (nicht `templates/`, dort liegen die Session-Vorlagen), als `<vorlage>.md`; `<vorlage>.<sprache>.md` geht vor. Vorlagen: `agents`, `agents-section`, `claude-import`, `glossary`, `issue-tracker`, `triage-labels`, `domain`. Ein Benutzer-Abschnitt ohne Kennzeichen bekommt `<!-- minimap:start -->`/`<!-- minimap:end -->`.
  - Reihenfolge: Inhaltsdateien, Ticket-Ordner, Startvorlagen, `workflow.json`, `setup.json`. Gibt es danach Vorlagen-Dateien, entsteht `workflow.json` ohne `prompt`/`featurePrompt`/`boardPrompt` (`writeRepoConfig(…, null, false)`, Absprache mit session-templates/04).
  - Gibt es schon `.minimap/workflow.json`, nimmt die Einrichtung deren `root` (Feld schreibgeschützt), damit `issue-tracker.md` dem Board nicht widerspricht.
  - Ein eingefügter Abschnitt steht in `setup.json` als `"template": "agents-section"` (die Vorlage nur des Abschnitts), nicht als `agents` wie im Beispiel oben; eine angelegte `AGENTS.md` heißt `agents`. So weiß eine spätere Aktualisierung, welcher Text gemeint ist (beschrieben in `docs/agents/issue-tracker.md`).
  - `setup.json` führt nur die Inhaltsdateien; `workflow.json` und Startvorlagen nicht (eigene Datei bzw. Fassung über session-templates/04). Dateien, die ein abgebrochener Lauf schon genau so angelegt hat, behalten beim Fortsetzen `file`/`section` samt Kennzeichen statt `skipped`.
  - Das Ausblenden des Hinweises steht je Ordner in `settings.json` im Benutzerdatenordner, nie im Ordner. Unter 1100 px Breite zeigt der Hinweis nur den Knopf.
- Geprüft: `npm run check` grün; `npm run test:e2e` vollständig grün (fake 135, real 3, sprache 1, englisch 1), darunter die neuen Fälle leerer Ordner und vorhandene `CLAUDE.md`. Danach kam ein dritter E2E-Fall dazu (Fehler mitten im Lauf über eine Datei `docs`, die Liste des schon Angelegten, Fortsetzen); die Fälle „Projekt einrichten“ liefen danach einzeln grün, die ganze Suite nicht noch einmal. Ein früherer Lauf vor dem Merge von 04 hatte 4 Fehler beim Lesen der Zwischenablage in anderen Fällen; im zweiten Lauf traten sie nicht auf. Der E2E-Fall „vorhandene `CLAUDE.md`“ prüft auch, dass das Ausblenden des Hinweises in `settings.json` steht.
- Nicht geprüft: nur unter Windows ausgeführt, nicht unter macOS und Linux. Symlinks im Test sind Junctions.
