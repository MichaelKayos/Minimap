// Startet fallow (toter Code, Duplikate, Komplexität) nur berichtend:
// Befunde ändern den Exit-Code nicht, ein Fehler im Werkzeug oder in .fallowrc.jsonc schon.
//
// fallow beendet sich mit 0 (keine Befunde), 1 (Befunde) oder 2 (Fehler, etwa eine kaputte
// Konfiguration). Eine Shell-Verknüpfung wie `|| true` gäbe es unter cmd.exe nicht, und sie
// würde auch Fehler verschlucken. Darum dieses kleine Skript. Wird fallow blockierend
// (Ticket 06), entfällt es: `fallow` ohne dieses Skript beendet sich bei Befunden mit 1.
//
// `npm run quality`; weitere Argumente gehen an fallow durch, etwa `npm run quality -- --format markdown`.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'

const bin = createRequire(import.meta.url).resolve('fallow/bin/fallow')

function run(args, stdio) {
  const result = spawnSync(process.execPath, [bin, ...args], { stdio })
  if (result.error) {
    console.error(`fallow konnte nicht gestartet werden: ${result.error.message}`)
    process.exit(2)
  }
  // Ein Abbruch durch Signal hat keinen Status; das ist ein Fehler, kein Befund.
  if (result.status === null) process.exit(2)
  return result.status
}

// Der npm-Starter von fallow endet auch mit 1, wenn das Binärpaket der Plattform fehlt oder
// seine Signatur nicht stimmt. Das sähe aus wie ein Befund. Darum erst prüfen, ob fallow läuft.
if (run(['--version'], ['ignore', 'ignore', 'inherit']) !== 0) {
  console.error('fallow ist nicht lauffähig (siehe Meldung oben); `npm ci` erneut ausführen.')
  process.exit(2)
}

const status = run(process.argv.slice(2), 'inherit')
if (status === 1) {
  // fallow schreibt am Ende „Failed: …“; der Schritt gilt trotzdem als bestanden.
  // Auf stderr, damit umgeleitete Ausgabe (etwa --format markdown > datei) sauber bleibt.
  console.error('\nfallow läuft nur berichtend (codebase-quality/03): Befunde lassen den Lauf nicht scheitern.')
  process.exit(0)
}
process.exit(status)
