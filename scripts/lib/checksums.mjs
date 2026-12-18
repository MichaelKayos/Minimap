// Prüfsummen der Pakete (release-workflow/02) im Format von `sha256sum`, damit
// Nutzer sie mit `sha256sum -c SHA256SUMS.txt` nachrechnen können.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SUMS = 'SHA256SUMS.txt'

/** Je Datei eine Zeile `<hex>  <Name>`, nach Namen sortiert, ohne die Datei der Prüfsummen selbst. */
export function checksumLines(entries) {
  return entries
    .filter(({ name }) => name !== SUMS)
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .map(({ name, hash }) => `${hash}  ${name}\n`)
    .join('')
}

/** Schreibt `<dir>/SHA256SUMS.txt` über alle Dateien in `dir` (ohne Unterordner) und gibt den Inhalt zurück. */
export function writeChecksums(dir) {
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== SUMS)
    .map(({ name }) => ({
      name,
      hash: createHash('sha256')
        .update(readFileSync(join(dir, name)))
        .digest('hex')
    }))
  const text = checksumLines(entries)
  writeFileSync(join(dir, SUMS), text)
  return text
}
