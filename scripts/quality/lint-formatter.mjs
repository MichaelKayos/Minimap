// ESLint-Formatter für `npm run lint` (codebase-quality/89): druckt wie `stylish` und schreibt nebenbei die Dateien
// mit einer `max-lines`-Warnung nach reports/eslint-max-lines.json. `npm run quality` liest sie für den Deckel,
// so läuft ESLint nur einmal (ein zweiter Lauf kostet über eine Minute).
import { mkdirSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { maxLinesFiles } from '../lib/max-lines-ceiling.mjs'

const out = new URL('../../reports/eslint-max-lines.json', import.meta.url)

export default async function format(results, data) {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const files = maxLinesFiles(results).map((f) => relative(root, f).replaceAll('\\', '/'))
  mkdirSync(new URL('./', out), { recursive: true })
  writeFileSync(out, JSON.stringify({ files }, null, 2))
  const stylish = await new ESLint().loadFormatter('stylish')
  return stylish.format(results, data)
}
