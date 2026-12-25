// npm run ueberblick [-- neu [--seit <Datum|Ref>] | neu --woche <Jahr-Wnn> | entscheidungen | kurz | pruefen] [--json]
// Wo steht das Projekt, was ist neu, was wartet auf den Nutzer (projektkarte/10, 11)? Liest nur.
// Exit 0, 1 bei Fehlern in docs/ueberblick/ oder ohne Git, 2 bei falschem Aufruf.
// Die Module der App importieren ohne Endung; darum bündelt rolldown den Befehl wie `workflows`.
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundleProgram } from '../lib/node-sea.mjs'

const folder = mkdtempSync(join(tmpdir(), 'minimap-ueberblick-'))
try {
  const program = join(folder, 'ueberblick.cjs')
  await bundleProgram(join(import.meta.dirname, '../ueberblick/befehl.ts'), program)
  const { ueberblick } = createRequire(import.meta.url)(program)
  const { out, err, exitCode } = await ueberblick(process.argv.slice(2), realpathSync(process.cwd()))
  if (out) console.log(out)
  if (err) console.error(err)
  process.exitCode = exitCode
} finally {
  rmSync(folder, { recursive: true, force: true })
}
