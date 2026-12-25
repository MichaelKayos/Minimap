// Bündelt das Projekt-Kit zu einer lesbaren Datei ohne Abhängigkeiten (geteilte-domaene/10, ADR 0055). Die Vorlage liegt
// im Repository und in der gepackten App; tests/unit/scripts/project-kit.test.ts prüft, dass sie zum Quelltext passt.
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { rolldown } from 'rolldown'
import { KIT_FILE, KIT_VERSION, kitHeadLine } from '../../src/shared/project-kit/head.ts'

/**
 * Der Ort der Vorlage. Die Endung `.txt`, weil sie hier Daten ist: Kein Prüfer dieses Repositorys liest sie als Quelltext,
 * und niemand startet sie an diesem Ort (sie nähme `packages/` für das Projekt).
 */
export const KIT_TEMPLATE = 'packages/project-kit/kit.mjs.txt'

const ABOUT = `/* eslint-disable */
//
// Fragt dieses Projekt ohne Minimap ab: node ${KIT_FILE} hilfe
// Liest nur. Schreibt nichts, startet nichts, öffnet keine Verbindung. Braucht Node ab Version 20, sonst nichts.
// Von Minimap erzeugt; eine Änderung von Hand passt nicht mehr zur Prüfsumme.`

const toLf = (text) => text.replaceAll('\r\n', '\n')

/** Name und Ordner je Paket, aus dem ein Modul stammt, nach Namen sortiert. */
function packagesOf(modules) {
  const found = new Map()
  for (const id of modules) {
    const [folder, name] = /^.*\/node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id) ?? []
    if (folder && name) found.set(name, folder)
  }
  return [...found].sort(([a], [b]) => (a < b ? -1 : 1))
}

/** Der Lizenztext eines Ordners; ohne ihn bricht der Bau ab, denn er gehört in jede Kopie. */
async function licenseIn(folder) {
  const file = (await readdir(folder)).find((name) => /^licen[sc]e(\.(md|txt))?$/i.test(name))
  if (!file) throw new Error(`Ohne Lizenztext: ${folder}`)
  return toLf(await readFile(join(folder, file), 'utf8')).trim()
}

const commented = (text) => text.split('\n').map((line) => `// ${line}`.trimEnd())

/** Minimaps Lizenz und die der gebündelten Pakete, als Kommentar. */
async function licenses(modules) {
  const parts = [{ title: 'Minimap', text: await licenseIn('.') }]
  for (const [name, folder] of packagesOf(modules)) {
    const { version } = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
    parts.push({ title: `${name} ${version}`, text: await licenseIn(folder) })
  }
  return parts.flatMap(({ title, text }) => ['//', `// Lizenz: ${title}`, '//', ...commented(text)]).join('\n')
}

/** Der Text der Vorlage und die Module, aus denen ihr Code stammt (Pfade mit `/`). */
export async function bundleProjectKit() {
  const bundle = await rolldown({
    input: 'scripts/package/project-kit-entry.ts',
    platform: 'node',
    // Sonst steht vor jedem Modul sein Pfad: im Worktree ein anderer als in der CI, und er verriete den Baurechner.
    experimental: { attachDebugInfo: 'none' }
  })
  try {
    const { output } = await bundle.generate({ format: 'esm', codeSplitting: false, minify: false })
    const [chunk] = output
    const modules = Object.keys(chunk.modules).map((id) => id.replaceAll('\\', '/'))
    const content = `${ABOUT}\n${await licenses(modules)}\n\n${chunk.code.trimEnd()}\n`
    const checksum = createHash('sha256').update(content).digest('hex')
    return { code: `${kitHeadLine(KIT_VERSION, checksum)}\n${content}`, modules }
  } finally {
    await bundle.close()
  }
}
