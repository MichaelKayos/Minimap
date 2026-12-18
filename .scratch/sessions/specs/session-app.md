---
title: "Minimap – Spezifikation v1"
description: "Minimap zeigt die lokalen Claude-Code-Sessions einer Umgebung, startet neue und stellt jede in einem eingebetteten Terminal samt Datei-Explorer dar."
---

# Minimap – Spezifikation v1

Stand: 2026-11-28. Zusammengesetzt aus den Tickets der Karte [Session-App (Minimap)](session-app-map.md). Die Begriffe kommen aus [GLOSSARY.md](../../../GLOSSARY.md). Jeder Abschnitt nennt das Ticket, in dem die Entscheidung steht.

> **Vollständig:** Alle Entscheidungen für v1 sind getroffen. Was beim ersten Bauschritt noch ausprobiert werden muss, steht in Abschnitt 11.

---

## 1. Was Minimap ist

- Minimap ist eine **private Desktop-App**, nicht kommerziell.
- Sie zeigt die lokalen Claude-Code-**Sessions** und ihre **Subagents** in einer **Umgebung** (ein Projektordner).
- Sie startet neue Sessions und zeigt jede Session in einem **eingebetteten Terminal**, in dem das normale `claude`-Programm läuft.
- Dazu kommt ein **Datei-Explorer**, nur zum Ansehen.
- **Plattform:** macOS (Apple Silicon) in v1. Windows muss später ohne Neuschreiben möglich sein. Linux wird nicht verlangt.

## 2. Begriffe

Kurzfassung; maßgeblich ist [GLOSSARY.md](../../../GLOSSARY.md).

| Begriff | Bedeutung |
|---|---|
| Umgebung | Ein Projektordner. Ein Fenster zeigt genau eine Umgebung. |
| Session | Eine lokale Claude-Code-Unterhaltung in der Umgebung, egal wo gestartet. |
| Subagent | Ein Helfer einer Session; gehört zu genau einer Session. |
| Fremde Session | Außerhalb der App gestartet. |
| Status | *braucht dich*, *frei*, *läuft*, *beendet*. Unabhängig vom Ort. |
| Ort | *App*, *Terminal*, *Hintergrund*, *nirgends*. Unabhängig vom Status. |
| Übernehmen | Eine laufende fremde Session in die App holen (dieselbe Session). |
| Fortsetzen | Eine beendete Session weiterführen. |
| Beenden | Eine laufende Session aufhören lassen; die Unterhaltung bleibt. |

**Welche Sessions zählen:** nur Sessions, deren Arbeitsordner in der Umgebung liegt, einschließlich Unterordnern.

## 3. Technik

Quelle: [Technik festlegen](../../architecture/issues/01-technik-festlegen.md), bestätigt in [Electron oder Terminal-App?](../../architecture/issues/03-electron-oder-terminal-app.md). Warum nicht Tauri: [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md).

| Bereich | Wahl |
|---|---|
| Framework | Electron, gebaut und gestartet mit electron-vite |
| Sprache | TypeScript überall (Hauptprozess und Oberfläche) |
| Oberfläche | Vue, Zustand mit Pinia |
| Terminal | xterm.js (Zusätze: WebGL, anklickbare Links, Größenanpassung) + node-pty |
| Explorer | chokidar (Datei-Wächter), Shiki (Code), markdown-it (Markdown) |
| Tests | Vitest für den JSONL-Leser, mit echten Beispielzeilen, sowie für Zustandslogik ohne Fenster, etwa das Lesen für die Vorschau; wichtige Abläufe der Oberfläche Ende zu Ende in Electron ([Electron automatisiert testen](../../../docs/electron-testing.md)), der Rest von Hand. Erweitert bei [Datei-Vorschau](../../dateien/issues/03-datei-vorschau.md) |

- **Login-Shell:** `claude` und alle `claude`-Befehle der App laufen in der Login-Shell des Nutzers (macOS `zsh -l -i`), damit `PATH`, Aliase und Umgebungsvariablen stimmen. `-i` ist nötig, weil zsh nur dann `~/.zshrc` lädt (ergänzt beim Bau von [Gerüst und Installation](../../infrastructure/issues/02-geruest-und-installation.md)). Ausgaben der Startdateien schneidet der Baustein „Plattform“ weg.
- **Keine Hooks:** Die App verändert nichts an der Claude-Konfiguration.

### 3.1 Bausteine

- **Plattform** ([Installation und Start](../../infrastructure/issues/01-installation-und-start.md)): kapselt die Login-Shell (macOS `zsh -l -i`, später PowerShell), den Pfad zu `~/.claude` (Windows später `%USERPROFILE%\.claude`), den Ordner mit den Datensätzen der Claude-Desktop-App (Abschnitt 3.2), die Tastenkürzel (Cmd/Strg) und den Namen des Dateimanagers im Explorer (ergänzt beim Bau von [Explorer-Baum](../../dateien/issues/02-explorer-baum.md)). Sonst nutzt der Code `path` und `os.homedir()`, nie feste Pfade.
- **Session-Daten** (siehe 3.2).
- **JSONL-Leser:** eigener, fehlertoleranter Baustein. Das Zeilenformat ist laut Doku intern und kann sich ändern ([Recherche lokale Session-Daten](../issues/01-lokale-session-daten.md)). Fehlt ein Feld, zeigt die Oberfläche „–“.
- **Terminal:** node-pty-Prozess pro offener Session, angezeigt mit xterm.js.
- **Explorer:** Dateibaum, Vorschau, Suche.

### 3.2 Woher die Daten kommen

| Angabe | Quelle |
|---|---|
| Titel, Arbeitsordner, letzte Aktivität | Agent SDK `listSessions`. Eine Session ohne Nachricht kennt es nicht; läuft sie im Hintergrund, kommen Name, Arbeitsordner und Startzeit aus `claude agents --json` (ergänzt beim Bau von [Neue Session per Schnellstart](../issues/14-neue-session-schnellstart.md)) |
| Status und Ort | `claude agents --json`, alle 2 Sekunden abgefragt; nicht gelistet heißt *beendet* / *nirgends* |
| Aus welcher App eine interaktive Session kommt | `~/.claude/sessions/<PID>.json`, nur `sessionId` und `entrypoint`. Undokumentiert (ergänzt beim Bau von [Übernehmen](../issues/18-uebernehmen.md)) |
| Neue ID nach `/bg` | Zeile `continued-in` im alten Transkript (JSONL-Leser). Die alte ID zählt dann nicht mehr als eigene Session (ergänzt beim Bau von [Übernehmen](../issues/18-uebernehmen.md)) |
| Archiviert | Agent SDK `listSessions` (`archived`) oder die Datensätze der Claude-Desktop-App; eine der beiden Quellen genügt. Das Format der Desktop-App ist undokumentiert. Quelle: [Recherche archivierte Sessions](../research/session-app/archivierte-sessions.md) |
| Model | JSONL-Dateien in `~/.claude/projects/`, beobachtet mit chokidar |
| Anzahl der Subagents | Zahl der `agent-*.meta.json` unter der heutigen und den früheren IDs der Session. Nach `/bg` bleiben die Dateien unter der alten ID (ergänzt beim Bau von [Subagents anzeigen](../issues/21-subagents-anzeigen.md)) |
| Verlauf für die Leseansicht | JSONL-Leser |
| Status eines Subagents | `agent-*.meta.json` (chokidar): `"finished": true` heißt fertig, fehlt das Feld, läuft er. `"stoppedByUser": true` heißt ebenfalls zu Ende. Gegenprobe: `<task-notification>` mit `<status>` im Eltern-Transkript. Undokumentiert, daher im JSONL-Leser. `claude agents --json` listet keine Subagents. Quelle: [Woran erkennt die App den Status eines Subagents?](../issues/08-subagent-status.md). Angezeigt als Subagent-Status *läuft*, *fertig* oder *unbekannt* (Abschnitt 5.3) |
| Name eines Subagents | `agentType` · `description` aus `meta.json`, oder `name`, wenn vergeben. Der Text stammt vom Model: eine Zeile ohne Steuerzeichen, nur als Text gezeigt |

**Status-Zuordnung** ([Benachrichtigungen](../issues/05-benachrichtigungen.md)):

| Status | Wert aus `claude agents --json` |
|---|---|
| *braucht dich* | `status: waiting` (jeder `waitingFor`-Grund) |
| *frei* | `status: idle`, aber erst nach mindestens 5 Sekunden am Stück (drei Abfragen) |
| *läuft* | `status: busy` |
| *beendet* | nicht gelistet |

*braucht dich* und *läuft* gelten sofort. Die Verzögerung bei *frei* verhindert Flackern.

**Ort-Zuordnung** ([Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md)):

| Ort | Bedeutung |
|---|---|
| *App* | in Minimap offen (per `claude attach`) |
| *Terminal* | `kind: interactive`, in einem fremden Terminal |
| *Hintergrund* | `kind: background`, von keinem Terminal angezeigt |
| *nirgends* | nicht gelistet, also beendet |

## 4. Installation und Start

Quelle: [Installation und Start auf dem eigenen Mac](../../infrastructure/issues/01-installation-und-start.md).

- **Name:** Minimap, in `/Applications` und im Dock. Vorerst das Standard-Symbol von Electron.
- **Paketierung:** electron-builder baut eine `.app` nur für arm64. Keine `.dmg`.
- **Installation und Update:** `npm run install-app` baut neu und ersetzt die App in `/Applications`. Updates nur von Hand (`git pull`, dann `npm run install-app`). Kein Auto-Update.
- **Signierung:** nur ad-hoc. Kein Apple-Entwicklerkonto, keine Notarisierung. Lokal gebaut, daher keine Quarantäne-Markierung.
- **Prüfung beim Start:** kein Versionsvergleich. Die App probiert in der Login-Shell aus:
  1. `command -v claude`
  2. `claude agents --json`
  3. `claude attach --help`
- Schlägt etwas fehl, zeigt die App eine **Hinweisseite**: was fehlt, der Befehl zum Installieren oder Aktualisieren und der Knopf „Erneut prüfen“. Bis dahin ist die App gesperrt.
- **Windows:** in v1 kein Build, nur der Baustein „Plattform“.

## 5. Fenster und Ansichten

Quelle: [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md) (Variante F im [Prototyp](../prototype/session-app/PROTOTYPE-fenster-layout.html)), korrigiert durch [Benachrichtigungen](../issues/05-benachrichtigungen.md).

- Die App ist durchgehend im **Darkmode**.
- **Ein Fenster pro Umgebung.**
- **Keine Tabs.** Mehrere Sessions laufen über das Raster und die Wechsel-Kästchen.

> **Geplant, ersetzt die geteilte Ansicht:** [Felder im Hauptbereich](../../app-rahmen/specs/felder.md). Der Hauptbereich lässt sich beliebig oft neben- und untereinander in Felder teilen, die Anordnung wird je Umgebung gemerkt. „Keine Tabs“ bleibt. Die Abschnitte 5.3, 5.4, 7.2, 8.2, 8.4, 9.1 und 10 werden mit den Tickets 38, 39, 41 und 43 angepasst; 5.3, 7.2 und 9.1 sind mit 39 angepasst (jede Session und Datei nur in einem Feld), die Rückfragen in 8.2 mit 43 (zurück zum Raster fragt nicht mehr), für die übrigen gilt bis dahin der Text hier.

### 5.1 Startseite

- Die zuletzt geöffneten Umgebungen erscheinen als **Karten**: Name, Pfad, Zahl der Sessions, Zeitpunkt.
- Die Karte bekommt die **dringendste Statusfarbe** ihrer Sessions: Orange vor Grün vor Blau.
- Oben rechts: Knopf „＋ Ordner öffnen“.
- **Die Startseite schließt sich,** sobald eine Umgebung offen ist, nach der Ordnerwahl ebenso wie nach dem Klick auf eine Karte ([Ordner öffnen und wechseln](../../app-rahmen/issues/04-ordner-oeffnen-und-wechseln.md)). Bei Abbruch oder Fehler bleibt sie offen. Zurück führt File → Startseite oder, wenn kein Fenster offen ist, das Dock. Nach dem Schließen der letzten Umgebung öffnet sie sich nicht von selbst.

### 5.2 Umgebungs-Fenster

- **Button „Ordner wechseln“** ([Ordner öffnen und wechseln](../../app-rahmen/issues/04-ordner-oeffnen-und-wechseln.md)): öffnet direkt die Ordnerauswahl des Systems. Danach öffnet sich die neue Umgebung, und das bisherige Fenster schließt sich, ohne Rückfrage. Seine Sessions laufen im Hintergrund weiter (Abschnitt 9.4). Bei Abbruch, Fehler oder Wahl desselben Ordners bleibt es offen. Ist die gewählte Umgebung schon offen, kommt ihr Fenster nach vorn, und das Fenster, von dem man kommt, schließt sich (auch die Startseite).
- **Links, immer sichtbar:** der Datei-Explorer (Abschnitt 8).
- **Rechts, Hauptbereich:** das **Raster** aller Sessions als Kacheln.
  - Mehrere Spalten; die Zahl passt sich der Fensterbreite an (Mindestbreite etwa 240 px).
  - Darüber eine **Zählzeile** mit vier Zahlen, eine je Status, in den Statusfarben.
  - **Reihenfolge nach Status** ([Raster nach Status sortieren](../issues/23-raster-nach-status-sortieren.md)): *braucht dich*, *frei*, *läuft*, *beendet*. Ohne bekannten Status („–“) steht eine Session vor den beendeten. Innerhalb eines Status die älteste zuerst (Startzeit). Bei einem Statuswechsel rückt die Kachel an ihre neue Stelle. Die Wechsel-Kästchen im Vollbild folgen derselben Reihenfolge.
    > ⚠️ **In Kauf genommen:** Kacheln können sich verschieben, während man hinschaut oder klicken will.
  - Erste Kachel, oben links: „＋ Neue Session“ (Abschnitt 7).

### 5.3 Kachel

Quelle: [Was zeigt eine Kachel?](../issues/09-kachel-inhalt.md).

Von oben nach unten:

1. Titel und ✎ Umbenennen (Abschnitt 9.5)
2. Status als Wort, Model, letzte Aktivität
3. letzte Nachricht
4. Live-Terminal oder Ersatz (siehe unten)
5. Subagents als eingerückte Liste, mit Subagent-Status; ohne Subagents nichts
6. Ort als kleines Wort unten; ohne bekannte Herkunft nichts, kein „–“ ([Session-Raster überarbeitet](../issues/40-session-raster-ueberarbeitet.md))

- **Rahmenfarbe** zeigt den Status (Abschnitt 6).
- **Kein Kennzeichen „extern“ oder „fremd“.** Die Ort-Angabe ersetzt es.
- **Nur ✎ steht direkt auf der Kachel.** „Beenden“ gibt es im Rechtsklick-Menü und in der Kopfzeile des Vollbilds.
- **Rechtsklick-Menü** zeigt nur, was gerade geht: Öffnen, Umbenennen, Fortsetzen (nur bei *beendet*), Beenden (nicht bei *beendet*; bei Ort *Terminal* ausgegraut, Abschnitt 9.4).
- Ein Klick öffnet die Session je nach Ort (Abschnitt 9.1).

**Live-Terminal in jeder Kachel**

- Öffnet ein Fenster eine Umgebung, hängt sich die App an **jede laufende Session mit Ort *Hintergrund*** an (`claude attach <id>`). Neue Sessions sind ohnehin angehängt (Abschnitt 7.1).
- In der Kachel kann man **nur zusehen, nicht tippen.** Ein Klick öffnet das Vollbild; dort bedient man die Session wie im Terminal.
- **Mit Feldern** ([Plan](../../app-rahmen/specs/felder.md), app-rahmen/39): Eine Session steht in höchstens einem Feld. Ihr Klick auf eine Kachel öffnet bis app-rahmen/43 weiter das Vollbild; die Anordnung übersteht das Raster erst mit 43.
- Das Terminal läuft **immer in voller Größe**. Die Kachel zeigt davon nur die unteren Zeilen in kleiner, lesbarer Schrift, rechts abgeschnitten. Beim Wechsel ins Vollbild baut sich nichts neu auf.
- **Keine Obergrenze** für angehängte Sessions. Ein `claude attach` kostet etwa 135 MB und im Leerlauf keine CPU; die Session selbst kostet etwa 415 MB. Zehn angehängte Sessions brauchen also etwa 1,35 GB zusätzlich. Gemessen in [Wie viel Speicher kostet es, an jede Session angehängt zu bleiben?](../../terminal/issues/02-speicher-beim-anhaengen-messen.md). Wird es später knapp, lässt sich eine Grenze nachrüsten.
- Hängt eine Session schon woanders (zum Beispiel `claude attach` in iTerm), hängt sich die App trotzdem an.
  > ⚠️ **In Kauf genommen:** Eine Session hat nur eine Terminal-Größe; die zuletzt angehängte gewinnt. Die Anzeige kann dann im anderen Terminal oder in der App verzerrt sein.

**Ersatz je Ort, wenn kein Live-Terminal da ist**

| Ort | Kachel zeigt |
|---|---|
| *App* | Live-Terminal |
| *Hintergrund* | nur kurz, bis die App angehängt ist; danach *App* |
| *Terminal* | Hinweis „Im Terminal `/bg` tippen, dann erscheint sie hier live.“ Nach `/bg` hängt sich die App automatisch an. |
| *nirgends* | letzte Zeilen aus dem Transkript als grauer Text; Klick öffnet die Leseansicht mit „Fortsetzen“ |

**Subagent-Status**

| Wort | Farbe | Bedeutung |
|---|---|---|
| *läuft* | Blau | `finished` fehlt in `meta.json`, nichts nennt ein Ende, und die Eltern-Session läuft |
| *fertig* | Grau | zu Ende: `"finished": true`, `"stoppedByUser": true` oder die Gegenprobe |
| *unbekannt* | keine, kursiv | Eltern-Session ist weg oder ihr Ort unbekannt, und nichts nennt ein Ende |

Bewusst andere Wörter als die vier Session-Status (Glossar: Subagent-Status).

Ergänzt beim Bau von [Subagents anzeigen](../issues/21-subagents-anzeigen.md):

- *fertig* heißt: Er ist zu Ende, auch nach einem Fehler oder Stopp. Für diese Fälle gibt es kein eigenes Wort.
- **Gegenprobe:** Je Subagent zählt nach Zeitpunkt das Letzte aus den Transkripten der heutigen und früheren IDs. Ein Ende ist `<status>` `completed`, `failed`, `killed` oder `stopped`, oder das Ergebnis `completed` eines Vordergrund-Aufrufs. Ein späterer Start oder ein Fortsetzen hebt es auf.
- Die laufenden Subagents stehen oben, sonst die ältesten zuerst.
- Die Liste der Kachel ist höchstens dreieinhalb Zeilen hoch und scrollt. Viele Subagents ändern weder Größe noch Inhalt des Terminals. Ohne Transkript steht „–“.

### 5.4 Vollbild einer Session

> Korrigiert durch [Felder im Hauptbereich](../../app-rahmen/specs/felder.md).

Klick auf eine Kachel (Ort *App* oder nach dem Anhängen).

- Das Terminal füllt den Hauptbereich; der Explorer bleibt links.
- **Kopfzeile** mit farbigem Statusstreifen:
  - ◀ Raster
  - Titel, Status, Model, Zahl der Subagents
  - kleine farbige **Wechsel-Kästchen** für die anderen Sessions
  - ✎ Umbenennen
  - ■ Beenden; bei beendeten Sessions ▶ Fortsetzen
- **Kein „Schließen“.** ◀ führt zurück ins Raster; die Session bleibt angehängt (Abschnitt 9.4).
- **Esc gehört der Session.** Im Vollbild geht Esc an das Terminal, wie bei `claude` selbst. Zurück führt in v1 nur der Button „◀ Raster“.
- Darunter eine Zeile mit den Subagents und ihrem Status. Sie ist immer da, gleich hoch und scrollt seitlich, sonst änderte sich die Größe aller Terminals.

### 5.5 Datei ansehen

- Klick auf eine Datei zeigt sie im Hauptbereich, mit Name und Pfad. Text lässt sich dort direkt bearbeiten (Abschnitt 8.2), alles andere nur ansehen.
- ◀ Raster oder Esc führt zurück.

### 5.6 Leseansicht

Für Sessions mit Ort *Terminal* oder *nirgends* ([Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md)).

- Verlauf als Chat, Nachrichten beider Seiten als Markdown (wie in der Dateivorschau). Quelle: [Leseansicht rendert Nachrichten als Markdown](../issues/26-leseansicht-rendert-markdown.md).
- Werkzeug-Aufrufe und jeder Subagent als **eingeklappte Zeile** mit Name.
- Live aktualisiert.
- **Kein Eingabefeld.**
- Ort *Terminal*: Knopf „Übernehmen“. Ort *nirgends*: Knopf „Fortsetzen“.

### 5.7 Archiv

Quelle: [Archivierte Sessions in eigener Liste](../issues/22-archivierte-sessions-in-eigener-liste.md).

- **Archivierte Sessions** stehen nicht im Raster. Das gilt auch, wenn sie noch laufen.
- Ein Button **„Archiv“** im Umgebungs-Fenster öffnet eine einfache **Liste ihrer Namen** (kein Raster, keine Kacheln).
- Sie zählen weder in der Zählzeile noch auf der Startseiten-Karte.
- Die App erkennt Archivierung nur. Sie archiviert selbst nicht und holt nichts zurück (Abschnitt 12).
  > ⚠️ **In Kauf genommen:** Braucht dich eine laufende archivierte Session, ist das in der App nicht zu sehen.

## 6. Statusfarben

Quelle: [Benachrichtigungen, wenn eine Session wartet](../issues/05-benachrichtigungen.md).

| Status | Farbe | Zusatz |
|---|---|---|
| *braucht dich* | Orange `#f0a03c` | Rahmen leuchtet, Hintergrund leicht getönt |
| *frei* | Grün `#89d185` | ruhiger Rahmen |
| *läuft* | Blau `#3794ff` | Rahmen pulsiert langsam |
| *beendet* | Grau `#6e7681` | ganze Kachel blasser |

- Rot ist bewusst nicht vergeben. Die Töne folgen den VS-Code-Standardfarben im Darkmode.
- Der Status steht **immer zusätzlich als Wort** da, nie nur als Farbe.
- **Überall dieselben Farben:** Kachelrahmen, Statusstreifen, Wechsel-Kästchen, Zählzeile, Startseiten-Karte.
- **Fremde Sessions** werden genauso eingefärbt.
- **Subagents** bekommen keine Rahmenfarbe, nur ihr Status als Wort.
- **Nur im Fenster:** keine macOS-Mitteilung, keine Dock-Zahl, kein Ton.

## 7. Neue Session

Quelle: [Dialog „Neue Session“](../issues/04-dialog-neue-session.md).

### 7.1 Startart

1. Die App startet `claude --bg` mit den gewählten Schaltern in der Login-Shell.
2. Sie liest die ausgegebene Session-ID.
3. Sie hängt sich mit `claude attach <id>` an.

Damit verhalten sich Trennen und „Beenden“ wie bei übernommenen Sessions. Bewusst in Kauf genommen: Nach dem Schließen des Fensters arbeiten Sessions unbeaufsichtigt weiter, und der Hintergrund-Dienst stoppt untätige Sessions nach etwa einer Stunde.

### 7.2 Schnellstart und Dialog

| Aktion | Wirkung |
|---|---|
| Klick auf „＋ Neue Session“ oder Cmd+N | startet sofort mit den gemerkten Werten |
| Alt+Klick oder Cmd+Shift+N | öffnet den Dialog |

- Der Dialog erscheint als Fenster über dem Raster. Cmd+Enter startet, Esc bricht ab.
- Die neue Session öffnet sich **sofort im aktiven Feld, ohne Anordnung im Vollbild** ([Plan](../../app-rahmen/specs/felder.md), Abschnitt „Öffnen und Ersetzen“, app-rahmen/39): Sie ersetzt das aktive Feld, hat es ungespeicherte Änderungen, fragt es zuerst. Der Dialog lässt die Anordnung stehen. Ihre Kachel steht im Raster an der Stelle, die ihr Status vorgibt (Abschnitt 5.2).

### 7.3 Felder

| # | Feld | Schalter | Werte |
|---|---|---|---|
| 1 | Startordner | (Arbeitsordner) | Suchfeld über die Ordner der Umgebung, wie Cmd+P, nur Ordner. Nichts außerhalb der Umgebung. |
| 2 | Model | `--model` | Standard, `fable`, `opus`, `sonnet`, `haiku` |
| 3 | Effort | `--effort` | Standard, `low`, `medium`, `high`, `xhigh`, `max` |
| 4 | Berechtigungsmodus | `--permission-mode` | Standard, `manual`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions` (unten, rot markiert) |
| 5 | Name | `-n` | optional |
| 6 | Erste Nachricht | `[prompt]` | optional, mehrzeilig |

- `--agent` bietet der Dialog nicht an.
- **„Standard“:** Findet die App in den Claude-Einstellungen (Firma, Benutzer, Projekt, lokal, Umgebungsvariablen) einen Wert, zeigt sie „Standard (Wert)“, sonst nur „Standard“. Bei „Standard“ setzt die App **keinen** Schalter. Das wirklich laufende Model zeigt die Kachel aus dem Transkript.
- **Merken pro Umgebung:** Model, Effort, Berechtigungsmodus und Startordner. `bypassPermissions` wird nie gemerkt. Name und erste Nachricht sind jedes Mal leer. Bei der ersten Session einer Umgebung steht überall „Standard“.

### 7.4 Fehler beim Start

Läuft der Hintergrund-Dienst nicht oder fehlt `claude`, öffnet sich das Vollbild trotzdem: Fehlermeldung im Terminal und Knopf „Erneut versuchen“. Es entsteht **keine Kachel**.

## 8. Datei-Explorer

Quellen: [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md), [Wie verhält sich der Datei-Explorer?](../../dateien/issues/01-datei-explorer.md).

### 8.1 Baum

- Stil wie in VS Code. Kopf „EXPLORER“ mit dem Namen der Umgebung, Lupe für die Suche, Knopf „Alle zuklappen“.
- Ordner auf- und zuklappbar, Ordner vor Dateien, Hilfslinien für die Einrückung, Symbol je Dateityp.
- **Der Baum selbst ist nur zum Lesen:** Er legt nichts an, benennt nichts um und löscht nichts. Text bearbeitet man in der Vorschau (Abschnitt 8.2).
- **Alles sichtbar**, auch `.git`, `.DS_Store` und `node_modules`. `.gitignore` spielt keine Rolle.
- Versteckte Dateien (Name beginnt mit Punkt) sind **blass**.
- **Live:** neue, gelöschte und umbenannte Dateien erscheinen sofort. Keine Markierung für geänderte Dateien.

### 8.2 Vorschau

> Korrigiert durch [Felder im Hauptbereich](../../app-rahmen/specs/felder.md).

| Dateiart | Anzeige |
|---|---|
| Code und Text | mit Syntaxfarben (Shiki), direkt bearbeitbar |
| Markdown | gerendert, Umschalter auf Quelltext; der Quelltext lässt sich bearbeiten |
| Bilder (png, jpg, gif, svg, webp) | als Bild |
| alles andere, auch PDF | „Keine Vorschau“ und Knopf „Im Standardprogramm öffnen“ |
| ab etwa 1 MB | nur der Anfang, Hinweis und Knopf „Im Standardprogramm öffnen“ |

Eine offene Vorschau lädt neu, wenn sich die Datei ändert.

Ergänzt beim Bau von [Datei-Vorschau](../../dateien/issues/03-datei-vorschau.md):

- Die Grenze von 1 MB gilt für Text. Ein Bild lässt sich nicht anreißen; es erscheint bis 20 MB ganz, darüber „Keine Vorschau“.
- Text ist, was sich als UTF-8 ohne Nullbyte lesen lässt; anders Kodiertes hat „Keine Vorschau“. Zeilen über 5000 Zeichen bleiben ohne Farben.
- Dateiinhalte sind nicht vertrauenswürdig. HTML im Markdown erscheint als Text. Bilder im Markdown lädt die App nicht, sie nennt sie nur. Links auf Adressen mit `http(s)` öffnet der Browser, alle anderen tun nichts. Das App-Fenster lässt sich nicht wegnavigieren.
- Ein SVG erscheint nur als Bild, darin läuft kein Skript.
- Ein Verweis auf ein Ziel außerhalb der Umgebung zeigt keinen Inhalt und keinen Knopf zum Öffnen.
- Die App sieht zweimal je Sekunde nach der offenen Datei. So merkt sie auch Ersetzen, Neuanlegen und umgebogene Verweise.

Ergänzt beim Bau von [Textdatei direkt in der Vorschau bearbeiten](../../dateien/issues/11-textdatei-direkt-bearbeiten.md), [Ungespeicherte Änderungen nicht verlieren](../../dateien/issues/12-ungespeicherte-aenderungen-nicht-verlieren.md), [Datei ändert sich außerhalb, während sie offen ist](../../dateien/issues/13-aenderung-von-aussen-waehrend-des-bearbeitens.md) und [Automatisch speichern](../../dateien/issues/14-automatisch-speichern.md):

**Bearbeiten und Speichern**

- Die Vorschau eines Textes ist selbst der Editor, ohne Knopf und ohne Wechsel des Modus. Ein Klick setzt die Schreibmarke. Syntaxfarben und Zeilennummern bleiben beim Tippen. Undo, Redo, Markieren, Kopieren und Einfügen sind die des Systems; die Zeilennummern kommen nicht in die Zwischenablage.
- Bei Markdown bleibt „Gerendert“ die Standardansicht und nur zum Lesen. „Quelltext“ ist bearbeitbar. Ungespeicherte Änderungen gehen beim Umschalten nicht verloren, „Gerendert“ zeigt den ungespeicherten Stand.
- Bearbeitbar ist genau, was die Vorschau ganz als Text erkennt. Nur lesbar bleiben gekürzte große Dateien (Hinweis „… lässt sich nicht bearbeiten“), Dateien ohne Vorschau und Verweise nach außen (jeweils mit ihrem Grund).
- Solange es ungespeicherte Änderungen gibt, steht ein `*` hinter dem Dateinamen. Es verschwindet nach dem Speichern und auch, wenn man die Änderung von Hand rückgängig macht.
- **Cmd+S** (Menü „Datei › Speichern“) speichert die Datei des aktiven Feldes. Eine Session im Vollbild reagiert nicht darauf.
- Geschrieben wird nur eine Datei, deren aufgelöstes Ziel in der Umgebung liegt, mit den Prüfungen des Lesens: kein Verweis nach außen und kein Folgen eines inzwischen umgebogenen Verweises. Fehlt die Datei, legt die App sie an ihrem Pfad neu an, wenn ihr Ordner noch da ist.
- Zeilenende (LF, CRLF), BOM und ein vorhandener oder fehlender abschließender Zeilenumbruch bleiben erhalten. Das Zeilenende der Datei bestimmt der erste Zeilenumbruch; gemischte Zeilenenden werden dabei vereinheitlicht. Die App schreibt höchstens 1 MB.
- Schlägt das Speichern fehl, etwa wegen fehlender Rechte, erscheint eine Meldung. Der `*` bleibt, der Text im Editor auch.
- Die Datei wird an Ort und Stelle überschrieben, nicht ersetzt: Rechte und Verweise bleiben, wie sie sind. Während der Hauptprozess schreibt, liest die Vorschau nicht mit, damit sie keinen halben Stand als Änderung von außen deutet.

**Ungespeicherte Änderungen nicht verlieren**

- Hat eine Datei ungespeicherte Änderungen, fragt die App bei jedem Weg, der sie aus ihrem Feld nimmt, mit **Speichern**, **Verwerfen** und **Abbrechen**: eine andere Datei oder Session in demselben Feld (Explorer, Cmd+P, Session-Wechsel, Kachel, „Neue Session“), Schließen des Feldes (✕), Wechseln oder Schließen der Umgebung, Schließen des Fensters und Cmd+Q. Bei mehreren Dateien einzeln. Ohne ungespeicherte Änderungen fragt die App nie.
- Zurück zum Raster (Cmd/Ctrl+Shift+G, „Alle Sessions“, „◀ Raster“, Esc) fragt nicht, auch keine Canvas: Die Anordnung bleibt mit allen ungespeicherten Änderungen erhalten, solange das Fenster offen ist, und kommt über „Anordnung öffnen“, eine Kachel oder den Explorer zurück (app-rahmen/43, [Plan der Felder](../../app-rahmen/specs/felder.md), „Zurück zum Raster und ungespeicherte Änderungen“).
- Zurück und Vor in der Titelzeile stellen ganze Anordnungen wieder her (app-rahmen/44). Gefragt wird nur, wenn eine Datei mit ungespeicherten Änderungen dabei ihr Feld verlässt, weil der Eintrag sie nicht enthält; „Abbrechen“ lässt Anordnung und Verlauf, wie sie waren. Eine Datei, die auch im Eintrag steht, bleibt in ihrem Feld samt Änderungen. Führt der Schritt zu Raster, Liste oder Board, bleibt die Anordnung behalten wie bei Zurück zum Raster und fragt nicht.
- „Speichern“ speichert und geht dann den Weg. Scheitert das Speichern, bleibt die Datei offen. „Verwerfen“ geht den Weg ohne Schreiben. „Abbrechen“ und Esc im Dialog lassen alles, wie es war.
- Mehrere geänderte Dateien (geteilte Ansicht, mehrere Fenster) fragt die App einzeln, eine nach der anderen. Mit „Abbrechen“ bei einer bleibt alles offen. Gespeichert wird erst, wenn alle entschieden sind.
- Beim Wechseln der Umgebung öffnet sich das neue Fenster, bevor das alte fragt. Bricht man dort ab, bleiben beide offen.
- Zusammenspiel mit der Rückfrage beim Beenden (Abschnitt 9.7): Cmd+Q fragt zuerst nach ungespeicherten Dateien, Fenster für Fenster. Erst wenn alle zugestimmt haben, kommt die Rückfrage zu den laufenden Sessions. Ein „Abbrechen“ in einer der beiden beendet die App nicht.
- Schließt ein anderes Feld, bleibt die Datei in ihrem Feld und behält ihre Änderungen ohne Rückfrage.

**Änderung von außen**

- Ohne `*` erscheint eine Änderung von außen wie bisher von selbst. Schreibmarke und Scrollstand bleiben möglichst stehen.
- Mit `*` überschreibt die App nichts still, weder den Editor noch die Datei. Ein Hinweis „Die Datei wurde außerhalb geändert.“ bietet **Neu laden** (eigene Änderungen verwerfen) und **Meine Fassung behalten**. Nach der zweiten Wahl gilt der Stand der Datei als bekannt: Speichern überschreibt ohne weitere Rückfrage.
- Ändert sich die Datei außerhalb zu genau dem Text im Editor, gibt es nichts zu entscheiden.
- Speichern über einen Stand, der sich seit dem Laden geändert hat, fragt mit **Überschreiben** und **Abbrechen** nach. Die App erkennt das am Inhalt, nicht am Zeitstempel.
- Die eigene Speicherung löst keinen Hinweis aus.
- Wird die Datei gelöscht oder umbenannt: Ohne `*` zeigt die Vorschau wie bisher „Diese Datei gibt es nicht (mehr).“. Mit `*` bleibt der Text im Editor, ein Hinweis nennt das, und Speichern legt die Datei am Pfad neu an.
- Wird die Datei zu etwas, das sich nicht bearbeiten lässt (zu groß, kein UTF-8, ein Verweis nach außen), bleibt der Text im Editor und ein Hinweis nennt das. Speichern fragt dann nach.

**Automatisch speichern**

- Im Menü „Datei › Automatisch speichern“, standardmäßig aus, damit eine laufende Session keine halbfertigen Stände sieht. Der Schalter gilt für die ganze App, nicht je Umgebung, und bleibt über einen Neustart (`settings.json` im Datenordner der App).
- Ist er an, speichert die App eine Sekunde nach der letzten Eingabe, nicht laufend beim Tippen. Der `*` erscheint beim Tippen und verschwindet danach. Cmd+S speichert weiter sofort.
- Beim Verlassen der Datei speichert die App sofort und fragt nicht, auf allen Wegen der Rückfrage oben. Schlägt das automatische Speichern fehl, erscheint eine Meldung und der `*` bleibt. Beim Verlassen kommt dann doch die Rückfrage.
- Hat sich die Datei außerhalb geändert, während es eigene Änderungen gibt, überschreibt das automatische Speichern sie nicht. Es pausiert, bis man im Hinweis gewählt hat; „Meine Fassung behalten“ lässt es danach speichern.

### 8.3 Rechtsklick auf Datei oder Ordner

- „Im Standardprogramm öffnen“
- „Im Finder zeigen“ (Windows später: im Explorer)
- „Pfad kopieren“, relativ zur Umgebung
- „In Session einfügen“ gibt es zusätzlich zum Ziehen aufs Terminal (Abschnitt 8.4)

### 8.4 Datei an eine Session übergeben

> Korrigiert durch [Felder im Hauptbereich](../../app-rahmen/specs/felder.md).

- Datei aus dem Baum auf das Terminal im Vollbild ziehen: Die App fügt `@relativer/pfad` in die Eingabe ein, **ohne abzuschicken**.
- Ziehen auf eine Kachel im Raster gibt es nicht.

Ergänzt beim Bau von [Datei aufs Terminal ziehen](../../dateien/issues/05-datei-aufs-terminal-ziehen.md):

- Eingefügt wird wie beim Einfügen aus der Zwischenablage, mit einem Leerzeichen dahinter. Danach hat das Terminal die Tastatur.
- `@pfad` steht in Anführungszeichen (`@"pfad"`), wenn der Pfad Leerraum enthält oder nicht auf einen ASCII-Buchstaben, eine Ziffer oder `_` endet. Sonst läse `claude` 2.1.326 nur einen Teil. Beginnt der Pfad mit `~` oder `agent-`, steht `./` davor: Sonst meinte er den Home-Ordner oder einen Agenten.
- Ziehen lassen sich Dateien und Ordner und Verweise darauf in der Umgebung, keine Verweise nach außen oder ohne Ziel.

Ergänzt beim Bau von [Ordner aufs Terminal ziehen](../../dateien/issues/07-ordner-aufs-terminal-ziehen.md):

- Bei einem Ordner fügt die App `@ordner/pfad` ein, ohne Schrägstrich am Ende und mit denselben Regeln zu Anführungszeichen und Namen wie bei einer Datei. `claude` 2.1.326 liest einen Ordner über sein aufgelöstes Ziel, ein Schrägstrich ist dafür nicht nötig.
- Ein Ordner lässt sich nur aufs Terminal ziehen. An den Rand des Hauptbereichs gezogen, zeigt die App keine Randzonen und teilt nichts, denn die Vorschau zeigt keine Ordner.

- Dateinamen sind nicht vertrauenswürdig. Mit Steuerzeichen (auch Zeilenumbruch und Escape), Zeilen- oder Absatztrennern oder Zeichen, die die Schreibrichtung drehen, lässt sich eine Datei oder ein Ordner nicht ziehen. Ebenso, wenn `claude` für den Namen keine Schreibweise kennt (`"` zusammen mit der Pflicht zu Anführungszeichen, ein `"` am Anfang, `… (agent)` am Ende) oder auch beziehungsweise nur eine andere Datei läse: `@` nach Leerraum oder nach `。、？！`, Leerraum am Rand des Pfads, ein `#`, ab dem der Rest wegfällt (etwa `C# Notizen.md`). Der Hinweis zur Zeile sagt das. Gefilterte Zeichen ergäben den Pfad einer anderen Datei.
- Beim Ziehen fügt nur ein Zug aus dem Baum desselben Fensters etwas ein, und nur ins Vollbild, solange `claude attach` läuft, also ab seiner ersten Ausgabe.

Ergänzt beim Bau von [Rechtsklick: In Session einfügen](../../dateien/issues/08-rechtsklick-in-session-einfuegen.md):

- Das Rechtsklick-Menü einer Datei oder eines Ordners hat „In Session einfügen“. Es fügt denselben Text ein wie das Ziehen, mit Leerzeichen dahinter und ohne abzuschicken, und gibt dem Terminal die Tastatur. Schreibweise, Anführungszeichen und Namensregeln sind dieselben wie beim Ziehen.
- Ziel ist das bedienbare Terminal im Vollbild, bei geteilter Ansicht das des aktiven Feldes. Ohne ein solches ist der Eintrag ausgegraut: im Raster, bei einer Datei-Vorschau, in der Leseansicht, solange `claude attach` noch nicht läuft und wenn das aktive Feld eine Datei zeigt. Ebenso bei allem, was sich nicht ziehen lässt.
- Das Menü sagt nur, was gewählt wurde: den Pfad. Der Text kommt aus dem Fenster. Ist das Terminal beim Wählen nicht mehr bedienbar, etwa weil das Menü lange offen war, fügt die App nichts ein und meldet nichts.

### 8.5 Suche nach Dateinamen

- Cmd+P (Windows später Strg+P) oder die Lupe.
- Unscharfe Treffer wie in VS Code, über die ganze Umgebung, ohne Ausnahmen.
- Bei gleichen Namen steht der Pfad dabei.
- Enter öffnet die Vorschau; im Baum wird die Datei aufgeklappt, markiert und sichtbar gescrollt.
- Keine Volltextsuche.

Ergänzt beim Bau von [Suche nach Dateinamen](../../dateien/issues/04-suche-nach-dateinamen.md):

- Cmd+P steht im Menü als File → „Datei suchen …“. Es wirkt auch im Vollbild eines Terminals. Über einem Dialog öffnet sich die Suche nicht; Cmd+N und Cmd+Shift+N schließen sie.
- Esc schließt nur die Suche. Danach hat im Vollbild wieder das Terminal die Tastatur, und erst ein weiteres Esc geht an die Session.
- Wie in VS Code zählen Treffer im Namen, zusammenhängende Stücke und Wortanfänge (auch CamelCase) mehr. Durch Leerzeichen getrennte Teile dürfen in beliebiger Reihenfolge stehen. Das gilt auch für die Ordnersuche im Dialog „Neue Session“.
- Der Pfad steht bei einem Treffer, wenn irgendeine weitere Datei der Umgebung genau so heißt, auch wenn sie nicht zur Eingabe passt. Für die Umgebung selbst steht dort `./`.
- Gesucht werden Dateien, keine Ordner. Verweisen auf Ordner folgt die App nicht, auch nicht nach innen: Was in der Umgebung liegt, findet sie an seiner eigenen Stelle. Jeder andere Verweis zählt als Datei, auch einer nach außen oder ohne Ziel; die Vorschau zeigt dann keinen Inhalt.
- Bei jedem Öffnen liest die App die Dateinamen neu. Treffer erscheinen schon währenddessen. Während die Suche offen ist, kommen neue Dateien nicht dazu.
- **Obergrenzen,** jeweils mit Hinweis in der Suche: 1 000 000 Dateien (darüber fehlen die tiefsten) und 100 angezeigte Treffer. Auch Ordner, die sich nicht lesen lassen, meldet die Suche mit ihrer Zahl.
- Im Baum wartet die App höchstens 10 s auf die Ordnerlisten. Scrollt, klickt oder tippt der Nutzer vorher dort, springt der Baum nicht mehr.
- Dateinamen sind nicht vertrauenswürdig. Steuerzeichen, Zeilentrenner und Zeichen, die die Schreibrichtung drehen, erscheinen in den Treffern als „�“.
- Gemessen mit 620 000 Dateien in der Test-App, bei warmem Dateicache: erste Treffer nach etwa 0,06 s, vollständig nach etwa 0,4 s. Die Oberfläche zeichnete dabei ohne Aussetzer, der Hauptprozess antwortete spätestens nach 4 ms.

## 9. Sessions bedienen

Quelle: [Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md), ergänzt durch [Dialog „Neue Session“](../issues/04-dialog-neue-session.md).

### 9.1 Klick auf eine Kachel, je nach Ort

| Ort | Wirkung |
|---|---|
| *App* | springt ins Vollbild der offenen Session; steht sie schon in einem Feld, wird dieses aktiv, sonst ersetzt sie das aktive Feld, ohne Anordnung steht sie im Vollbild (app-rahmen/39, [Plan](../../app-rahmen/specs/felder.md)) |
| *Hintergrund* | springt ins Vollbild, im aktiven Feld wie bei *App*; die App hängt sich beim Öffnen der Umgebung ohnehin an (Abschnitt 5.3). Ist sie noch nicht angehängt, sofort `claude attach <id>`, ohne Zwischendialog |
| *Terminal* | Leseansicht mit Knopf „Übernehmen“, im aktiven Feld wie bei *App* |
| *nirgends* | Leseansicht mit Knopf „Fortsetzen“, im aktiven Feld wie bei *App* |

### 9.2 Übernehmen (Ort *Terminal*)

1. Knopf „Übernehmen“ öffnet einen Hinweis: im anderen Terminal `/bg` tippen oder `←` bei leerer Eingabe drücken. Mit Kopier-Knopf und „Abbrechen“.
2. Sobald der Ort *Hintergrund* meldet, hängt sich die App automatisch mit `claude attach <id>` an.

`/bg` und `←` geben der Session technisch eine neue ID. Für den Nutzer bleibt es dieselbe Session: eine Kachel, und eine offene Leseansicht wechselt ins Vollbild. Ergänzt beim Bau von [Übernehmen](../issues/18-uebernehmen.md).

**Sessions aus der Claude-Desktop-App oder aus VS Code:** nur lesen und nach dem Ende fortsetzen. Kein „Übernehmen“, dafür ein kurzer Hinweis, warum.

### 9.3 Fortsetzen (Ort *nirgends*)

- Die App wählt den Befehl selbst:
  - `claude attach <id>` für eine im Hintergrund gestoppte Session. Daran erkennt sie die App: Sie fehlt in `claude agents --json`, steht aber in `claude agents --json --all` als `kind: background` mit kurzer `id`.
  - sonst `claude --bg --resume <id>` im Arbeitsordner der Session, danach `claude attach <id>`. Geändert beim Bau von [Fortsetzen](../issues/17-fortsetzen.md) (vorher `claude --resume <id>`): So überlebt auch diese Session das Schließen des Fensters (Abschnitt 9.4).
- Läuft die Session beim Prüfen schon im Hintergrund, hängt sich die App nur an. Läuft sie in einem Terminal, bricht sie mit einer Meldung ab.
- Keine Kopie mit `--fork-session` in v1. Startet `claude --bg --resume` trotzdem eine Kopie, weil die Session inzwischen woanders läuft, stoppt und entfernt die App die Kopie und zeigt eine Meldung.

### 9.4 Trennen und Beenden

- **Kein Knopf „Schließen“** ([Was zeigt eine Kachel?](../issues/09-kachel-inhalt.md)). ◀ führt aus dem Vollbild zurück ins Raster, Esc nicht (Abschnitt 5.4); die Session bleibt angehängt.
- **Getrennt wird erst**, wenn das Umgebungs-Fenster schließt oder die App beendet wird. Die App beendet dabei nur ihre eigenen `attach`-Prozesse, ohne Rückfrage; die Sessions laufen im Hintergrund weiter (Ort *Hintergrund*). Hartes Beenden von `attach` lässt die Session laufen ([Messung](../../terminal/issues/02-speicher-beim-anhaengen-messen.md)).
- **Beenden:**
  - Knopf in der Kopfzeile des Vollbilds und im Rechtsklick-Menü jeder Kachel, auch bei Sessions im Hintergrund. Nicht direkt auf der Kachel.
  - Für Hintergrund-Sessions per `claude stop <id>`.
  - Rückfrage nur, wenn der Status *läuft* ist.
  - Bei Ort *Terminal* fehlt der Knopf; im Menü steht ausgegraut „Erst übernehmen, dann beenden“. Bei einer Session aus der Claude-Desktop-App oder aus VS Code steht dort stattdessen, dass man sie dort beendet.
  - Vor `claude stop` trennt die App ihr eigenes `attach` und hängt sich währenddessen nicht neu an, sonst weckte es die Session wieder auf. Scheitert `claude stop`, zeigt die App eine Meldung und hängt sich wieder an. Ergänzt beim Bau von [Beenden](../issues/19-beenden-menue-und-app-beenden.md).
- **Nach dem Beenden** bleibt die Kachel mit Status *beendet* im Raster, an der Stelle, die dieser Status vorgibt (Abschnitt 5.2), und zeigt die Leseansicht mit „Fortsetzen“.

### 9.5 Umbenennen

- ✎ auf der Kachel und in der Kopfzeile des Vollbilds.
- **Technische Wege** ([Wie benennt die App eine Session um?](../issues/07-umbenennen.md)):
  - Agent SDK `renameSession(id, titel, { dir })` hängt eine `custom-title`-Zeile ans Transkript; `listSessions` zeigt sie als `customTitle`. Nur für Sessions, die *nirgends* laufen, sonst schreibt ein zweiter Prozess.
  - In einer laufenden Session schreibt nur sie selbst: `/rename <name>` in ihrem Terminal.
  - Einen CLI-Unterbefehl zum Umbenennen gibt es nicht.
- **Was ✎ je Ort tut** ([Was zeigt eine Kachel?](../issues/09-kachel-inhalt.md)), auf der Kachel und im Vollbild gleich:

| Ort | ✎ |
|---|---|
| *App* | tippt `/rename <name>` in die eigene PTY, bei Status *frei*, *läuft* und *braucht dich* (`/rename` wirkt auch mitten im Turn sofort). Nur wenn das Terminal die leere Eingabe zeigt; eine offene Erlaubnis-Abfrage lehnt ab. Ohne bekannten Status gesperrt mit „Geht, sobald die Session frei ist.“ |
| *nirgends* | SDK `renameSession()` |
| *Terminal* | gesperrt mit „Im Terminal `/rename` tippen.“ Auf der Kachel stehen weder ✎ noch ■ (2026-12-10); das Rechtsklick-Menü nennt den Grund |
| *Hintergrund* | gesperrt, nur kurz bis zum Anhängen. Kein „kurz anhängen und umbenennen“ |

Ergänzt beim Bau von [Umbenennen](../issues/20-umbenennen.md):

- ✎ gibt es auch im Rechtsklick-Menü. Es öffnet einen Dialog. Bei einer Session aus der Claude-Desktop-App oder aus VS Code sagt die Sperre, dass man sie dort umbenennt.
- *frei* allein genügt nicht: Auch mit angefangenem Text, im Shell-Modus oder in der Agent-Ansicht meldet `claude agents --json` die Session als untätig. Die App tippt darum nur, wenn das Terminal die leere Eingabe mit dem Namen dieser Session zeigt, und drückt Enter erst, wenn dort genau der Befehl steht.
- Zeilenumbrüche, Steuerzeichen und unsichtbare Zeichen im Namen werden zu Leerzeichen.
- Auf Wunsch des Nutzers (2026-12-10) auch bei *läuft* und *braucht dich*. Rest-Risiko: Geht genau zwischen dem Blick auf den Bildschirm und dem Tippen eine Erlaubnis-Abfrage auf, landet der Text dort. Dazwischen liegen Millisekunden; ohne leere Eingabe tippt die App nicht.
  > ⚠️ **Offen:** Bei einer gestoppten Hintergrund-Session, deren Namen jemand selbst gesetzt hat, springt der Titel aus `renameSession()` beim Wecken zurück.

### 9.6 Schutz vor zwei Schreibern

1. `--resume` nur, wenn die Session *nirgends* läuft. Der Ort wird direkt vor dem Start noch einmal geprüft. Je Session läuft in der App höchstens ein Fortsetzen.
2. Eine Session im fremden Terminal öffnet die App nur über den Weg mit `/bg`.
3. Jede Session ist in der App höchstens einmal offen; ein zweiter Klick springt zur offenen Session.

### 9.7 App beenden (Cmd+Q)

- Zuerst fragt jedes Fenster mit ungespeicherten Dateien nach (Abschnitt 8.2).
- Mindestens eine Session *läuft*: Rückfrage „N Sessions laufen weiter im Hintergrund.“ mit [Weiterlaufen lassen] [Alle beenden] [Abbrechen].
- Sonst beendet sich die App ohne Rückfrage; die Sessions bleiben im Hintergrund.
- Auf Entscheidung des Nutzers beim Bau von [Beenden](../issues/19-beenden-menue-und-app-beenden.md):
  - **Gezählt** werden Sessions mit *läuft* und Ort *App* oder *Hintergrund* im Raster der gerade offenen Umgebungs-Fenster. Nicht archivierte, nicht die geschlossener Fenster, nie Sessions mit Ort *Terminal*.
  - **„Alle beenden“** stoppt nur diese gezählten. Sessions mit *frei* oder *braucht dich* laufen weiter.
  - Scheitert dabei ein `claude stop`, werden die anderen trotzdem gestoppt. Eine Meldung nennt, was nicht ging, und die App bleibt offen.

## 10. Tastenkürzel

| Kürzel | Wirkung |
|---|---|
| Cmd+N | Neue Session mit gemerkten Werten |
| Cmd+Shift+N | Dialog „Neue Session“ |
| Cmd+Enter / Esc | im Dialog: starten / abbrechen |
| Cmd+P | Suche nach Dateinamen |
| Cmd+S | Datei des aktiven Feldes speichern (Abschnitt 8.2) |
| Cmd+Shift+D / Cmd+Shift+U | aktives Feld rechts / unten teilen (Gehe zu; Windows und Linux Strg+Umschalt statt Cmd+Shift) |
| Cmd+Alt+Pfeil (Windows, Linux: Strg+Alt+Pfeil) | Nachbarfeld in Pfeilrichtung aktiv machen, auch aus einem Terminal |
| Cmd+Shift+W | aktives Feld schließen, mit Rückfrage bei ungespeicherten Änderungen; Cmd+W schließt weiter das Fenster |
| Cmd+Shift+M | aktives Feld vorübergehend vergrößern und zurück |
| Esc | zurück zum Raster (aus der Dateivorschau und der Leseansicht, ohne Rückfrage; ein vergrößertes Feld stellt es zuerst wieder her; Esc schließt nie ein Feld; im Terminal geht Esc an die Session) |
| Cmd+Q | App beenden (Abschnitt 9.7) |

Auf Windows später jeweils Strg statt Cmd, gekapselt im Baustein „Plattform“.

## 11. Vor dem Bau prüfen

Punkte, die die Tickets ausdrücklich an die Spezifikation weitergeben. Sie sind keine offenen Entscheidungen, sondern müssen beim ersten Bauschritt ausprobiert werden.

- **Zweites Terminal:** Kann sich ein zweites Terminal gleichzeitig an eine Session hängen, die in der App offen ist? Nicht dokumentiert ([Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md)).
- **Desktop- und VS-Code-Sessions:** Erscheinen sie in `claude agents --json` als `interactive`? ([Regeln für fremde, laufende Sessions](../issues/03-uebernahme-regeln.md)). **Geklärt** beim Bau von [Übernehmen](../issues/18-uebernehmen.md), dort in den Kommentaren: ja; die echte VS-Code-Erweiterung ist ungeprüft.
- **`claude attach` im Terminal:** Verhält es sich in jeder Hinsicht wie ein direktes `claude` (Scrollen, Größenänderung)? ([Dialog „Neue Session“](../issues/04-dialog-neue-session.md)).
- **Einstellungs-Schlüssel:** Wie heißen die Schlüssel für Model, Effort und Berechtigungsmodus genau, und in welcher Reihenfolge gelten die Quellen? ([Dialog „Neue Session“](../issues/04-dialog-neue-session.md)). **Geklärt** beim Bau von [Dialog „Neue Session“](../issues/15-dialog-neue-session.md), dort in den Kommentaren.
- **Feld `finished` in `meta.json`:** nur an 6 Hintergrund-Subagents beobachtet. Prüfen bei Vordergrund-Subagents, fehlgeschlagenen, gestoppten und fortgesetzten Subagents ([Woran erkennt die App den Status eines Subagents?](../issues/08-subagent-status.md)). **Geklärt** beim Bau von [Subagents anzeigen](../issues/21-subagents-anzeigen.md), dort in den Kommentaren.
- **Umbenennen** ([Wie benennt die App eine Session um?](../issues/07-umbenennen.md)): Überschreibt eine laufende Session einen von außen gesetzten Titel wieder? Läuft `/rename` in einer angehängten Session sofort oder erst nach dem Turn? Testablauf in [research/14-umbenennen.md](../research/session-app/14-umbenennen.md). **Geklärt** beim Bau von [Umbenennen](../issues/20-umbenennen.md), dort in den Kommentaren: ja, spätestens nach dem nächsten Start ihres Prozesses; `/rename` läuft sofort.
- **Stand beim Planen:** `claude` 2.1.326 aus `/opt/homebrew/bin` ([Installation und Start](../../infrastructure/issues/01-installation-und-start.md)).

## 12. Nicht in v1

Übernommen aus dem Abschnitt „Out of scope“ der [Karte](session-app-map.md).

- Benachrichtigungen außerhalb des Fensters (macOS-Mitteilung, Dock-Zahl, Ton).
- Dateien anlegen, umbenennen, löschen und alles außer Text bearbeiten; der Explorer ist zum Ansehen da. Text lässt sich in der Vorschau bearbeiten (Abschnitt 8.2).
- Volltextsuche in Dateien.
- Git-Oberfläche.
- Cloud-Sessions (claude.ai/code).
- Mehrere Benutzer, Verkauf und Verteilung an andere.
- Anzeige von Kosten und Token-Verbrauch.
- Sessions löschen oder archivieren (außerhalb der App Archiviertes erkennt und listet sie, Abschnitt 5.7).
- Sessions außerhalb der geöffneten Umgebung.
- Linux-Unterstützung.
- Live mitschreiben in einer fremden Session, die im Terminal läuft (geht nur über Remote Control). Es bleibt beim Übernehmen nach `/bg`.
- Terminal-App als Oberfläche; zurückgestellt als Idee für später.
- Kopie einer Session mit `--fork-session`.
- Auswahl einer Agent-Definition (`--agent`) im Dialog.
- Windows-Build (nur vorbereitet über den Baustein „Plattform“).
