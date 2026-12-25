import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createAppData } from '@src/main/adapters/app-data'
import { projectSetup } from '@src/main/agent-inbox/project-setup'
import { readMessage, readThread } from '@src/main/agent-inbox/markdown'
import { readProfile } from '@src/shared/agent-profiles/read'
import type { InboxSetupCommand } from '@src/shared/agent-inbox/project-setup'

describe('Optionale Inbox-Einrichtung', { timeout: 30000 }, () => {
  let dir: string
  let root: AbsolutePath
  let selected: boolean
  const id = 'a3ce7880-842f-452a-8da5-8e1ae8ee30c1'
  const run = (command: InboxSetupCommand) =>
    projectSetup(files, jsonInbox(createAppData((name) => join(dir, name))), { root, id }, command, () => selected)
  const preview = async () => {
    const plan = await run({ action: 'preview' })
    if ('reason' in plan || plan.state !== 'preview') throw new Error('Vorschau fehlt')
    return plan
  }
  const skill = () => join(root, '.minimap', 'inbox', 'skills', 'agent-inbox', 'SKILL.md')
  beforeEach(async () => {
    dir = await realpath(await mkdtemp(join(tmpdir(), 'inbox-einrichtung-')))
    root = absolutePath(join(dir, 'projekt'))
    selected = true
    await mkdir(root)
  })
  afterEach(async () => rm(dir, { recursive: true, force: true }))
  it('belässt die Vorschau ohne Wirkung und installiert nur ausgewählte Komponenten', async () => {
    const plan = await preview()
    expect(plan.files.length).toBeGreaterThan(8)
    await expect(readFile(skill(), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await run({ action: 'install', token: plan.token, groups: ['skill'] })).toMatchObject({
      state: 'done',
      count: 1
    })
    const content = await readFile(skill(), 'utf8')
    for (const name of [
      'list_messages',
      'acknowledge',
      'reply',
      'ask_human',
      'correlation_id',
      'idempotency_key',
      'thread.md'
    ])
      expect(content).toContain(name)
    await expect(readFile(join(root, '.gitignore'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
  })
  it('bewahrt Änderungen bei Wiederholung und Widerruf, samt vorheriger Git-Regel', async () => {
    await writeFile(join(root, '.gitignore'), '# erhalten')
    const groups = ['skill', 'protocol', 'schemas', 'examples', 'profiles', 'ignore'] as const
    const started = await run({ action: 'install', token: (await preview()).token, groups: [...groups] })
    expect(started).toMatchObject({ state: 'done' })
    const read = (...paths: string[]) => readFile(join(root, '.minimap', ...paths), 'utf8')
    expect(readThread(await read('inbox', 'examples', 'thread.md'))).toHaveProperty('schemaVersion', 2)
    expect(readMessage(await read('inbox', 'examples', 'message.md'))).toHaveProperty('schemaVersion', 2)
    expect(readProfile(await read('agents', 'reviewer.md'))).toMatchObject({
      activation: 'manual',
      capabilityProfile: 'read-only'
    })
    await writeFile(skill(), 'Nutzerinhalt')
    const again = await preview()
    expect(await run({ action: 'install', token: again.token, groups: [...groups] })).toEqual({
      state: 'done',
      count: 0
    })
    expect(await run({ action: 'revoke', token: again.token, groups: [...groups] })).toMatchObject({ state: 'done' })
    expect(await readFile(skill(), 'utf8')).toBe('Nutzerinhalt')
    expect(await readFile(join(root, '.gitignore'), 'utf8')).toBe('# erhalten')
    await expect(read('agents', 'reviewer.md')).rejects.toMatchObject({ code: 'ENOENT' })
  })
  it('verweigert veraltete Vorschau und Fensterwechsel und übernimmt keine fremden Dateien', async () => {
    const plan = await preview()
    await writeFile(join(root, '.gitignore'), 'lokal')
    expect(await run({ action: 'install', token: plan.token, groups: ['ignore'] })).toHaveProperty('reason', 'stale')
    const current = await preview()
    selected = false
    expect(await run({ action: 'install', token: current.token, groups: ['skill'] })).toHaveProperty('reason')
    expect(await readFile(join(root, '.gitignore'), 'utf8')).toBe('lokal')
  })
  it('schreibt nicht durch eine Verknüpfung im Projekt', async () => {
    const outside = join(dir, 'aussen')
    await mkdir(outside)
    await symlink(outside, join(root, '.minimap'), 'junction')
    const plan = await preview()
    expect(plan.files.find((f) => f.group === 'skill')?.status).toBe('preserved')
    expect(await run({ action: 'install', token: plan.token, groups: ['skill'] })).toEqual({ state: 'done', count: 0 })
  })
})
