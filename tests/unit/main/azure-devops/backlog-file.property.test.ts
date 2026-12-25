/** Was ein Abruf schreibt, liest er auch wieder: Der Kopf bleibt unter der Grenze, gleich wie lang die Felder sind (azure-devops/03). */
import * as fc from 'fast-check'
import { expect, it } from 'vitest'
import { sha256OfText as sha256 } from '@src/main/adapters/node-hash'
import { backlogText, readBacklogFile } from '@src/main/azure-devops/backlog-file'
import { createFieldMarkdown } from '@src/main/azure-devops/markdown-text'
import { splitHead } from '@src/shared/frontmatter'

/** Stücke, die im Kopf am meisten wachsen: Masken, Anführungszeichen, `\`, mehrere Einheiten je Zeichen. */
const parts = [
  '[',
  '<',
  ']',
  '\\',
  '\\[',
  '"',
  "'",
  ': ',
  ' #',
  '://',
  'www.',
  '&lt;',
  '\u{1F600}',
  'ä',
  'x',
  '東',
  ' '
]
const longText = fc
  .tuple(fc.array(fc.constantFrom(...parts), { minLength: 1, maxLength: 6 }), fc.integer({ min: 1, max: 4_000 }))
  .map(([some, times]) => some.join('').repeat(times))
const project = fc.constantFrom('Nordlicht App', '東'.repeat(64), 'ä'.repeat(64), '-'.repeat(64))

it('mit Feldern jeder Länge bleibt die Datei zuzuordnen und unverändert', async () => {
  const markdown = createFieldMarkdown()
  const longest = '['.repeat(4_000) + '://'
  await fc.assert(
    fc.property(fc.array(longText, { minLength: 7, maxLength: 7 }), project, (texts, name) => {
      const [title = '', type = '', state = '', category, assigned, iteration, area] = texts
      const connection = { organization: 'n'.repeat(50), project: name }
      const id = 2 ** 31 - 1
      const item = { id, revision: id, parent: id, title, type, state, assigned, iteration, area, texts: {} }
      const file = backlogText(item, category, connection, { sha256, markdown })
      expect(splitHead(file)?.yaml.length).toBeLessThanOrEqual(8_192)
      expect(readBacklogFile(file, sha256)).toMatchObject({ item: { id, edited: false }, connection })
    }),
    { seed: 7, numRuns: 60, examples: [[Array.from({ length: 7 }, () => longest), '東'.repeat(64)]] }
  )
})
