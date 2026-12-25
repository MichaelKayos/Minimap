# Agenten-API nach Anwendungsfällen, mit Zugriff je Aufrufer

Entschieden im Grilling vom 20. Dezember 2026 (agenten-zugriff Q1–Q17, agents-actors-and-personas M1–M11) für die Bereiche [Agenten sehen und steuern Minimap](../../.scratch/agenten-zugriff/spec.md) und [Agents, Actors, and Personas](../../.scratch/agents-actors-and-personas/spec.md). Entwürfe: [Agenten-API](../../.scratch/agenten-zugriff/specs/agenten-api.md), [Minimap-Agenten](../../.scratch/agents-actors-and-personas/specs/minimap-agenten.md). Ergänzt [ADR 0024](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) (lokaler Client, Nachtrag MCP-Endpunkt), [ADR 0027](0027-ereignisse-als-typisierter-strom-mit-journal.md) und [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md). Die Nummern 0029 bis 0033 sind in offenen PRs vergeben (#115, #126, #100); diese ADR nimmt darum 0034.

**Ausgangslage.**

- **Ansicht:** Was der Nutzer sieht, kennt nur die Oberfläche (`usePageContextStore`). Sie gibt es als Text mit, wenn er sendet.
- **MCP:** Der MCP-Endpunkt hat zwei Server mit eigenen Werkzeugen (`extensions`, `inbox`). Er kennt keine Bilder und keine Annotationen.
- **CLI:** Eine CLI gibt es nicht. ADR 0024 sah einen lokalen Client erst nach dem Grilling architecture/116 vor, und zwar über den internen Vertrag mit gleichem `build`.
- **Agenten:** Agenten sollen Minimap wie ein Werkzeug nutzen: eigene Minimap-Agenten und fremde wie Claude Code im Terminal oder Codex.

**Entscheidung.**

- **Ein Katalog, zwei Gesichter.** Jede Operation steht einmal in `src/shared/agent-api/`. Dort stehen Kennung `<bereich>.<verb>`, Anwendungsfall, Valibot-Ein- und -Ausgabe, geschlossene Gründe, Zugriffsstufe, Wirkung und ob sie die App braucht. Das MCP-Werkzeug (`view_show`) und der CLI-Befehl (`minimap view show`) werden daraus abgeleitet.
- **Öffentlich und versioniert.** `AGENT_API_VERSION` (Hauptnummer.Nebennummer) steht in jeder Antwort. Entfernen oder Umbenennen erhöht die Hauptnummer und braucht eine ADR. Der interne Vertrag bleibt privat.
- **Ein Server `minimap`** am Endpunkt (`/mcp/minimap`) und über stdio. `extensions` und `inbox` gehen später als Bereiche darin auf, mit Übergangszeit für bestehende Einträge.
- **Eine eigene lokale Tür für die CLI.** Socket oder Named Pipe nur für den Nutzer (Auth wie ADR 0024). Sie spricht nur den Katalog mit `apiVersion`, nicht den internen Vertrag, und ist unabhängig davon, ob der Endpunkt läuft. Das beantwortet architecture/116 für die CLI. Die CLI ist ein eigenes schlankes Programm (Node SEA wie `inbox`).
- **Aufrufer und Zugriff.** Jeder Aufruf hat einen Aufrufer:
  - `minimap-agent` mit `agentId` und optional `sessionId`, erkannt am Token je Session `MINIMAP_AGENT_TOKEN` oder direkt am Tor für das Mini-Brain;
  - `external` mit einem benannten Client-Token, das der Nutzer einmal erteilt und einzeln widerruft.

  Der Token des Rechners (`MINIMAP_MCP_TOKEN`) öffnet nur die Tür, er ist kein Zugriff. Die Stufen sind Aus, Ansicht, Sehen und Steuern. Eine reine Funktion prüft vor jedem Handler. Ein Zugriff hängt am Agenten (oder Client) und an der Umgebung.
- **Erteilung ohne Blockieren.** Ein Aufruf über der Stufe antwortet sofort `access-pending`. Die Oberfläche zeigt die Anfrage leise, ohne Systemdialog. Der Nutzer kann Zugriffe auch vorab in den Einstellungen erteilen. Die Frist für „Sehen“ ist wählbar, Vorgabe 15 Minuten. Eigene Agenten haben „Ansicht“ ohne Rückfrage. Der Schalter „Seite mitsenden“ im Composer gilt auch für sie.
- **Nie zwei Schreiber, nur Verweise.** Keine Operation schreibt in ein Terminal oder eine Session. `view.show` liefert Verweise, keine Inhalte. Minimap speichert keinen Blick.
- **Minimap-Agenten aus Projektdateien sind untätig, bis der Nutzer sie aktiviert.** Die Aktivierung gilt auf diesem Rechner für eine Revision von Profil und Baum.

**Warum.**

- Ein Katalog hält CLI und MCP deckungsgleich und macht die API prüfbar.
- Anwendungsfälle statt Innereien lassen den internen Vertrag frei beweglich.
- Ein eigener Zugriff je Aufrufer ist nötig, weil der Token des Rechners in jedem Minimap-Terminal steht und `clientInfo` und `X-Minimap-Folder` nur Behauptungen sind.
- Eine sofortige Antwort statt einer wartenden Rückfrage hält Fristen der Clients ein (Codex: 60 s) und die Oberfläche ruhig.

**Verworfen.**

- **CLI über den internen Vertrag:** braucht gleiches `build`, ist keine öffentliche API.
- **CLI nur über den HTTP-Endpunkt:** geht dann nur bei eingeschaltetem Endpunkt.
- **Zugriff an Ordner und Frist für alle Fremden:** Clients wären nicht zu unterscheiden.
- **Beliebige Klicks und Tastendrücke als Steuerung:** Dafür gibt es Bildschirm-Agenten wie OpenAI Skydive. Steuern bleibt eine geschlossene Menge (Navigation, Zeigen, Markieren); bei Eingabe des Nutzers nur als Vorschlag.
- **Schutz des Fensters vor Aufnahmen:** sperrt auch Skydive, Bildschirmfreigaben und eigene Screenshots.

**Folgen.**

- ADR 0028 nimmt `minimap` in die Liste der eigenen Namen auf, sobald die Einrichtung ihn kennt (agenten-zugriff/12).
- ADR 0024 bekommt mit agenten-zugriff/16 einen Nachtrag zur lokalen Tür.
- Neue Zonen für fallow: `agent-api` (shared und main) und `agents` (shared und main).
- Jede neue Operation folgt dem Rezept „Neue Operation der Agenten-API“ (agenten-zugriff/14).
- Bezug zu #115 (Epic Agent Harness): Minimaps eigene Werkzeuge stehen in diesem Katalog und im einen Server `minimap`; agentenwerkzeuge/03 behandelt nur von Agenten gebaute und fremde Werkzeuge, agentenwerkzeuge/02 rechnet mit der Stufe des Aufrufers als dessen Recht. Claude nativ startet seine Turns seit dem 2026-12-21 ohne `--safe-mode` (Entscheidung des Nutzers in agenten-zugriff/11; Spike agentenwerkzeuge/01: `--safe-mode` lässt Server aus `--mcp-config` weg) und bekommt so `minimap`; `--setting-sources ''` und `--strict-mcp-config` bleiben. Die Einstellung `claudeSafeMode` (Vorgabe aus) setzt ihn wieder, dann ohne `minimap`. Die Erweiterung von H2 (M4) braucht die Bestätigung in aap/69.

**Nachtrag (24. Dezember 2026, agenten-zugriff/27 bis 29, [ADR 0047](0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).** Zwei Sätze der Folgen gelten nicht mehr so:

- `claudeSafeMode` nimmt `minimap` nicht mehr weg. Claude nativ bekommt den Server über stdin (`mcp_set_servers`), und dieser Weg wirkt auch mit `--safe-mode`.
- Der Server der Interaktionsseiten, `minimap-interactions`, ist in `minimap` aufgegangen. Seine Werkzeuge sind Operationen `interactions.*` im selben Katalog; nur eigene Sessions sehen sie, freigegeben durch das Einschalten je Ordner statt durch eine Stufe des Zugriffs.

**Nachtrag (25. Dezember 2026, agenten-zugriff/31).** [`0059-kern-ohne-fenster-mit-lokaler-tuer`](0059-kern-ohne-fenster-mit-lokaler-tuer.md) ergänzt diesen ADR:

- Die CLI startet die App weiter nie von selbst. Neu ist der ausdrückliche Befehl `minimap serve`, der den Kern ohne Fenster im Vordergrund startet.
- Der Nutzer erteilt ein Client-Token im Fenster oder am interaktiven Terminal mit `minimap token` (im Grilling hieß der Befehl `minimap auth`). Die CLI erteilt höchstens die Stufe Sehen, bis zum Ende des Kerns.
