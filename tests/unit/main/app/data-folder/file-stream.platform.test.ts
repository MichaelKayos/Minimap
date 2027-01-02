/** Die Sicht eines Abonnenten gilt nach jedem Pfadwechsel weiter (dateien/97). */
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { servicesOf } from '@tests/fakes/agent-board'
import { fileServicesOver } from '@tests/fakes/file-reading'
import { gateOver } from '@tests/files/data-folder-operations'
import { dataFolderWorld, linkTo, SECRET_TEXT } from '@tests/files/data-folder-world'
import { codex, ownAgent } from '@tests/support/agent-api-example'
import { readStream } from '@tests/support/stream-reader'

it.each([codex, ownAgent])(
  'liefert nach Wechsel auf einen Verweis keine geschützten Inhalte an $kind',
  async (caller) => {
    const path = 'docs/test.txt'
    const world = await dataFolderWorld('above', { [path]: SECRET_TEXT })
    onTestFinished(() => world.dispose())
    const { environment, files } = world
    const docs = join(environment, 'docs')
    await mkdir(docs)
    await writeFile(join(environment, path), 'Anfang')
    const services = servicesOf(fileServicesOver(files))
    onTestFinished(() => services.dispose())
    const { gate } = gateOver(world, { services })
    const stream = await readStream((signal) =>
      gate.subscribe({ caller: { ...caller, environment }, operation: 'files.watch', input: { path }, signal })
    )
    onTestFinished(() => stream.stop())
    expect(await stream.next()).toMatchObject({ snapshot: { text: 'Anfang' } })
    const link = join(environment, 'neu')
    await linkTo(join(world.data, 'docs'), link)
    await rename(docs, join(environment, 'alt'))
    await rename(link, docs)
    await vi.waitFor(() => expect(stream.elements).toHaveLength(2), { timeout: 5000 })
    expect(stream.elements[1]).toMatchObject({ change: { kind: 'unavailable' } })
    expect(JSON.stringify(stream.elements)).not.toContain(SECRET_TEXT)
  },
  15000
)

it('sperrt Git-Metadaten auch hinter einem Verweis und lässt lokale Dateien lesbar', async () => {
  const world = await dataFolderWorld('above', {})
  onTestFinished(() => world.dispose())
  const { environment, files } = world
  const folder = join(environment, '.git')
  await mkdir(folder)
  await writeFile(join(folder, 'config'), SECRET_TEXT)
  await linkTo(folder, join(environment, 'alias'))
  await writeFile(join(environment, '.gitignore'), 'lokal.txt')
  await writeFile(join(environment, 'lokal.txt'), 'lokal')
  const services = servicesOf(fileServicesOver(files))
  onTestFinished(() => services.dispose())
  const { answer } = gateOver(world, { services })
  for (const path of ['.git/config', 'alias/config']) {
    expect((await answer('files.read', { path })).answer).toEqual({ reason: 'outside-scope' })
    expect((await answer('files.link-excerpt', { path })).answer).toEqual({ reason: 'outside-scope' })
  }
  expect((await answer('files.read', { path: 'lokal.txt' })).answer).toMatchObject({ value: { text: 'lokal' } })
  for (const [operation, input] of [
    ['files.watch-folder', { path: '' }],
    ['files.search', {}]
  ] as const) {
    const { answer: seen } = await answer(operation, input)
    expect(JSON.stringify(seen)).not.toContain('".git"')
    expect(JSON.stringify(seen)).not.toContain('.git/config')
  }
})
