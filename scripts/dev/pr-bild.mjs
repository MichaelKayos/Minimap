// Legt ein Bild für die Beschreibung eines Pull Requests ab und gibt die Markdown-Zeile dafür aus:
//   npm run pr:bild -- <bild> --id <id des PRs> --alt "<was zu sehen ist>"
// Die Adresse ist sofort öffentlich, wenn das Repository es ist: nur Bilder mit Beispieldaten. Ablageort und Grenzen
// stehen in scripts/lib/pr-image.mjs, der Weg zum Bild in docs/howto/bild-im-pull-request.md.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { publishImage } from '../lib/pr-image.mjs'

/** @type {import('../lib/pr-image.mjs').Git} */
function git(args, input) {
  const result = spawnSync('git', args, { input, encoding: 'utf8', windowsHide: true })
  return { ok: result.status === 0, out: (result.stdout ?? '').trim(), err: (result.stderr ?? '').trim() }
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { id: { type: 'string' }, alt: { type: 'string' } }
})
const file = positionals[0]
const result =
  file && existsSync(file)
    ? publishImage(git, { file, data: readFileSync(file), ...values })
    : { ok: /** @type {const} */ (false), message: 'Aufruf: npm run pr:bild -- <bild> --id <id> --alt "<text>"' }
if (result.ok) console.log(result.markdown)
else {
  console.error(result.message)
  process.exitCode = 1
}
