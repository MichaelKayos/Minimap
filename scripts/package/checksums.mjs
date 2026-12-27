// Schreibt die Prüfsummen aller Pakete eines Ordners (release-workflow/02).
// Der letzte Job des Workflows ruft es über den gesammelten Paketen auf.
//
// `node scripts/package/checksums.mjs <Ordner>` schreibt `<Ordner>/SHA256SUMS.txt`.
import { statSync } from 'node:fs'
import { writeChecksums } from '../lib/checksums.mjs'

const dir = process.argv[2]
if (!dir || !statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
  console.error(`Prüfsummen: Ordner fehlt oder ist keiner: ${dir ?? '(keine Angabe)'}`)
  process.exit(1)
}
const text = writeChecksums(dir)
if (!text) {
  console.error(`Prüfsummen: In ${dir} liegt kein Paket.`)
  process.exit(1)
}
process.stdout.write(text)
