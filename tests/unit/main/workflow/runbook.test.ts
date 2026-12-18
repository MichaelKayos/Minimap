import { expect, it } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { runbookFor } from '@src/main/workflow/runbook'
const path = '.scratch/a/issues/07-ticket.md'
const file = '.scratch/a/issues/runbooks/07.json'
const step = {
  id: crypto.randomUUID(),
  type: 'manual' as const,
  name: 'Abgleichen',
  reference: '',
  environment: '',
  command: '',
  details: '',
  status: 'done' as const
}
function setup(initial: Record<string, string> = {}) {
  const files = memoryFiles({
    [path]: '# Ticket\n**Status:** resolved',
    '.scratch/a/issues/runbooks/08.json': '{}',
    ...initial
  })
  files.makeFolder = async () => 'exists'
  const open = (ticket = path) => runbookFor(files, {}, absolutePath('/a'), '.scratch', ticket)
  return { open, files }
}
it('erstellt ein Runbook neben dem geschlossenen Ticket und schützt es vor konkurrierenden Änderungen', async () => {
  const { open, files } = setup()
  const book = await open()
  const first = await book.read()
  expect(first).toMatchObject({ steps: [] })
  if ('reason' in first) return
  const written = await book.save(first.version, [step])
  expect(written).toMatchObject({ steps: [step] })
  expect(await (await open()).read()).toEqual(written)
  expect(await book.save(first.version, [])).toEqual({ reason: 'changed' })
  if ('reason' in written) return
  await files.update(absolutePath('/a'), entryPath(file), () => '{"version":1,"steps":[]}')
  expect(await book.save(written.version, [step])).toEqual({ reason: 'changed' })
  expect(new TextDecoder().decode(files.contents().get(path))).toContain('resolved')
})
it('verweigert ungültige Daten und Pfade, auch beim Schreiben', async () => {
  for (const bad of ['{', '{"version":2,"steps":[]}', JSON.stringify({ version: 1, steps: [step, step] })]) {
    const { open, files } = setup({ [file]: bad })
    const book = await open()
    expect(await book.read()).toEqual({ reason: 'invalid' })
    expect(await book.save('abc', [])).toHaveProperty('reason')
    expect(new TextDecoder().decode(files.contents().get(file))).toBe(bad)
    expect(await (await open('../' + path)).read()).toHaveProperty('reason')
  }
})
