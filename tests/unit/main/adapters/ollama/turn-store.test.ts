/** Der Speicher der Agenten-Turns (agent-inbox/61): räumt weg, was 30 Tage liegt oder kein Gespräch mehr hat. */
import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { turnStore } from '@src/main/adapters/ollama/context-store'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

it('löscht alte Verläufe und behält junge', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-turns-'))
  onTestFinished(() => rm(folder, { recursive: true, force: true }))
  const days = (count: number) => new Date(Date.now() - count * 24 * 60 * 60 * 1000)
  for (const [name, age] of [
    ['alt.json', 31],
    ['jung.json', 29]
  ] as const) {
    await writeFile(join(folder, name), '{}')
    await utimes(join(folder, name), days(age), days(age))
  }
  const id = sid('11111111-1111-4111-8111-111111111111')
  const store = turnStore(folder)
  expect(await store.write(id, { model: 'qwen3:1.7b', messages: [] })).toBe(true)
  const names = await readdir(folder)
  expect(names).toContain('jung.json')
  expect(names).not.toContain('alt.json')
  expect(await store.read(id)).toMatchObject({ value: { model: 'qwen3:1.7b' } })
})

it('löscht beim Start einen Verlauf, dessen Gespräch es nicht mehr gibt, und behält im Zweifel', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-turns-'))
  onTestFinished(() => rm(folder, { recursive: true, force: true }))
  const cwd = absolutePath(process.cwd())
  const before = turnStore(folder)
  const ids = ['1', '2', '3', '4'].map((digit) => sid(`${digit.repeat(8)}-1111-4111-8111-111111111111`))
  const threads = ['da', 'weg', 'fehler', undefined]
  for (const [index, threadId] of threads.entries())
    await before.write(ids[index]!, { model: 'm', messages: [], ...(threadId && { origin: { cwd, threadId } }) })
  const store = turnStore(folder, {
    async conversation(_cwd, threadId) {
      if (threadId === 'fehler') throw new Error('Laufwerk fehlt')
      return threadId === 'da'
    }
  })
  await store.tidy()
  expect((await readdir(folder)).sort()).toEqual([ids[0], ids[2], ids[3]].map((id) => `${id}.json`))
})
