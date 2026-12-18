---
stage: verify
---
# 51: Dauerlast messen: Ausgabe schneller, als das Terminal malt

**What to build:** Dauerlast messen: Ausgabe schneller, als das Terminal malt.

**Type:** research

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.5, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.1; Review 5.5, 8.1; terminal/21. **Was:** Mit `scripts/measure/` ein Programm, das dauernd ausgibt: Speicher des Hauptprozesses und der Oberfläche, Verzögerung der Eingabe, verworfene Daten. Ergebnis für `terminal/21` und `terminal/20`. Baut nichts.

## Abnahmekriterien

- [x] Messwerte für eine und für zehn Sessions im Ticket, mit dem Vorschlag: keine Bremse (und der Satz dazu im Port), oder Bestätigung je Stoß mit Obergrenze je PTY.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, Messung (Agent, Paket 5.5). **Änderung:** neues Skript `scripts/measure/measure-load.mjs`, kein Produktcode. Es baut die Kette der App nach: node-pty (`yes` mit farbigen Zeilen, oder mit Rate) → `outputBatcher` (5 ms, wie `unixPty`) → `webContents.send` → xterm.js 6 in einem sichtbaren Fenster, je Session ein Terminal, `terminal.write(data)` ohne Fluss wie in `TerminalPane.vue`. Je Sekunde: RSS des Hauptprozesses, Arbeitssatz der Oberfläche, Verzögerung des Hauptprozesses, Verzögerung der Eingabe (Ping vom Hauptprozess durch die Warteschlange der Oberfläche und zurück), Bytes gesendet/empfangen/von xterm verarbeitet; am Ende Aufholzeit und verworfene Bytes. Aufruf: `xvfb-run -a npx electron scripts/measure/measure-load.mjs <Sessions ≤10> <Sekunden> [MB/s je Session]`. (Fußangel: Electron startet mit Top-Level-`await` im ESM-Hauptprozess `ready` nie; das Skript nutzt `main()`.)
  - **Umgebung:** Linux (Ubuntu, Kernel 7.0), Xvfb, `--disable-gpu`, also xterm mit dem DOM-Renderer, nicht WebGL; 7,7 GB RAM, zwei weitere Agenten liefen. Last (`uptime`, 1/5/15 min) vor den Reihen: 1 Session ungebremst 3,13 2,60 2,36; 1 Session 20 MB/s 2,34 2,43 2,30; 10 Sessions 2 MB/s 3,22 2,65 2,38; 10 Sessions 5 MB/s 3,42 2,71 2,40; 10 Sessions ungebremst 3,59 2,77 2,43 (danach 5,38). Je Reihe ein Lauf, 5 bis 8 s; die Werte streuen, sie zeigen Größenordnungen.
  - **Messwerte** (Oberfläche = Arbeitssatz aller Renderer-Prozesse, Spitze; Ping = Spitze des p95 je Sekunde):

    | Reihe | gesendet | von xterm verarbeitet | verworfen | Rückstand Spitze | Aufholzeit | Haupt-RSS | Oberfläche | Ping | Loop Haupt |
    |---|---|---|---|---|---|---|---|---|---|
    | 1 Session, 5 MB/s | 39 MB | 39 MB | 0 | 0 | 0,5 s | 171 MB | 236 MB | 7 ms | 7 ms |
    | 1 Session, 20 MB/s | 158 MB | 158 MB | 0 | 0 | 0,5 s | 188 MB | 261 MB | 21 ms | 5 ms |
    | 1 Session, ungebremst (~100 MB/s) | 796 MB | 261 MB | 536 MB (1058 Meldungen „discard“) | 584 MB | 3,5 s | 224 MB | 541 MB | 34 ms | 3 ms |
    | 10 Sessions, je 2 MB/s (20 gesamt) | 161 MB | 161 MB | 0 | 0,4 MB | 0,5 s | 177 MB | 435 MB | 189 ms | 4 ms |
    | 10 Sessions, je 5 MB/s (50 gesamt) | 451 MB | 451 MB | 0 | 100 MB | 2,7 s | 199 MB | 658 MB | 223 ms | 4 ms |
    | 10 Sessions, ungebremst | 653 MB | 616 MB | 36 MB (603 Meldungen) | 500 MB | 14 s | 240 MB | 1055 MB | 233 ms | 3 ms |

  - **Befunde:** (1) Die Ausgabe ist die Grenze der Oberfläche, nicht des Hauptprozesses: Dessen Schleife hängt nie mehr als 7 ms, sein Speicher bleibt unter 240 MB, auch bei rund 100 MB/s. (2) xterm hat bei dieser Maschine und diesem Renderer rund 25 MB/s Durchsatz (alle Terminals zusammen, ein Renderer-Thread). Darüber wächst die Warteschlange von xterm ohne Grenze (`write` ohne Rückruf), bis xterm bei 50 MB je Terminal Daten verwirft und „write data discarded, use flow control to avoid losing data“ meldet; der Bildschirm zeigt dann Lücken im Strom (kaputte Escape-Folgen sind möglich). (3) Der Speicher der Oberfläche wächst mit dem Rückstand (10 Sessions ungebremst: über 1 GB in 5 s). (4) Die Eingabe bleibt flüssig, solange die Oberfläche mithält (unter 10 ms bei 1 Session); bei 10 Sessions mit zusammen 20 MB/s und mehr liegt der Ping bei 190 bis 230 ms, weil die Eingabe hinter den Stücken der zehn Terminals in der Schlange steht. (5) Die Stufe `outputBatcher` verwirft nichts; zwischen Hauptprozess und Oberfläche gingen in keiner Reihe mehr als 20 MB Rückstand auf.
  - **Einordnung:** Claude Code malt keinen Dauerstrom von 20 MB/s; die Reihen ohne Bremse sind eine Obergrenze (z. B. `cat` einer großen Datei im Terminal). Echte `claude attach` wurden nicht gemessen (Last der Maschine, Kosten).
  - **Stand des Kriteriums „Messwerte für eine und für zehn Sessions mit Vorschlag“:** Messwerte für 1 und 10 Sessions stehen oben (nicht abgehakt). **Vorschlag** (entscheidet der Mensch nach der Welle): Eine Bestätigung je Stoß ist nicht nötig, um den Speicher des Hauptprozesses zu schützen; der ist nicht betroffen. Schutzbedürftig ist die Oberfläche (Speicher, Eingabeverzögerung, Verwerfen ab 50 MB). Die Messung stützt daher „keine Bremse im Port, aber Fluss in der Oberfläche“ nur, wenn man bereit ist, `terminal.write(data, callback)` mit Bestätigung je Stoß (`terminal:ack`) und einer Obergrenze je PTY (z. B. 5 MB unbestätigt, dann `pause()` der PTY) zu bauen; die Kosten (ein Rückkanal je Terminal, `pause`/`resume` im Port, den es heute nicht gibt) sind der Preis für „kein Verlust, kein Speicherwachstum“. Wer den Dauerstrom für Claude Code nicht als Fall sieht, kann ohne Bremse bleiben und im Port den Satz festhalten: „Der Port bremst nicht; bei mehr als rund 25 MB/s verwirft xterm.“ Zwischen beiden Wegen entscheidet, ob Ausgabe über 25 MB/s (Binärdatei im Terminal, `cat` einer Logdatei) ein Fall sein soll, den man ernst nimmt.
  - **Nicht geprüft:** macOS und Windows (ConPTY und Helfer fügen einen Weg hinzu), WebGL-Renderer (schneller als DOM, verschiebt die 25 MB/s nach oben), ein Fenster im Hintergrund oder verdeckte Kacheln (`backgroundThrottling` aus), echtes `claude attach`, Läufe länger als 8 s, mehrere Wiederholungen je Reihe. `npm run check` nicht gelaufen (nur eine neue `.mjs` unter `scripts/`; `oxfmt` und `oxlint` für die Datei sauber).
- 2026-12-10, Koordinator, Abschluss Welle 5: Messwerte stehen, aber der Vorschlag legt sich nicht fest und der Satz im Port fehlt: Entscheidung Bremse ja/nein beim Menschen. Spalte bleibt.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: keine Bremse für die Terminal-Ausgabe. Der Satz dazu im Port (`src/main/ports/pty.ts`) kommt vom Koordinator; danach ist das Kriterium erfüllt und das Ticket geht in die Prüfspalte.
- 2026-12-10, Koordinator: Satz im Port `src/main/ports/pty.ts` an `onData` (b45b420d): Der Port bremst nicht, über rund 25 MB/s verwirft xterm.js. Kriterium erfüllt, in die Prüfspalte.
