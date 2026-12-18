import { it, expect } from 'vitest'
import { memoryFiles } from '@tests/fakes/memory-files'
import { absolutePath } from '@src/shared/brands'
import { projectEvents } from '@src/main/workflows'
import { detects } from '@src/shared/workflows/triggers'

const ticket = { kind: 'ticket', path: '.scratch/abc/issues/01-plan.md' } as const
const feature = { kind: 'feature', path: '.scratch/abc/spec.md' } as const
const git = { head: async () => ({ stdout: 'abc\n', stderr: '', exitCode: 0 }) }
const source = (entries: Record<string, string>) => projectEvents(absolutePath('/a'), memoryFiles(entries), git)
it('berücksichtigt den Wechsel auf bereit für Agenten und nicht jede neue Zeile', async () => {
  const ready = await source({ [ticket.path]: '# Text\n**Status:** ready-for-agent' }).read(ticket)
  expect(ready).toBe('ready')
  expect(await source({ [ticket.path]: '---\nstatus: needs-info\n---\n# Text' }).read(ticket)).toBe('other')
  expect(detects('ticket', 'other', 'ready')).toBe(true)
  expect(detects('ticket', 'ready', 'ready')).toBe(false)
  expect(detects('ticket', 'ready', 'other')).toBe(false)
})
it('meldet ein Feature nur beim ersten Erscheinen der Spezifikation', async () => {
  expect(await source({}).read(feature)).toBe('missing')
  expect(await source({ [feature.path]: 'Text' }).read(feature)).toBe('exists')
  expect(detects('feature', 'missing', 'exists')).toBe(true)
  expect(detects('feature', 'exists', 'exists')).toBe(false)
})
it('beobachtet den Git-Stand und die Identität einer Datei ohne ihren Inhalt zu übernehmen', async () => {
  const read = source({ 'docs/a.md': 'private' })
  expect(await read.read({ kind: 'git' })).toBe('abc')
  const stamp = await read.read({ kind: 'file', path: 'docs/a.md' })
  expect(stamp).toBeTruthy()
  expect(stamp).not.toContain('private')
  expect(await read.read({ kind: 'file', path: '../private' })).toBeUndefined()
})
