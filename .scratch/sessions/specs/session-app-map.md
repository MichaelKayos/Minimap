# Session-App (Minimap)

Label: wayfinder:map

## Destination

Eine umsetzbare **v1-Spezifikation** der Session-App unter `.scratch/sessions/specs/session-app.md`: Alle Entscheidungen sind getroffen, sodass direkt mit dem Bauen begonnen werden kann.

## Notes

- **Name:** Die App heißt **Minimap** ([Installation und Start auf dem eigenen Mac](../../infrastructure/issues/01-installation-und-start.md)).
- **Domäne:** private Desktop-App, nicht kommerziell. Sie zeigt lokale Claude-Code-Sessions und deren Subagents einer **Umgebung** (ein Projektordner, ein Fenster pro Umgebung), startet neue Sessions und bietet ein eingebettetes Terminal, in dem das normale `claude`-Programm läuft. Dazu kommt ein kleiner Datei-Explorer zum Ansehen.
- **Plattform:** macOS ist Pflicht für v1. Windows muss später ohne Neuschreiben möglich sein. Linux wird nicht verlangt.
- **Bereits im Charting geklärt:**
  - Es zählen nur Sessions im geöffneten Ordner, einschließlich Unterordnern.
  - Fremde Sessions (außerhalb der App gestartet) lassen sich ansehen, nach dem Ende fortsetzen und, während sie laufen, nach `/bg` übernehmen. Details: [Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md).
  - Die Übersicht zeigt pro Session: Titel, Status (*braucht dich*, *frei*, *läuft*, *beendet*), Model, letzte Aktivität und Anzahl der Subagents.
  - Weitere Aktionen: beenden, umbenennen. Mehrere Sessions gleichzeitig laufen über das Raster, nicht über Tabs (siehe Fenster-Layout).
  - Auf der Startseite stehen die zuletzt geöffneten Umgebungen.
- **Begriffe:** [GLOSSARY.md](../../../GLOSSARY.md), mit den Einträgen Umgebung, Session, Subagent, Fremde Session, Ort, Übernehmen, Fortsetzen und Beenden.
- **Skills:** Bei Gesprächs-Tickets immer `grilling` und `domain-modeling` verwenden. Antworten an den Nutzer auf Deutsch geben.
- **Tracker:** lokales Markdown, siehe [docs/agents/issue-tracker.md](../../../docs/agents/issue-tracker.md). Ergebnisse der Recherchen liegen in `research/session-app/`.

## Decisions so far

- [Was zeigt eine Kachel?](../issues/09-kachel-inhalt.md): Live-Terminal in jeder Kachel (App hängt sich an alle *Hintergrund*-Sessions, keine Obergrenze), nur zusehen. Kein „Schließen“, kein Kennzeichen „extern“, nur ✎ auf der Kachel. Subagent-Status *läuft*/*fertig*/*unbekannt*. ✎ je Ort: tippen bei *frei*, SDK bei *nirgends*, sonst gesperrt. Spec damit vollständig.
- [Wie viel Speicher kostet es, an jede Session angehängt zu bleiben?](../../terminal/issues/02-speicher-beim-anhaengen-messen.md): Ein `claude attach` kostet etwa 135 MB und im Leerlauf keine CPU; eine Session selbst etwa 415 MB. 10 angehängte Sessions also etwa +1,35 GB. Größe ändern geht sauber, hartes Beenden von `attach` lässt die Session laufen, `claude rm` lässt das Transkript liegen.
- [Wie benennt die App eine Session um?](../issues/07-umbenennen.md): SDK `renameSession()` nur für beendete Sessions; laufende benennen sich selbst per `/rename` im eigenen Terminal. Fremd im Terminal: kein Weg von außen. Hintergrund: nur kurz anhängen (ungetestet).
- [Woran erkennt die App den Status eines Subagents?](../issues/08-subagent-status.md): `claude agents --json` kennt keine Subagents. *läuft*/*fertig* aus `"finished"` in `agent-*.meta.json` (undokumentiert), Gegenprobe per `<task-notification>` im Eltern-Transkript. Name aus `agentType` · `description`.
- [Spezifikation zusammensetzen](../issues/06-spezifikation-zusammensetzen.md): Entwurf steht in [spec.md](session-app.md). Drei Lücken sind mit ⚠️ markiert und als neue Tickets angelegt (Umbenennen, Subagent-Status, Kachel-Inhalt); jedes trägt seine Antwort direkt in die Spec ein.
- [Installation und Start auf dem eigenen Mac](../../infrastructure/issues/01-installation-und-start.md): Name **Minimap**. electron-builder baut eine arm64-`.app` nach `/Applications`, nur ad-hoc signiert, Updates von Hand mit `npm run install-app`. Beim Start probiert die App `claude`, `claude agents --json` und `claude attach` aus; sonst Hinweisseite mit „Erneut prüfen“. Für Windows nur ein Baustein „Plattform“.
- [Electron oder Terminal-App?](../../architecture/issues/03-electron-oder-terminal-app.md): v1 bleibt bei Electron, „Technik festlegen“ gilt unverändert. Die Terminal-App ist zurückgestellt (siehe Out of scope).
- [Benachrichtigungen, wenn eine Session wartet](../issues/05-benachrichtigungen.md): Nur Farben im Fenster. Vier Status: *braucht dich* Orange, *frei* Grün (erst nach 5 s), *läuft* Blau, *beendet* Grau. Reihenfolge nach Status, darin nach Startzeit (korrigiert durch [Raster nach Status sortieren](../issues/23-raster-nach-status-sortieren.md)). Gleiche Farben in Vollbild, Zählzeile und Startseite.
- [Dialog „Neue Session“](../issues/04-dialog-neue-session.md): Start immer mit `claude --bg` und `attach`. Felder: Startordner, Model (nur Aliase), Effort, Berechtigungsmodus, Name, erste Nachricht; jeweils „Standard (Wert)“ ohne Schalter. Werte pro Umgebung gemerkt (außer `bypassPermissions`). Schnellstart per Klick/Cmd+N, Dialog per Alt+Klick/Cmd+Shift+N. Cmd+Q fragt nur, wenn eine Session *läuft*.
- [Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md): Kachel zeigt neben dem Status den Ort (App, Terminal, Hintergrund, nirgends). Hintergrund: sofort `attach`. Terminal: „Übernehmen“ mit `/bg`-Hinweis, danach automatisch `attach`. Beendet: Leseansicht und „Fortsetzen“. `--resume` nur, wenn nirgends läuft. „Schließen“ trennt still, „Beenden“ stoppt (Rückfrage nur bei *läuft*).
- [Lässt sich die Oberfläche als Terminal-App umsetzen?](../../architecture/issues/02-oberflaeche-als-terminal-app.md): Ja, aber eingeschränkt: Live-Kacheln, Bilder (nicht in Terminal.app), Cmd+P, Rechtsklick und Ziehen nur als Ersatz; bester TUI-Kandidat Ink + node-pty + @xterm/headless, Electron schafft alles gleichwertig.
- [Technik festlegen](../../architecture/issues/01-technik-festlegen.md): Electron mit electron-vite, TypeScript, Vue und Pinia. Terminal: xterm.js + node-pty, `claude` läuft in der Login-Shell. Daten: SDK `listSessions`, Status über `claude agents --json` (alle 2 s), Model und Subagents aus JSONL mit chokidar. Keine Hooks. Vitest nur für den JSONL-Leser. Warum nicht Tauri: [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md). Bestätigt in [Electron oder Terminal-App?](../../architecture/issues/03-electron-oder-terminal-app.md).
- [Wie verhält sich der Datei-Explorer?](../../dateien/issues/01-datei-explorer.md): Alles sichtbar (auch `.git`), versteckte Dateien blass. Vorschau für Code, Markdown und Bilder, sonst „Im Standardprogramm öffnen“. Baum aktualisiert sich live. Rechtsklick: öffnen, im Finder zeigen, Pfad kopieren. Ziehen aufs Terminal fügt `@pfad` ein. Suche nach Dateinamen mit Cmd+P.
- [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md): (**Korrigiert durch [Felder im Hauptbereich](../../app-rahmen/specs/felder.md):** statt höchstens zwei Ansichten beliebig viele Felder neben- und untereinander, gemerkt je Umgebung; keine Tabs bleibt.) Darkmode. Links immer ein Datei-Explorer wie in VS Code, rechts ein Raster mit Session-Kacheln, deren Rahmenfarbe den Status zeigt (korrigiert durch Benachrichtigungen: vier Status; die Reihenfolge nach Status korrigiert durch [Raster nach Status sortieren](../issues/23-raster-nach-status-sortieren.md)). Ein Klick öffnet die Session im Vollbild, Tabs gibt es nicht. Die Startseite zeigt Umgebungen als Karten.
- [Plattformübergreifende Terminal-Einbettung](../../terminal/issues/01-terminal-einbettung.md): node-pty und xterm.js sind auf macOS und Windows am reifsten. Electron bringt das geringste Risiko, Tauri 2 ist die schlankere Alternative mit mehr Aufwand. Flutter und Wails sind ungeeignet.
- [Kann eine fremde, laufende Session übernommen oder mitgeschrieben werden?](../issues/02-laufende-session-uebernehmen.md): Eine laufende Session lässt sich live übernehmen, wenn man sie im fremden Terminal mit `/bg` freigibt; danach öffnet die App sie mit `claude attach`. Echtes gleichzeitiges Mitschreiben bietet nur Remote Control, und das nicht für eine eigene App. Lesen geht immer, `--resume` erst nach dem Ende.
- [Wie speichert Claude Code Sessions und Subagents lokal?](../issues/01-lokale-session-daten.md): Sessions liegen als JSONL in `~/.claude/projects/` (Windows: `%USERPROFILE%\.claude`); das Format ist intern und kann sich ändern. Titel, cwd und letzte Aktivität liefert offiziell das Agent SDK (`listSessions`), den Live-Status `claude agents --json`. Model und Subagent-Anzahl kommen nur aus dem Transkript oder aus Hooks.

## Not yet specified

Nichts mehr. [spec.md](session-app.md) ist vollständig; das Ziel ist erreicht.

## Out of scope

- Benachrichtigungen außerhalb des Fensters (macOS-Mitteilung, Dock-Zahl, Ton): in v1 bewusst nicht ([Benachrichtigungen, wenn eine Session wartet](../issues/05-benachrichtigungen.md)).
- Dateien bearbeiten: Der Explorer ist nur zum Ansehen da.
- Volltextsuche in Dateien.
- Git-Oberfläche.
- Cloud-Sessions (claude.ai/code).
- Mehrere Benutzer, Verkauf und Verteilung an andere.
- Anzeige von Kosten und Token-Verbrauch.
- Sessions löschen oder archivieren.
- Sessions außerhalb der geöffneten Umgebung.
- Linux-Unterstützung.
- Live mitschreiben in einer fremden Session, die im Terminal läuft: geht nur über Remote Control, nicht aus einer eigenen App ([Recherche](../issues/02-laufende-session-uebernehmen.md)). Es bleibt beim Übernehmen nach `/bg` ([Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md)).
- Terminal-App als Oberfläche: für v1 zurückgestellt, bleibt eine Idee für später ([Electron oder Terminal-App?](../../architecture/issues/03-electron-oder-terminal-app.md)). Machbarkeit: [Lässt sich die Oberfläche als Terminal-App umsetzen?](../../architecture/issues/02-oberflaeche-als-terminal-app.md).
