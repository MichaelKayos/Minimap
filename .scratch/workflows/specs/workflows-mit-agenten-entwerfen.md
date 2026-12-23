# Workflows mit Agenten entwerfen

Stand 20.12.2026 · gegrillt (W1–W12 als Plan, O1–O5 entschieden am 20.12.2026) · nichts gebaut · Tickets [51](../issues/51-entwurfszustand-sichtbar.md) bis [57](../issues/57-clickdummy-entwerfen-mit-agent.md) · abgestimmt mit [agenten-zugriff](../../agenten-zugriff/spec.md) (Branch `claude/dazzling-khorana-679877`, [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md) dort)

## Wunsch des Nutzers (20.12.2026)

- Workflows brauchen einen **Entwurfszustand**.
- Der Nutzer startet eine Session und entwickelt mit einem Agenten Ideen rund um einen Workflow-Entwurf.
- Das geht einfach mit:
  - einem Agenten direkt in Minimap,
  - Codex,
  - der Claude-App.
- Minimap-Agenten und fremde Agenten arbeiten mit dem Feature.
- Am besten rendert Minimap den Canvas selbst als Bild. Dann sehen Agenten ihre Ideen, auch ohne laufende App.

## Ausgangslage im Code

- **Dateien:** Ein Workflow ist eine BPMN-Datei unter `.minimap/workflows/` (`src/main/workflows/library.ts`).
  - Die Arbeitsdatei ohne `version` ist der Entwurf.
  - Veröffentlichen schreibt eine eingefrorene Fassung mit Hashnamen (`publications.ts`, Q61–62).
  - Einen Entwurfszustand gibt es also schon, aber nur implizit.
- **Assistent:** Der Assistent im Canvas (`src/main/workflows/assistant/`) liefert einmalig JSON-Änderungen (`draft`, `edit`, `analysis`). Es gibt keinen Dialog über mehrere Runden und keinen Zugang von außen.
- **Darstellung:** Nur die Vue-Komponenten des Canvas zeichnen. `workflowPreview()` liefert nur Geometrie ohne Text. Es gibt kein Bild ohne Renderer-Prozess.
- **Zugang:** Ticket [25](../issues/25-workflow-zugriff-ueber-mcp.md) wollte Workflows über MCP anbieten, hing aber an agent-inbox/31. Mit ADR 0034 gibt es den Rahmen: einen Katalog `src/shared/agent-api/`, zwei Gesichter (MCP-Server `minimap`, CLI `minimap`), `needsApp` je Operation, Zugriff je Aufrufer.

## Vorschläge

- **W1 Entwurf als sichtbarer Zustand.**
  - Ein Workflow ohne veröffentlichte Fassung heißt *Entwurf*.
  - Ein veröffentlichter Workflow mit geänderter Arbeitsdatei heißt *Entwurf seit v1.2*.
  - Bibliothek, Editor und Agenten-API nennen dasselbe Wort.
  - Ein Entwurf ist nur simulierbar. Ein Lauf oder Auslöser braucht eine veröffentlichte Fassung (wie Q62).
  - Kein neues Dateiformat: Der Zustand folgt aus den Dateien.
- **W2 Varianten statt Zweige.**
  - Zum Ideen-Entwickeln legt „Als Variante kopieren“ einen zweiten Entwurf an, mit Verweis `derivedFrom` auf den ersten.
  - Zum Vergleichen dient die vorhandene Ansicht (`WorkflowComparison`).
  - Kein Git-Branch je Idee.
- **W3 Eine Wahrheit, die Datei.**
  - Agenten in Minimap und fremde Agenten ändern denselben Entwurf.
  - Jede Änderung nennt die Revision, auf der sie aufbaut. Ist die Datei seitdem geändert, kommt `revision-changed` und nichts wird geschrieben.
  - Ein offener Canvas lädt neu, wenn die Datei sich ändert. Ungespeicherte Änderungen des Menschen gewinnen: Der Agent bekommt `revision-changed`.
  - So gilt „nie zwei Schreiber“ auch hier.
- **W4 Änderungen als Operationen, nicht als BPMN.**
  - Agenten schreiben kein XML.
  - Sie senden Änderungen aus einer geschlossenen Menge: Aufgabe einfügen, entfernen, umbenennen, Anweisung setzen, verbinden, trennen, Bedingung setzen, Bahn zuweisen, Ein- oder Ausgabe erklären.
  - Das ist die erweiterte Menge des Assistenten (`assistantChange`), mit derselben Prüfung: bekannte Agenten, Skills und Ziele.
  - Das Layout setzt Minimap automatisch (Ticket [50](../issues/50-navigation-in-grossen-ablaeufen.md)), außer der Agent nennt Positionen.
  - Wer BPMN direkt in der Datei ändert, darf das. Minimap liest es wie jede Datei, und Fehler erscheinen als Befund der Bibliothek.
- **W5 Lesbare Textform.**
  - `workflows.show` liefert eine kompakte Gliederung: Schritte in Flussreihenfolge mit Typ, Rolle oder Skill oder Befehl, Wegen und Bedingungen, Ein- und Ausgaben sowie Befunden der Prüfung.
  - Dazu kommt die Definition als JSON.
  - Die Gliederung ist dieselbe wie die Schrittliste aus Ticket [37](../issues/37-lesbare-knoten-und-schrittliste.md).
- **W6 Bild ohne App.**
  - Ein reiner Renderer in `src/shared/workflows/render/` zeichnet eine Definition als SVG, mit denselben Formen, Marken, Statuswörtern und Tokens wie der Canvas.
  - Das PNG entsteht aus dem SVG über einen WASM-Rasterer (Vorschlag `@resvg/resvg-wasm`, offene Frage O2).
  - Es läuft in der CLI, im stdio-Server und im Hauptprozess, ohne Fenster und ohne Electron.
  - Der Canvas und der Renderer teilen Geometrie und Marken. Ein Test vergleicht beide an den Beispielen des Clickdummys.
  - Optionen:
    - Ausschnitt um einen Knoten,
    - Hervorhebung geänderter Knoten (Vergleich mit einer Revision),
    - Hell oder Dunkel,
    - Breite in Pixeln.
- **W7 Bereich `workflows` in der Agenten-API.** Operationen im Katalog nach ADR 0034:

  | Kennung | Wirkung | App nötig | Zweck |
  | --- | --- | --- | --- |
  | `workflows.list` | read | nein | Entwürfe und Fassungen mit Zustand |
  | `workflows.show` | read | nein | Gliederung, Definition, Befunde, Revision |
  | `workflows.validate` | read | nein | Befunde zu einer Definition oder einem Satz Änderungen, ohne Schreiben |
  | `workflows.render` | read | nein | SVG oder PNG eines Entwurfs, einer Fassung oder einer Vorschau mit Änderungen |
  | `workflows.draft.create` | write | nein | neuer Entwurf, leer oder als Variante |
  | `workflows.draft.change` | write | nein | Änderungen mit Basisrevision anwenden |
  | `workflows.draft.discard` | write | nein | eigene Variante verwerfen (nie eine veröffentlichte Fassung) |
  | `workflows.open` (später, Anwendungsfall 2 „zeigen“) | navigate | ja | Entwurf im Canvas des Menschen öffnen, Knoten markieren |

  - Veröffentlichen, Starten und Löschen sind keine Operationen. Sie bleiben ein Klick des Menschen.
  - Starten kommt erst mit Ticket 25, unter den Regeln für autorisierte Starts.
- **W8 Zugriffsklasse für Projektdateien, mit und ohne App gleich** (mit agenten-zugriff abgestimmt am 20.12.2026):
  - Die Operationen `workflows.*` bekommen keine Stufe (Aus, Ansicht, Sehen, Steuern), sondern eine eigene Zugriffsklasse für Werkzeuge im Repository: `access: 'files'` mit Pfadbereich `.minimap/workflows/`.
  - Das Tor erkennt weiter den Aufrufer und prüft `outside-scope` gegen dessen Projektordner, fragt aber keine Freigabe ab. Ein Aufruf hat damit dieselbe Antwort, ob die App läuft oder nicht.
  - Schreibende Operationen haben `effect: 'write'` mit dem Pfadbereich der Entwürfe. Eine eigene Stufe „Entwerfen“ gibt es nicht; sie kann später kommen, wenn Freigaben dafür gewünscht sind.
  - Ohne App führt die CLI (agenten-zugriff/16) Operationen mit `needsApp: false` lokal aus, ohne die lokale Tür.
  - Den stdio-Server liefert agenten-zugriff/14 nur als Funktion `serveAgentApiOverStdio`. Ein Programm `minimap mcp` in der SEA-CLI ist nicht dort geplant und ist eine Abhängigkeit dieses Plans (Ticket 54).
- **W9 „Mit Agent entwerfen“.**
  - Im Editor eines Entwurfs startet „Mit Agent entwerfen“ eine Session nach Wahl:
    - ein Minimap-Agent,
    - ein Terminal mit Claude Code, Codex oder Gemini CLI,
    - nativ.
  - Mitgegeben werden der Verweis auf den Entwurf, die Gliederung und ein Bild.
  - Der Agent arbeitet über `workflows.*` und zeigt Ideen als Bild oder als Vorschau mit hervorgehobenen Änderungen.
  - Der Canvas zeigt die Session als Teilnehmer: Name des Agenten und „ändert …“ als Wort, ruhig.
- **W10 Fremde Agenten ohne Minimap-Session.**
  - Codex und die Claude-App binden den stdio-Server `minimap` als MCP-Server ein. Im Terminal nutzen sie die CLI.
  - Ein Skill `workflow-entwerfen` beschreibt das Vorgehen: lesen, ändern, rendern, ansehen, wiederholen.
  - Er liegt nach den Regeln von ADR 0035 als eigener Ordner mit Marker unter `.claude/skills/` und `.agents/skills/`, nur auf Klick. Offene Frage O3.
  - Ohne Minimap-CLI kann ein fremder Agent die BPMN-Datei direkt lesen und schreiben (W4). Dann fehlen ihm nur Bild und Prüfung.
- **W11 Bild als MCP-Inhalt.**
  - `workflows.render` liefert am MCP-Gesicht `type: "image"` (PNG, Base64) mit dem geteilten Typ `McpImage` und der Grenze `MCP_REPLY_MAX_BYTES` (4 MiB) aus `src/shared/mcp/tool-content.ts` (agenten-zugriff/06), im Ausgabeschema erklärt wie `view.capture`.
  - An der CLI schreibt es nach `--out <datei>` oder `-`.
  - Die Claude-App und Codex zeigen das Bild dem Modell. Agenten ohne Bildeingang nehmen die Gliederung.
- **W12 Keine Erklärsätze, Status als Wort.**
  - Was Agenten ändern, zeigt der Canvas mit Wort und Markierung („geändert von Reviewer · vor 2 Min.“), nicht mit Hinweistexten.

## Entscheidungen (20.12.2026, Empfehlungen angenommen)

- **O1 Zugriff:** Entwürfe lesen und schreiben geht mit der Zugriffsklasse `files` ohne Freigabe, mit und ohne App gleich (W8). Die CLI meldet `revision-changed` mit einer eigenen Fehlerklasse „Konflikt“, nicht mit „1 sonstiges“.
- **O2 PNG ohne App:** Minimap nimmt `@resvg/resvg-wasm` (etwa 2,5 MB) auf. PNG entsteht überall gleich, ohne App und ohne `capturePage`.
- **O3 Skill:** `workflow-entwerfen` kommt mit „Projekt einrichten …“ nach ADR 0035, nur auf Klick mit Diff.
- **O4 Varianten:** Varianten sind eigene Entwurfsdateien mit `derivedFrom` (W2).
- **O5 Entwurf aus Fassung:** Ein Agent darf aus einer veröffentlichten Fassung einen Entwurf anlegen („Entwurf seit v1.2“). Veröffentlichen bleibt ein Klick des Menschen.

## Abhängigkeiten

- agenten-zugriff/14 (Katalog und MCP-Gesicht), /15 (Aufrufer und Token je Session), /16 (CLI und lokale Tür), /06 (Bilder am Port).
- workflows/37 (Schrittliste als Gliederung), /44 (Bedingungen als Daten, für `validate`), /50 (Auto-Layout).
- Ticket 25 behält Start, Fortschritt, Ergebnis und Rückfrage. Der Teil „Entwurf“ geht an 54.
