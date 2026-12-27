/**
 * Das Typenpaket `@minimap/extension-api` als Kopie im Gerüst (erweiterungen/13): Es ist nicht auf npm, darum legt
 * `scaffold_extension` es unter `vendor/extension-api/` in den Ordner der Erweiterung, und die `package.json` der
 * Vorlage nennt es mit `file:./vendor/extension-api`. Die Kopie braucht kein Repository: `index.d.ts` zeigt statt auf
 * `src/shared/` auf die erzeugten Deklarationen unter `types/` (`scripts/lib/extension-api-types.mjs`); fremd ist nur
 * `valibot`, als Peer-Abhängigkeit im Paket (npm installiert sie mit). Gebaut wird ohne die Kopie: Das Bündel importiert das Paket, Minimap stellt es
 * bereit (Q14).
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'

/** Wohin die Kopie im Ordner der Erweiterung kommt. */
const VENDOR = 'vendor/extension-api'

const ownPackage = v.looseObject({ name: v.string(), version: v.string() })

async function filesUnder(root: string, at: string): Promise<string[]> {
  const entries = await readdir(join(root, at), { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = `${at}/${entry.name}`
      if (entry.isDirectory()) return filesUnder(root, path)
      return Promise.resolve(entry.isFile() ? [path] : [])
    })
  )
  return nested.flat()
}

/** Die Dateien der Kopie (Pfad im Ordner der Erweiterung → Text); `undefined`, wenn das Paket nicht vollständig ist. */
export async function vendoredPackage(packageRoot: string): Promise<{ file: string; text: string }[] | undefined> {
  try {
    const read = v.safeParse(ownPackage, JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8')))
    if (!read.success) return undefined
    const { files: _files, ...manifest } = read.output
    const index = (await readFile(join(packageRoot, 'index.d.ts'), 'utf8')).replaceAll(
      "'../../src/shared/",
      "'./types/shared/"
    )
    const types = await filesUnder(packageRoot, 'types')
    const copied = await Promise.all(
      ['index.js', ...types].map(async (file) => ({ file, text: await readFile(join(packageRoot, file), 'utf8') }))
    )
    return [
      { file: 'package.json', text: `${JSON.stringify(manifest, null, 2)}\n` },
      { file: 'index.d.ts', text: index },
      ...copied
    ].map(({ file, text }) => ({ file: `${VENDOR}/${file}`, text }))
  } catch {
    return undefined
  }
}
