// Die Akten der Pull Requests im Repository sind lesbar (testarchitektur/100): Skills und App lesen sie, und eine kaputte
// Akte übergingen beide still. Teil der Suite Doku der CI.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as v from 'valibot'
import { expect, it } from 'vitest'
import { parseRecordFile } from '../../../scripts/lib/pr-record.mjs'

const folder = join(process.cwd(), '.minimap', 'pull-requests')
const stages = ['ideation', 'design', 'refinement', 'in-development', 'in-review']
const Meta = v.object({
  id: v.string(),
  title: v.pipe(v.string(), v.minLength(1)),
  branch: v.pipe(v.string(), v.minLength(1)),
  stage: v.nullable(v.picklist(stages))
})

/** Was an der Akte nicht stimmt, sonst leer. */
function problem(name: string, text: string): string {
  try {
    const meta = v.safeParse(Meta, parseRecordFile(text)?.meta)
    if (!meta.success)
      return `${name}: ${meta.issues.map((issue) => `${v.getDotPath(issue) ?? 'Frontmatter'}: ${issue.message}`).join('; ')}`
    return `${meta.output.id}.md` === name ? '' : `${name}: Die ID ${meta.output.id} passt nicht zum Dateinamen`
  } catch (error) {
    return `${name}: ${String(error)}`
  }
}

it('jede Akte hat lesbares Frontmatter mit ID wie der Dateiname, Titel, Branch und bekannter Stufe', () => {
  const files = readdirSync(folder).filter((name) => name.endsWith('.md'))
  expect(files.length).toBeGreaterThan(0)
  expect(files.map((name) => problem(name, readFileSync(join(folder, name), 'utf8'))).filter(Boolean)).toEqual([])
})

it('meldet fehlendes und kaputtes Frontmatter, eine fremde ID und eine unbekannte Stufe', () => {
  const record = (stage: string) =>
    `---\nschema_version: 3\nid: "pr-a"\ntitle: "A"\nbranch: "a"\nstage: "${stage}"\n---\n`
  expect(problem('pr-a.md', record('design'))).toBe('')
  expect(problem('pr-b.md', record('design'))).toContain('passt nicht zum Dateinamen')
  expect(problem('pr-a.md', record('fertig'))).toContain('stage')
  expect(problem('pr-a.md', '# Ohne Frontmatter')).toContain('pr-a.md')
  expect(problem('pr-a.md', '---\nid: "offen\n---\n')).toContain('pr-a.md')
})
