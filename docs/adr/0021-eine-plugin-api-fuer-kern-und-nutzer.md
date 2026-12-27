# Eine Plugin-API für Kern und Nutzer, schwächere Abschottung akzeptiert

Entscheidung aus dem [Grilling Erweiterungen](../../.scratch/erweiterungen/issues/01-grilling-erweiterungen.md), 2026-12-13. Plan: [Bereich Erweiterungen](../../.scratch/erweiterungen/spec.md).

- Minimap bekommt eine Plugin-API. Eingebaute Funktionen (*Kern-Erweiterungen*) und Erweiterungen von Nutzern nutzen **dieselbe** API; es gibt keine Vorrangstufe für den Kern. Interne Teile sind als `unstable` markiert, ein Stabilitätsversprechen gibt es erst mit einer öffentlichen Veröffentlichung.
- Eine Erweiterung hat einen Renderer-Teil (eigene Vue-Komponenten in Behältern des Hosts) und optional einen Haupt-Teil mit Node. Haupt-Teile von Kern-Erweiterungen laufen im Hauptprozess, die von Nutzer-Erweiterungen in einem gemeinsamen Erweiterungs-Host (`utilityProcess`).
- Die Abschottung ist bewusst schwächer als technisch möglich: Code von Nutzer-Erweiterungen kann mit Node und im App-Fenster laufen. Zielgruppe sind Entwickler; leichte, mächtige Erweiterbarkeit wiegt schwerer als eine harte Grenze.
- Die API hält die Invarianten für ehrliche Erweiterungen (Sicherheitsgurte): kein Schreiben in Session-Terminals, Schreiben von Dateien nur mit erwarteter Version, kein Schreiben unter `.claude/`, in `.mcp.json` oder `CLAUDE.md`, keine Benachrichtigungen oder Töne, Status als Wort. Die Doku sagt, dass das kein Sicherheitsrand ist.
- Erweiterungen aus einem Repository starten erst nach einer Vertrauensfrage je Ordner, gebunden an einen Inhalts-Hash.

Warum gegen die Empfehlung der Research: Die Feature-Discovery-Research (lokal unter `docs/research/feature-research/plugin-architecture/`, Zusammenfassung im Bereich) empfahl drei Stufen: Kern eingebaut und privilegiert, deklarative Erweiterungen, Nutzer-Code nur abgeschottet ohne Node und später. Der Product Owner entschied für eine API und mehr Rechte, weil Minimap Entwickler bedient und die Erweiterbarkeit früh und groß sein soll. Getragen wird: Eine bösartige Erweiterung kann umgehen, was die API verweigert (auch `terminal.write` für Sessions des eigenen Fensters), und das Kernteam bindet sich an Teile, die Erweiterungen nutzen.

Ausgeschlossen: Node im Renderer; Code aus einem Repository ohne Vertrauensfrage; Erweiterungen, die außerhalb der Behälter des Hosts ins DOM schreiben; eine Benachrichtigungs- oder Ton-API; ein Store oder Verzeichnis vor einer Neubewertung nach der ersten öffentlichen Veröffentlichung; ein Umzug der Dateien in `features/`-Ordner (architecture/76 gilt weiter).

*Nachtrag 17. Dezember 2026:* Ereignisse zum Lesen und ein Journal mit Cursor ergänzen die API, siehe [ADR 0027](0027-ereignisse-als-typisierter-strom-mit-journal.md). Agenten bekommen einen MCP-Werkzeugsatz „extensions“ für den Autoren-Weg (erweiterungen/17).
