// `npm run kit:build`: schreibt die Vorlage des Projekt-Kits (geteilte-domaene/10, ADR 0055).
import { writeFile } from 'node:fs/promises'
import { bundleProjectKit, KIT_TEMPLATE } from '../project-kit/bundle.mjs'

await writeFile(KIT_TEMPLATE, (await bundleProjectKit()).code)
