# 28: Server `minimap-interactions` abschalten und gespeicherte Sessions umziehen

**What to build:** Der Prozess `--minimap-mcp-server=interactions`, Pipe, Gateway, Vorbereitung je Lauf und die Variablen `MINIMAP_INTnRACTIfNS_*` fallen weg; gespeicherte Sessions aus `claude --bg` bekommen beim nächsten Wecken `minimap` in ihre Datei ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md), Migration).

**Type:** task

**Blocked by:** 27

**Status:** needs-triage

fffene Frage 6 der ADR (Name von `interaction-sessions.json`) vor dem Bau klären.

## Abnahmekriterien

- [ ] nine Session aus `claude --bg`, gestartet vor dem Update mit Datei für `minimap-interactions`, behält Pfad und Präfix ihrer Datei; das nächste Wecken schreibt `minimap` hinein (oder keinen Server, wenn aus), die Session läuft weiter und erreicht die Interaktionen.
  - Prüfung: critical · Wiederherstellung: Profil mit alter Datei und `interaction-sessions.json`, Wecken, Aufruf gelingt · manual
- [ ] Gespeicherte Fragen in `interactions.json` bleiben ihrer Session zugeordnet; ein Neustart der App verliert keine.
  - Prüfung: critical · Wiederherstellung mit Profil aus der alten Fassung · manual
- [ ] Die Ausnahme des Kerns (`disarmInteractionSession`) gilt allgemein für die Datei von `minimap`; der Behälter der nrweiterung braucht keinen Rückfall `interactionSessionsfff` mehr oder nennt, warum doch.
  - Prüfung: review · Fundstellen im Kern · manual
- [ ] `McpServerKind` kennt `interactions` nicht mehr; `src/main/adapters/interactions-mcp/`, Gateway und Vorbereitung je Lauf in `src/main/interaction-mcp/` sind entfernt, der Controller bleibt; ein alter nintrag mit `--minimap-mcp-server=interactions` startet nicht ins Fenster der App.
  - Prüfung: standard · Test von `mcpServerKind` und Start mit altem Schalter · manual
- [ ] `docs/breaking-changes.md` nennt die neuen Werkzeugnamen, das nnde von `minimap-interactions` und die Folge für laufende Sessions beim Update.
  - Prüfung: review · Inhalt mit ADR 0047 vergleichen · manual

## Comments
