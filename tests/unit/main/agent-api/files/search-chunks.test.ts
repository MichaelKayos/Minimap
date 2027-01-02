/** Eine große Liste muss auch über das Tor vollständig ankommen. Bei Rückstand bleibt sie bis zum Ende gekürzt. */
import { expect, it } from 'vitest'
import { searchSource } from '@src/main/agent-api/files/file-source'
import { STREAM_BUFFER_BYTES } from '@src/main/agent-api/operation-stream'
import { listFiles } from '@src/main/explorer/file-list'
import type { FileListChunk } from '@src/shared/explorer'
import { absolutePath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'

it('teilt auch einen einzigen großen Ordner in Stücke für das Tor und lässt dazwischen Zeit zum Lesen', async () => {
  const names = Array.from({ length: 24000 }, (_, index) => 'ö'.repeat(90) + index)
  const files = { ...memoryFiles({}), list: async () => names.map((name) => ({ name, kind: 'file' as const })) }
  const found: string[] = []
  let pending = false
  await listFiles(files, absolutePath('/u'), (chunk) => {
    expect(Buffer.byteLength(JSON.stringify(chunk))).toBeLessThan(STREAM_BUFFER_BYTES)
    expect(pending).toBe(false)
    pending = true
    queueMicrotask(() => {
      pending = false
    })
    found.push(...chunk.files)
  })
  expect(found).toEqual(names)
})

it('nach einer verpassten Änderung nennt auch der Abschluss die Liste gekürzt', async () => {
  let send = (_chunk: FileListChunk): void => {}
  const first = { files: ['a'], done: false, truncated: false, unreadable: 0 }
  const stream = searchSource<FileListChunk>((on) => {
    send = on
    on(first)
    return { dispose() {} }
  })
  const updates: FileListChunk[] = []
  const sub = stream.subscribe(({ value }) => updates.push(value))
  await stream.snapshot()
  send({ ...first, files: ['b'] })
  expect((await stream.snapshot()).value.truncated).toBe(true)
  send({ ...first, files: [], done: true })
  expect(updates.at(-1)).toMatchObject({ done: true, truncated: true })
  sub.dispose()
})
