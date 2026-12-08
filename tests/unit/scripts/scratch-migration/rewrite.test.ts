// Hält fest, wie rewrite.mjs Links umschreibt (codebase-quality/16): Das Skript läuft in einem
// Ordner mit einer kleinen Zuordnung, wie nach move.mjs.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { AREAS } from '../../../../scripts/scratch-migration/areas.mjs'

const FEATURES = ['session-app', 'architektur', 'windows-terminal', 'i18n', 'feinschliff', 'nachlauf', 'html-vorschau', 'herkunft', 'markdown-breite', 'git-branch', 'ai-workflow', 'git-clone']
const script = resolve(import.meta.dirname, '../../../../scripts/scratch-migration/rewrite.mjs')
let folder: string

function write(path: string, text: string): void {
  mkdirSync(dirname(join(folder, path)), { recursive: true })
  writeFileSync(join(folder, path), text)
}
const read = (path: string): string => readFileSync(join(folder, path), 'utf8')

const ticket = [
  '# 01: Erstes',
  '',
  '- [02](02-zweites.md) und [#2](02-zweites.md#teil)',
  '- [Selbst](01-erstes.md), [Spec](../spec.md), [Bild](../assets/bild.png)',
  '- [Web](https://example.org), [Anker](#oben), [Weg](../fehlt.md), [Notiz](../../../notiz.md)',
  '- [Wurzel](.scratch/session-app/issues/02-zweites.md), [Ordner](../issues/)',
  ''
].join('\n')

const note = [
  'Siehe [T](.scratch/session-app/issues/02-zweites.md), [X](fehlt.md) und [Spec](.scratch/session-app/spec.md#ziel).',
  ''
].join('\n')

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-rewrite-'))
  const tickets = [
    ['oldPath', 'newPath', 'area', 'newNumber'],
    ['.scratch/session-app/issues/01-erstes.md', '.scratch/sessions/issues/01-erstes.md', 'sessions', '01'],
    ['.scratch/session-app/issues/02-zweites.md', '.scratch/terminal/issues/05-zweites.md', 'terminal', '05']
  ]
  const files = [
    ['oldPath', 'newPath'],
    ...FEATURES.map((feature) => [`.scratch/${feature}/spec.md`, `.scratch/sessions/specs/${feature}.md`]),
    ['.scratch/session-app/assets/bild.png', '.scratch/sessions/assets/session-app/bild.png']
  ]
  write('docs/agents/scratch-migration/tickets.tsv', tickets.map((row) => row.join('\t')).join('\n') + '\n')
  write('docs/agents/scratch-migration/files.tsv', files.map((row) => row.join('\t')).join('\n') + '\n')
  for (const feature of FEATURES) write(`.scratch/sessions/specs/${feature}.md`, `---\ntitle: "${feature}"\n---\n`)
  write('.scratch/sessions/issues/01-erstes.md', ticket)
  write('.scratch/terminal/issues/05-zweites.md', '# 02: Zweites\n\nZurück zu [01](01-erstes.md).\n')
  write('notiz.md', note)
  // Jeder Bereich bekommt eine spec.md.
  for (const area of Object.keys(AREAS)) mkdirSync(join(folder, '.scratch', area), { recursive: true })
  execFileSync(process.execPath, [script], { cwd: folder, stdio: 'pipe' })
})

afterAll(() => rmSync(folder, { recursive: true, force: true }))

it('schreibt Links in verschobenen Tickets auf die neuen Ziele um', () => {
  expect(read('.scratch/sessions/issues/01-erstes.md')).toBe(
    [
      '# 01: Erstes',
      '',
      '**Früher:** `session-app/01`',
      '',
      '- [terminal/05](../../terminal/issues/05-zweites.md) und [#terminal/05](../../terminal/issues/05-zweites.md#teil)',
      '- [Selbst](01-erstes.md), [Spec](../specs/session-app.md), [Bild](../assets/session-app/bild.png)',
      '- [Web](https://example.org), [Anker](#oben), [Weg](../fehlt.md), [Notiz](../../../notiz.md)',
      '- [Wurzel](.scratch/terminal/issues/05-zweites.md), [Ordner](./)',
      ''
    ].join('\n')
  )
  expect(read('.scratch/terminal/issues/05-zweites.md')).toBe(
    '# 05: Zweites\n\n**Früher:** `session-app/02`\n\nZurück zu [sessions/01](../../sessions/issues/01-erstes.md).\n'
  )
})

it('schreibt Links außerhalb von .scratch relativ zur Datei um', () => {
  expect(read('notiz.md')).toBe(
    'Siehe [T](.scratch/terminal/issues/05-zweites.md), [X](fehlt.md) und [Spec](.scratch/sessions/specs/session-app.md#ziel).\n'
  )
})
