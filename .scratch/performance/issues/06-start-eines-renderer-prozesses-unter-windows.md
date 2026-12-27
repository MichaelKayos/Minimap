---
stage: build
description: "Warum braucht ein neues Fenster unter Windows etwa 1,5 s, bevor seine Seite geparst ist, und lässt sich das senken?"
---

# 06: Start eines Renderer-Prozesses unter Windows untersuchen

**Früher:** `codebase-quality/60`

**Type:** research

**Status:** ready-for-human

## Abnahmekriterien

- [ ] Gemessen, wie lange ein neues `BrowserWindow` mit leerer Seite bis `dom-ready` braucht: unter Windows auf diesem Rechner ohne andere Last, in CI unter Windows und unter macOS. Je mindestens zweimal, mit vermerkter Last.
- [ ] Geprüft, was davon abhängt, und die Werte unter `## Comments` notiert: `sandbox: false` (nur zum Vergleich), eine Ausnahme im Virenscanner für `electron.exe` und den Testordner (nur wenn der Nutzer sie selbst einrichtet), Schalter von Chromium für einen vorgewärmten Renderer-Prozess, die Einstellungen der App aus `src/main/app/compose.ts`.
- [ ] Bekannt ist, ob Nutzer beim Öffnen einer Umgebung oder der Startseite dieselbe Wartezeit haben, und ob sich ohne Abstriche an der Sicherheit etwas daran ändern lässt.
- [ ] Umsetzbare Ergebnisse stehen als Tickets in `codebase-quality` oder im passenden Bereich.

## Comments

Aus Ticket testing/100 (Messung vom 2026-12-08, Electron 45.5.0, Windows 11). Eine leere `data:`-Seite ohne Preload braucht bis `dom-ready` 1,5 bis 1,6 s, auch in reinem Electron ohne Playwright und ohne die App (unter Last bis 2,2 s). Die Seite der App im selben Fenster neu geladen braucht etwa 0,1 s. Bündel und Preload der App kosten nur 0,15 bis 0,3 s mehr. Versteckte Fenster und `v8CacheOptions: 'bypassHeatCheck'` ändern nichts Messbares. Der Navigation Timing nach vergehen die 1,5 s vor `domInteractive`, also vor dem ersten Skript der Seite.

Auffällig: Die Zeit steigt unter Last kaum (leere Seite neu geladen: 1463 bis 1476 ms mit einer Suite parallel). Das sieht eher nach Warten aus als nach Rechnen. Über `webContents.getOSProcessId()` geprüft: Die leere `data:`-Seite bekommt bei jedem Laden einen neuen Prozess, die Seite der App behält ihn beim Neuladen.

Das Skript der Gegenprobe ohne Playwright, gestartet mit `node_modules/electron/dist/electron.exe main.cjs --user-data-dir=<leerer Ordner> <Pfad zu out-e2e/renderer/index.html> <Pfad zu out-e2e/preload/index.cjs>` nach `npm run build:e2e`. Die Fehler „No handler registered“ sind erwartet, weil der Hauptprozess der App fehlt:

```js
// Reines Electron ohne Playwright: wie lange braucht ein neues Fenster bis dom-ready?
const { app, BrowserWindow } = require('electron')
const html = process.argv.find((a) => a.endsWith('index.html'))
const preload = process.argv.find((a) => a.endsWith('index.cjs'))

function open(variant, reuse) {
  return new Promise((done) => {
    const t0 = Date.now()
    const web = { sandbox: true, contextIsolation: true, nodeIntegration: false }
    if (variant.preload) web.preload = preload
    const w = reuse ?? new BrowserWindow({ width: 1000, height: 700, backgroundColor: '#111419', webPreferences: web })
    w.webContents.once('dom-ready', () => done({ w, ms: Date.now() - t0 }))
    if (variant.page) w.loadFile(html)
    else w.loadURL('data:text/html,<p>leer</p>')
  })
}

app.whenReady().then(async () => {
  const keep = new BrowserWindow({ show: false })
  await keep.loadURL('data:text/html,<p>halten</p>')
  const out = []
  for (let round = 0; round < 3; round++) {
    for (const v of [{ name: 'leer' }, { name: 'app', preload: true, page: true }]) {
      const { w, ms } = await open(v)
      out.push(`${v.name.padEnd(24)} neu: ${ms} ms`)
      const pid = w.webContents.getOSProcessId()
      const again = await open(v, w)
      out.push(`${v.name.padEnd(24)} im selben Fenster neu geladen: ${again.ms} ms pid ${pid}->${w.webContents.getOSProcessId()}`)
      w.destroy()
    }
  }
  console.log(out.join('\n'))
  app.quit()
})
```

Ersparnis für die E2E-Suite: Halbiert sich die Zeit, spart das heute etwa 1,5 s je Fall (zwei neue Fenster je Fall). Nach Ticket testarchitektur/51 bleibt dort wenig, für Nutzer aber jedes Öffnen eines Fensters.

- 2026-12-12, Messung unter Windows x64, fünf wechselnde Runden mit versteckten BrowserWindows, Sandbox und Kontextisolierung aktiv. Der erneute Aufruf der App-Datei behielt die Renderer-PID und brauchte bis `dom-ready` im Median 144 ms. Das neue Fenster brauchte 45.142 ms. Bei der leeren data-URL wechselte die PID auch beim erneuten Aufruf (Median neu 49.140 ms, erneut 6.364 ms). Extrem belasteter Rechner mit mehreren laufenden Testreihen, daher nur als Lastfall verwertbar. Ein vorzeitig abgebrochener Versuch ist separat im lokalen Protokoll erkennbar, ausgewertet sind nur die fünf vollständigen Runden. Prüfungen ohne Nebenlast, in CI und unter macOS fehlen. Keine System- oder Sicherheitsoptionen geändert. Die Ergebnisse begründen das Wiederverwenden vorhandener Testfenster. Messhülle und Rohdaten lokal unter `artifacts/next/renderer.cjs` und `renderer.jsonl`.

- 2026-12-13, Wiederholung unter Windows x64, fünf Runden mit aktiver Sandbox und Kontextisolierung. Bis `dom-ready` brauchte eine leere data-URL im neuen Fenster im Median 2.348 ms und beim erneuten Laden 2.316 ms, jeweils mit neuer Renderer-PID. Bei der App-Datei waren es 2.801 ms neu und 77 ms beim erneuten Laden, jeweils bei gleichem Prozess im Paar. Der isolierte Messaufbau registriert keine App-IPC-Handler, misst also nur `dom-ready`, nicht die nutzbare App. Rechner mit Nebenlast. Keine Ausnahmen für Virenprüfung oder Sandbox. Rohdaten lokal in `artifacts/waves/renderer.jsonl`. Die unbelastete Messung, macOS und CI bleiben offen.
