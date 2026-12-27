/**
 * Eigenschaften des Import-Plans mit zufälliger Frontmatter: Kein Eingang
 * wirft, jede Datei hat genau einen Ausgang, die Zähler ergeben die Zahl der
 * Dateien, Nummern und Ordner sind eindeutig. Fester `seed` wie in
 * testarchitektur/76: Jeder Lauf prüft dieselben Fälle.
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { planImport } from '@src/shared/workflow/import/plan'
import { importOutcomes } from '@src/shared/workflow/import/plan-model'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'
import { labels } from './files.testutil'

const params = { seed: 59, numRuns: 200 }

const names = ['A', 'B', 'C', 'Ä', 'Notizen', 'notizen', 'E 1', '???']
const name = fc.constantFrom(...names)
/** Text innerhalb einer Zeile, auch mit fremden Zeichen. */
const inline = fc.string({ unit: 'binary', maxLength: 12 }).map((text) => text.replace(/[\r\n\u2028\u2029]/g, ' '))

const line = fc.oneof(
  fc
    .constantFrom('Epic', 'Feature', 'PBI', 'UserStory', 'Bug', 'Domain Card', '[PBI]', '{ a: 1 }', '')
    .map((type) => `type: ${type}`),
  name.map((one) => `parent: "[[${one}]]"`),
  name.map((one) => `parent: [[${one}]]`),
  name.map((one) => `parent: ${one}`),
  name.map((one) => `parent: "[[x/${one}#A|B]]"`),
  fc.constantFrom('New', 'Done', 'Removed', '""', '', '[a, b]').map((status) => `status: ${status}`),
  fc.constantFrom('1', '2', '-3', 'x', '1e400', '').map((order) => `order: ${order}`),
  name.map((one) => `title: ${one}`),
  fc.constantFrom(
    'pbl-id: 007',
    'id: 12',
    'id:',
    'tags:\n  - a\n  - b',
    'a: &x 1\nb: *x',
    'parent: [[',
    'type: PBI\ntype: Bug'
  ),
  fc.tuple(fc.stringMatching(/^[a-z_-]{1,8}$/), inline).map(([key, value]) => `${key}: ${value}`)
)

const file = fc.record({
  folder: fc.constantFrom('', 'a/', 'b/c/'),
  name,
  head: fc.option(fc.array(line, { maxLength: 6 }), { nil: undefined }),
  body: inline
})

const files = fc.array(file, { minLength: 1, maxLength: 25 }).map((list) =>
  list.map(({ folder, name, head, body }, index) => ({
    path: `${folder}${name}-${index % 3 === 0 ? 'x' : index}.md`.replace(/-x\.md$/, '.md'),
    text: head === undefined ? body : ['---', ...head, '---', body].join('\n')
  }))
)

const existing = fc.record({
  featureFolders: fc.array(fc.constantFrom('a', 'feature', 'ohne-feature', 'notizen'), { maxLength: 3 }),
  epics: fc.array(fc.constantFrom({ id: 'a', title: 'A' }, { id: 'epic', title: 'X' }), { maxLength: 2 }),
  importedFrom: fc.array(fc.constantFrom('A.md', 'a/B.md', 'b/c/C.md'), { maxLength: 2 })
})

describe('Import-Plan mit zufälliger Frontmatter', () => {
  it('wirft nie; jede Datei hat einen Ausgang, die Zähler ergeben die Zahl der Dateien', async () => {
    await fc.assert(
      fc.property(files, existing, (input, before) => {
        const mapping = defaultImportMapping(surveyImport(input))
        const result = planImport({ files: input, mapping, existing: before, labels })
        if ('reason' in result) return expect.unreachable(result.reason)
        expect(result.outcomes).toHaveLength(input.length)
        expect(Object.keys(result.counts).sort()).toEqual([...importOutcomes].sort())
        expect(Object.values(result.counts).reduce((a, b) => a + b, 0)).toBe(input.length)
        // Jede Datei, die nicht wegfällt, steht genau einmal im Plan: als Quelle eines Epics, Features oder Tickets.
        const planned = [
          ...result.epics.flatMap(({ sourcePaths }) => sourcePaths),
          ...result.features.flatMap(({ sourcePath, tickets }) => [
            ...(sourcePath === undefined ? [] : [sourcePath]),
            ...tickets.map((ticket) => ticket.sourcePath)
          ])
        ]
        const dropped = new Set(['skipped', 'invalid-frontmatter', 'already-imported'])
        const kept = result.outcomes.filter(({ outcome }) => !dropped.has(outcome))
        expect(planned.sort()).toEqual(kept.map(({ path }) => path).sort())
      }),
      params
    )
  })

  it('Ordner, Epic-IDs und Ticketnummern sind eindeutig; „Teil von“ zeigt auf ein Ticket desselben Features', async () => {
    await fc.assert(
      fc.property(files, existing, (input, before) => {
        const mapping = defaultImportMapping(surveyImport(input))
        const result = planImport({ files: input, mapping, existing: before, labels })
        if ('reason' in result) return expect.unreachable(result.reason)
        const folders = result.features.map(({ folder }) => folder)
        expect(new Set(folders).size).toBe(folders.length)
        for (const folder of folders) expect(before.featureFolders).not.toContain(folder)
        const ids = result.epics.map(({ id }) => id)
        expect(new Set(ids).size).toBe(ids.length)
        for (const feature of result.features) {
          const numbers = feature.tickets.map(({ number }) => number)
          expect(numbers).toEqual(numbers.map((_, index) => String(index + 1).padStart(2, '0')))
          for (const { partOf, number } of feature.tickets) {
            if (partOf) {
              expect(numbers).toContain(partOf)
              expect(partOf).not.toBe(number)
            }
          }
          if (feature.epic) expect(ids).toContain(feature.epic)
        }
      }),
      params
    )
  })
})
