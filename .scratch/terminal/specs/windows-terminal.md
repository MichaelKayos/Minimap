---
title: "Terminal unter Windows: so glatt wie unter macOS"
description: "Das Terminal unter Windows soll sich beim Start und im Wechsel mehrerer Sessions so glatt anfühlen wie unter macOS."
---

# Terminal unter Windows: so glatt wie unter macOS

Stand: 3. Dezember 2026. Grundlage: [research.md](windows-terminal-research.md). Tickets: [issues/](../issues/).

## 1. Ziel

Eine Session in Minimap zu starten und mit mehreren Sessions zu arbeiten, fühlt sich unter Windows sauber und nahtlos an. Die Ansicht baut sich schrittweise auf, sieht von Anfang an wie ein Terminal aus und sagt jederzeit, was gerade passiert.

**Nicht-Ziele**

- Kein Wechsel von Electron, xterm.js oder node-pty (ADR 0001). Ausnahme seit 4. Dezember 2026: node-pty 1.2 Beta wegen des gemeinsamen PTY-Helfers (ADR 0006).
- Keine Fehler in Claude Code selbst beheben (zu häufiges Neuzeichnen, zweites ConPTY im Hintergrund-Dienst).
- Kein Installationspaket, keine Signatur. Das bleibt Phase 6 im [Architektur-Plan](../../../docs/review/spec.md).

**Darf nicht passieren**

- Die Terminal-Integration unter macOS ändert sich: PTY, Tastatur, Aussehen, Zeiten. **Ausnahme:** node-pty `1.2.0-beta.19` (ADR 0006) gilt auch unter macOS. Was die Beta dort ändert, hat niemand auf einem Mac geprüft (Ticket 10). Dazu kommen die Start-Ansicht (E-1) und die Auflösung von `claude` über die Login-Shell (ADR 0007, Architektur-Plan); beides ist nicht Teil dieses Plans, trifft aber macOS.
- Eine neue Abhängigkeit kommt dazu, ohne dass eine Messung sie begründet.

## 2. Befund in Kürze

| Wo es hakt | Ursache | Ticket |
|---|---|---|
| Start einer Session wirkt zäh und springt | rund 10 s von Klick bis ruhigem Bild, fast alles in Claude Code. Die App wechselt dabei dreimal die Ansicht: Start-Seite, „Terminal wird verbunden …“, „Attaching…“, mehrfach neu gezeichnetes Bild | 06 |
| Flackern, Reste beim Neuzeichnen | Das in Windows eingebaute ConPTY sortiert Ausgabe um, verschluckt Abfragen und zeichnet bei jeder Größenänderung alles neu | 02 |
| Strg+V fügt nichts ein, Umschalt+Enter schickt ab | xterm.js macht aus Strg+V ein Steuerzeichen. Kein eigener Handler für Windows | 04 |
| Ruckeln beim Ziehen am Fensterrand | jede Zwischengröße geht an die PTY, Claude Code zeichnet jedes Mal neu | 05 |
| Öffnen einer Umgebung mit vielen Sessions | alle werden zugleich angehängt, je Terminal ein eigener Hilfsprozess, Ausgabe ohne Bündeln und Bremse | 07, 08 |
| Fremde Terminal-Kennung, Schwarz-Weiß | `TERM_PROGRAM`, `WT_SESSION`, `VSCODE_*` und `NO_COLOR` aus der startenden Shell erreichen `claude` | 03 |
| Unscharfe Kacheln, Zeichen mit falscher Breite | noch nicht gemessen | 09 |

## 3. Ansatz

Drei Wege standen zur Wahl.

| Weg | Was | Urteil |
|---|---|---|
| **A: Die vorhandenen Bausteine richtig einstellen** | mitgeliefertes ConPTY, Tastatur-Handler, Größe beruhigen, Start-Ansicht, gestaffelt anhängen, ein PTY-Prozess | **gewählt** |
| B: Unterbau tauschen | eigener Zeichner wie herdr (libghostty) oder Betas von xterm.js 7 und node-pty 1.2 | zu groß, träfe macOS, ADR 0001. Ein Teil kam doch: node-pty 1.2 Beta, siehe unten |
| C: Kein `claude attach`, Oberfläche selbst zeichnen | Session über Agent SDK oder Transkript darstellen | andere App, verliert das echte Terminal |

Weg A ist der von VS Code: dieselben Bausteine, dieselben Stellschrauben. Was VS Code und herdr unabhängig voneinander tun (eigenes ConPTY, ein PTY-Prozess, Strg+V selbst einfügen), ist erprobt.

Nachtrag 4. Dezember 2026: Aus Weg B kam ein Stück dazu. node-pty 1.1.0 stürzte im gemeinsamen PTY-Helfer (Ticket 08) ab, wenn mehrere Terminals zugleich endeten. Die App nimmt darum `1.2.0-beta.19` (ADR 0006, ADR 0008). xterm.js bleibt bei 6.

## 4. Die Grenze zu macOS

Alles Neue hängt an der Plattform. Die Regel gilt für jedes Ticket.

- Im Hauptprozess: nur `windows-pty*.ts`, `adapters/platform/win32*.ts` oder ein neues Feld in `HostPlatform` (`ports/host-platform.ts`). Beim Schreiben dieses Plans hießen die Dateien noch `platform/windows.ts` und `Platform`; Architektur 16 hat sie aufgeteilt.
- In der Oberfläche: nur über `window.minimap.host.id === 'win32'`, gebündelt in einer Datei je Thema (wie `terminal-look.ts`).
- Geteilte Dateien (`terminals.ts`, `TerminalPane.vue`, der Store) bekommen Werte, keine Verzweigungen. Der Wert für macOS ist das heutige Verhalten.
- Je Ticket ein Unit-Test, der die Werte für macOS festhält.
- **Einzige Ausnahme:** die Start-Ansicht (Ticket 06). Sie ist Oberfläche, kein Terminal, und gilt für beide Systeme, siehe E-1.

Prüfen lässt sich macOS aus der Windows-Session nicht. Ticket 10 ist darum für einen Menschen. Bis dahin belegen nur Unit-Tests, dass die Werte für macOS gleich geblieben sind.

## 5. Tickets und Reihenfolge

| Nr. | Ticket | Größe | Hängt an |
|---|---|---|---|
| 01 | Messlatte: Zeiten und Rohdaten aufzeichnen | S | – |
| 02 | Das mitgelieferte ConPTY verwenden | S | 01 |
| 03 | Umgebung für `claude` bereinigen | S | – |
| 04 | Einfügen, Kopieren und Umschalt+Enter | M | – |
| 05 | Größe: richtig anhängen, ruhig ändern | M | 01 |
| 06 | Start-Ansicht aus einem Guss | M bis L | – |
| 07 | Sessions gestaffelt anhängen | S | 01 |
| 08 | Ein PTY-Prozess für alle, mit Bündeln und Bremse (gebaut: ein Prozess und Bündeln; Bremse nach Messung nicht nötig, Feinschliff 08) | L | 01, 02 |
| 09 | Schrift und Kacheln bei 125 % und 150 % | S bis M | 01 |
| 10 | Abnahme auf beiden Systemen | S | alle |

```mermaid
flowchart LR
  T01[01 Messlatte] --> T02[02 ConPTY]
  T01 --> T05[05 Größe]
  T01 --> T07[07 Staffeln]
  T01 --> T09[09 Schrift, Kacheln]
  T02 --> T08[08 Ein PTY-Prozess]
  T03[03 Umgebung]
  T04[04 Tastatur]
  T06[06 Start-Ansicht]
  T02 & T03 & T04 & T05 & T06 & T07 & T08 & T09 --> T10[10 Abnahme]
```

**Empfohlene Folge:** 01, dann 02, 03 und 04 (klein, sofort spürbar), dann 06 (der sichtbarste Gewinn), dann 05 und 07, zuletzt 08 und 09. 03, 04 und 06 hängen an nichts und können sofort beginnen.

## 6. Zielwerte

Gemessen mit der Aufzeichnung aus Ticket 01 auf Maschine 1. „Heute“ füllt Ticket 01.

| Messgröße | Heute | Ziel | Nachher (Paket, 4. Dezember 2026, `terminal/17`) |
|---|---|---|---|
| Klick auf „Neue Session“ bis die Session-Ansicht steht | nicht gemessen (Oberfläche, Ticket 06) | unter 100 ms | erreicht: 19 Starts, Mittel 21 ms, schlechtester 43 ms |
| Wechsel der Ansicht zwischen Klick und fertigem Terminal | drei (Start-Seite, „Terminal wird verbunden …“, „Attaching…“) | keiner: ein Rahmen, der sich füllt | erreicht: ein Rahmen (E2E und Messung); Bild nach 1,7 bis 2,4 s bei laufendem Dienst, 5,5 bis 7,3 s kalt |
| Start der PTY bis zur ersten Ausgabe (späteres Anhängen) | 550 bis 670 ms in der App (davon Helfer und ConPTY 480 bis 600 ms), 80 ms im Skript | unter 300 ms, nie die 3 s Wartezeit auf DA1 | **verfehlt:** Median 348 bis 365 ms, Mittel 534 bis 622 ms, schlechtester 7,3 s. ConPTY selbst braucht nur noch 19 bis 34 ms (Median); den Rest braucht `claude attach` bis zur ersten Ausgabe (gleich lang wie `claude agents` bis zur ersten Zeile, Median 313 ms). Die Ausreißer fallen in die Zeit, in der der Rechner keinen Speicher mehr zusagen konnte (siehe unten). Keine 3 s Wartezeit auf DA1 mehr |
| Größenänderungen an die PTY je Ziehen am Fensterrand | 5 bis 8 je Sekunde und Terminal | höchstens eine je 100 ms, eine am Ende | erreicht: 10 s ziehen (288 Schritte über `setBounds`), je Terminal eine Änderung mitten im Ziehen und eine am Ende |
| Größenänderung direkt nach dem Anhängen | nicht gemessen | keine | erreicht: keine, bei sieben Mal Öffnen mit zehn Sessions |
| Hauptprozess beim Öffnen einer Umgebung mit zehn Sessions | fünf Sessions: p99 im Median 35 ms, schlimmste Sekunde 257 ms | 99 % der Schleifen unter 50 ms | **verfehlt:** 86 von 107 Sekunden mit p99 unter 50 ms (80 %), schlimmste Sekunde 1007 ms. Grund: Mit zehn Sessions und den übrigen Claude-Prozessen war der Zusagespeicher dieses Rechners (8 GB) erschöpft (919 MB frei von 22 GB); zur selben Zeit stürzten `claude`-Prozesse ab (0xC0000409) und einmal scheiterte das Anlegen eines Workers (`EINVAL`). Die Messung in `terminal/09` ohne diesen Engpass ergab 100 % |
| Hilfsprozesse für Terminals | einer je Session, je rund 60 MB (36 MB privat) | einer, nicht einer je Session | erreicht: ein Hilfsprozess „Minimap ConPTY“ für alle, 75 bis 138 MB (165 bis 215 MB privat) bei sieben Terminals. Dazu je Terminal ein `OpenConsole.exe` (ConPTY selbst, rund 12 MB) und ein `claude attach` (rund 80 MB) |

Die 2,4 s von `claude --bg` und der Aufbau beim ersten Anhängen liegen in Claude Code. Minimap macht sie nicht kürzer, nur erträglich.

## 7. Verhältnis zum Architektur-Plan

| Dort | Hier |
|---|---|
| 0.0, Ticket `terminal/03` (Farben) | bleibt dort. Ursache belegt (`NO_COLOR` aus der startenden Shell, Maschine 2), Abhilfe in Ticket 03. Offen: der Farbfall der E2E unter macOS und der Vergleich mit Windows Terminal auf Maschine 2 |
| 6.1, D2 (Kopieren, Einfügen, Markieren) | Ticket 04 erledigt es, bis auf die deutsche Tastatur (braucht einen Menschen). In 6.1 abhaken |
| 7.1 (Bündeln und bremsen), 7.3 (PTYs in eigenem Prozess) | Ticket 08 zieht für Windows den eigenen Prozess und das Bündeln vor (Feinschliff 08). Die Bremse ist nicht gebaut: Gemessen gab es keine Aufgabe über 50 ms und keine wachsende Schlange. macOS bleibt, bis 7.1 dort dran ist |
| 2.2 (Umgebung an einer Stelle) | Ticket 03 ändert nur `claudeEnvironment` unter Windows (heute `adapters/platform/win32.ts`). Unter macOS gilt seit 2.2 ADR 0007: `claude` einmal über die Login-Shell auflösen |

## 8. Entscheidungen

| Nr. | Frage | Vorschlag |
|---|---|---|
| E-1 | Gilt die neue Start-Ansicht (Ticket 06) auch unter macOS? | **Entschieden (Nutzer, 3. Dezember 2026): Ja, beide Systeme.** Sie ist Oberfläche, nicht Terminal. Unter macOS sind die Schritte nur schneller durch |
| E-2 | node-pty 1.1.0 behalten oder Beta 1.2 (ConPTY 1.25, mehrere Windows-Korrekturen)? | **Entschieden (4. Dezember 2026): Beta `1.2.0-beta.19`, genau festgelegt** ([ADR 0006](../../../docs/adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md)). Der Vorschlag war, 1.1.0 zu behalten, bis Ticket 02 oder 08 an einem bekannten Fehler hängt. Das trat ein: 1.1.0 stürzte im gemeinsamen Helfer ab (Ticket 08). Die Beta gilt auch unter macOS, dort nicht geprüft |
| E-3 | Eigene Schrift mitliefern? | **Entschieden (4. Dezember 2026): Cascadia Mono, nur unter Windows** ([ADR 0004](../../../docs/adr/0004-cascadia-mono-unter-windows-mitliefern.md)), nach der Messung in Ticket 09 |
| E-4 | Umschalt+Enter: welche Folge? | **Entschieden (4. Dezember 2026): `\n`**, die erste der drei Folgen, die in `claude attach` eine neue Zeile ergab (Ticket 04, unter „Comments“) |

E-1 hat der Nutzer entschieden. E-2 bis E-4 waren Vorschläge dieses Plans und sind beim Umsetzen entschieden worden. Zum Zeichner (Ticket 09) gibt es eine eigene Entscheidung: [ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md), Terminals unter Windows ohne WebGL.

## 9. Nicht Teil dieses Plans

- Der Bildschirm im Hauptprozess (`@xterm/headless`, Architektur-Plan 7.2).
- Ein Wechsel auf die Betas von xterm.js (Kitty-Tastatur, win32-input-mode).
- Kacheln als Standbild.

WebGL stand hier zuerst als „nur wenn Ticket 09 es zeigt“. Ticket 09 hat es gezeigt: Unter Windows zeichnen alle Terminals ohne WebGL, im DOM ([ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md)). Unter macOS bleibt WebGL.
