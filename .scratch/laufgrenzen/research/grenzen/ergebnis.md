# EXP-01: Zählskript für die Autopilot-Läufe

Zu [laufgrenzen/01](../../issues/01-grenzen-je-ebene.md). Am 2026-12-19 gab es `%APPDATA%\Minimap\autopilot-runs.json` auf dem Rechner der Recherche nicht; gezählt wurde nichts. Die Definitionen von EXP-01 und EXP-09 (lokal unter `docs/research/feature-research/agent-harness/`) lagen auf diesem Rechner nicht vor; maßgeblich war der Wortlaut des Tickets.

Freigabe des Nutzers: Das Skript liest nur `result`, `start`, `end` und `ticket` und gibt nur diese Zahlen aus: Läufe gesamt, Läufe mit `end - start` über 60 Minuten, je Ergebniswort, *hängengeblieben* getrennt, Läufe ohne Ende. Wörter außerhalb von `RUN_OUTCOMES` zählen unter „andere“, damit kein Text aus der Datei ausgegeben wird. Aufbau der Datei: `src/shared/autopilot/runs.ts`, `src/main/autopilot/runs-store.ts` (ein Schlüssel je Ordner mit einer Liste von Läufen, daneben `version`).

Geprüft am 2026-12-19 gegen eine erfundene Datei mit vier Läufen und gegen eine fehlende Datei, nicht gegen echte Daten.

Aufruf (Git Bash, Windows): `node zaehlen.mjs "$APPDATA/Minimap/autopilot-runs.json"`; das Skript außerhalb des Repos ablegen.

```js
// zaehlen.mjs: liest nur result, start, end, ticket; gibt nur Zahlen aus.
import { readFileSync } from 'node:fs'
const KNOWN = ['running', 'in-review', 'check-red', 'needs-you', 'stuck', 'prepare-failed', 'start-failed', 'limit-stopped']
let data
try { data = JSON.parse(readFileSync(process.argv[2], 'utf8')) } catch { console.log('Datei fehlt oder ist kein JSON'); process.exit(0) }
const runs = []
for (const [key, list] of Object.entries(data ?? {})) {
  if (key === 'version' || !Array.isArray(list)) continue
  for (const r of list) runs.push({ result: r?.result, start: r?.start, end: r?.end, ticket: r?.ticket })
}
const closed = runs.filter((r) => typeof r.start === 'number' && typeof r.end === 'number')
const jeErgebnis = { andere: 0 }
for (const r of runs) {
  const k = KNOWN.includes(r.result) ? r.result : 'andere'
  jeErgebnis[k] = (jeErgebnis[k] ?? 0) + 1
}
console.log({
  laeufe: runs.length,
  ueber60Minuten: closed.filter((r) => r.end - r.start > 60 * 60_000).length,
  ohneEnde: runs.length - closed.length,
  haengengeblieben: jeErgebnis.stuck ?? 0,
  jeErgebnis
})
```

Grenzen der Zahl: höchstens 50 Läufe je Ordner, `end` ist der Zeitpunkt der Beobachtung (03, „Was fehlt“). Für das 90. Perzentil aus 03 bräuchte es zusätzlich Dauern; das deckt die Freigabe nicht und braucht eine neue.
