import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readHostApp } from '@src/main/adapters/claude-data/host-app'
import { sid } from '@tests/fakes/session-id'

describe('readHostApp', () => {
  const sessionId = sid('7be53172-d72c-4dd8-82d2-b5d0a6ad760c')
  let root = ''
  const record = (pid: number, content: string) => writeFile(join(root, 'sessions', `${pid}.json`), content)

  beforeAll(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-host-app-')))
    await mkdir(join(root, 'sessions'))
  })
  afterAll(() => rm(root, { force: true, recursive: true }))

  it('erkennt Desktop-App und VS Code am Einstieg', async () => {
    await record(1, JSON.stringify({ sessionId, entrypoint: 'claude-desktop' }))
    await record(2, JSON.stringify({ sessionId, entrypoint: 'claude-vscode' }))
    expect(await readHostApp(root, 1, sessionId)).toBe('desktop')
    expect(await readHostApp(root, 2, sessionId)).toBe('vscode')
  })

  it('nennt null für ein Terminal und andere Einstiege', async () => {
    await record(3, JSON.stringify({ sessionId, entrypoint: 'cli' }))
    expect(await readHostApp(root, 3, sessionId)).toBeNull()
  })

  it('nennt nichts, wenn die PID zu einer anderen Session gehört oder die Datei nicht lesbar ist', async () => {
    await record(4, JSON.stringify({ sessionId: 'andere', entrypoint: 'claude-desktop' }))
    await record(5, 'null')
    await record(6, '{ kaputt')
    expect(await readHostApp(root, 4, sessionId)).toBeUndefined()
    expect(await readHostApp(root, 5, sessionId)).toBeUndefined()
    expect(await readHostApp(root, 6, sessionId)).toBeUndefined()
    expect(await readHostApp(root, 7, sessionId)).toBeUndefined()
  })
})
