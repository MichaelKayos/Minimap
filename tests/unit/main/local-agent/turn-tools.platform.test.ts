/**
 * Schreiben ohne Rückfrage in einem Agenten-Turn (agent-inbox/61): bleibt im Ordner, auch hinter Verweisen, und ändert
 * nichts, was andere Werkzeuge steuert, gleich wie der Pfad geschrieben ist.
 */
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { realFolder } from '@src/main/adapters/node-files/real-folder'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { ripgrepFolderSearch } from '@src/main/adapters/ripgrep/folder-search'
import { turnTools } from '@src/main/local-agent'
import { folderWriteTools } from '@src/main/local-agent/write-tools'
import { managedInboxTools } from '@src/shared/agent-provider'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'

const kind = process.platform === 'win32' ? 'junction' : 'dir'
let folder: AbsolutePath
let outside: string

beforeEach(async () => {
  const base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-schreiben-')))
  folder = absolutePath(join(base, 'projekt'))
  outside = join(base, 'außerhalb')
  await mkdir(join(folder, '.git'), { recursive: true })
  await mkdir(outside)
  await writeFile(join(folder, '.git', 'config'), 'alt')
  await writeFile(join(folder, 'plan.md'), 'alt')
  await symlink(outside, join(folder, 'raus'), kind)
  await symlink(join(folder, '.git'), join(folder, 'harmlos'), kind)
})
afterEach(() => rm(join(folder, '..'), { recursive: true, force: true }))

async function use(name: 'edit_file' | 'write_file', input: object, signal?: AbortSignal) {
  const tool = folderWriteTools(environmentFiles).find((item) => item.name === name)!
  const step = await tool.call(input, { folder, callId: 'c', text: catalogueTexts('en'), ...(signal && { signal }) })
  return step.kind === 'result' ? step.result : step
}

it('legt an und ändert ohne Rückfrage', async () => {
  expect(await use('write_file', { path: 'neu/a.md', content: 'neu' })).not.toHaveProperty('reason')
  expect(await use('edit_file', { path: 'plan.md', old: 'alt', new: 'neu' })).not.toHaveProperty('reason')
  expect(await readFile(join(folder, 'neu/a.md'), 'utf8')).toBe('neu')
  expect(await readFile(join(folder, 'plan.md'), 'utf8')).toBe('neu')
})

it.each(['../a.md', 'raus/a.md', 'raus/neu/a.md'])('schreibt nicht außerhalb: %s', async (path) => {
  expect(await use('write_file', { path, content: 'x' })).toMatchObject({ reason: 'outside' })
  expect(await readdir(outside)).toEqual([])
})

it.each([
  '.git/hooks/pre-commit',
  '.GIT/hooks/pre-commit',
  'GIT~1/hooks/pre-commit',
  'harmlos/pre-commit',
  'harmlos/hooks/pre-commit',
  'unter/.claude/settings.json',
  '.mcp.json',
  '.vscode/tasks.json',
  '.husky/pre-commit',
  '.config/git/config',
  '.cargo/config.toml',
  'paket/.npmrc',
  'gradle/wrapper/gradle-wrapper.properties',
  '.minimap/agents/tester.md',
  '.Minimap/Chats/a/001.md',
  '.minimap/templates/a.md',
  'src/../.minimap/agents/tester.md'
])('schreibt nicht, was Werkzeuge steuert: %s', async (path) => {
  expect(await use('write_file', { path, content: 'x' })).toMatchObject({ reason: 'protected' })
  expect(await readdir(join(folder, '.git'))).toEqual(['config'])
})

it('schreibt in den übrigen Dateien von Minimap', async () => {
  const path = '.minimap/pull-requests/a.md'
  expect(await use('write_file', { path, content: 'x' })).not.toHaveProperty('reason')
})

it('schreibt nicht dort, wo Git seine Hooks sucht', async () => {
  const [, write] = folderWriteTools(environmentFiles, ['.githooks'])
  const context = { folder, callId: 'c', text: catalogueTexts('en') }
  const step = (path: string) => write!.call({ path, content: 'x' }, context)
  expect(await step('.githooks/post-commit')).toEqual({ kind: 'result', result: { reason: 'protected' } })
  expect(await step('andere/.githooks/a')).toMatchObject({ kind: 'result', result: { text: expect.any(String) } })
})

it('schützt auch ein Projekt, das selbst hinter einem Verweis liegt', async () => {
  const named = absolutePath(join(folder, '..', 'verweis'))
  await symlink(folder, named, kind)
  const source = turnTools({
    files: environmentFiles,
    search: ripgrepFolderSearch,
    realFolder,
    clients: { connect: async () => ({ reason: 'failed' }) as never },
    inboxProgram: async () => undefined
  })
  const tools = await source({ folder: named, writes: true, handle: undefined, signal: new AbortController().signal })
  if ('reason' in tools) throw new Error(tools.reason)
  const call = (path: string) =>
    tools.registry.call('write_file', { path, content: 'x' }, { folder: named, callId: 'c' } as never)
  expect(await call('harmlos/pre-commit')).toMatchObject({ result: { reason: 'protected' } })
  expect(await call(join(named, 'neu.md'))).toMatchObject({ result: { text: expect.any(String) } })
  expect(await readFile(join(folder, 'neu.md'), 'utf8')).toBe('x')
})

it('wartet beim Abbruch nicht auf das Programm der Inbox und beendet es, wenn es doch noch kommt', async () => {
  const stop = new AbortController()
  let ready: (value: unknown) => void = () => {}
  const close = vi.fn(async () => {})
  const source = turnTools({
    files: environmentFiles,
    search: ripgrepFolderSearch,
    realFolder,
    clients: { connect: () => new Promise((resolve) => (ready = resolve as never)) } as never,
    inboxProgram: async () => 'C:/Minimap/minimap-inbox.exe'
  })
  const tools = source({ folder, writes: false, handle: 'a'.repeat(64), signal: stop.signal })
  await vi.waitFor(() => expect(ready.length).toBeGreaterThan(0))
  stop.abort()
  expect(await tools).toEqual({ reason: 'aborted' })
  const listed = managedInboxTools.map((name) => ({ name, description: name, inputSchema: {} }))
  ready({ value: { tools: async () => ({ value: listed }), close } })
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce())
})

it('schreibt nach einem Abbruch nicht mehr', async () => {
  const result = await use('write_file', { path: 'spät.md', content: 'x' }, AbortSignal.abort())
  expect(result).toMatchObject({ reason: 'aborted' })
  await expect(readFile(join(folder, 'spät.md'))).rejects.toThrow()
})
