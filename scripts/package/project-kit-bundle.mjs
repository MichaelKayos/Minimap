// `npm run kit:build`: schreibt die Vorlage des Projekt-Kits (geteilte-domaene/10, ADR 0055). `npm run kit:check` schreibt
// nichts und endet mit 1, wenn sie nicht mehr zum Quelltext passt (infrastructure/48, Teil von `check:push`).
import { readFile, writeFile } from 'node:fs/promises'
import { bundleProjectKit, KIT_TEMPLATE } from '../project-kit/bundle.mjs'

const { code } = await bundleProjectKit()
if (!process.argv.includes('--pruefen')) await writeFile(KIT_TEMPLATE, code)
else if ((await readFile(KIT_TEMPLATE, 'utf8').catch(() => undefined)) === code)
  console.log(`${KIT_TEMPLATE} ist aktuell.`)
else {
  console.error(`${KIT_TEMPLATE} passt nicht mehr zum Quelltext. Neu bauen und mit committen: npm run kit:build`)
  process.exitCode = 1
}
