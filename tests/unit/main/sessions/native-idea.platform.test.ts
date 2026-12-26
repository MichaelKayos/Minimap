/** Was der Agent einer Idee ohne Rückfrage schreiben darf (remote-control/20), an echten Ordnern und Verweisen. */
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest'
import { checkReference } from '@src/main/adapters/node-files/resolve'
import { ideaWrites } from '@src/main/sessions/native-idea'
import { unaskedActions } from '@src/main/sessions/native-unasked'

const link = process.platform === 'win32' ? 'junction' : 'dir'
let cwd: string
let environment: string
beforeEach(async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-idee-')))
  onTestFinished(() => rm(root, { recursive: true, force: true, maxRetries: 3 }))
  cwd = join(root, 'tree')
  environment = join(root, 'main')
  await mkdir(join(cwd, 'docs'), { recursive: true })
  await mkdir(environment)
  await writeFile(join(cwd, 'docs', 'da.md'), '')
})

const rule = (part: object = {}) =>
  ideaWrites({ cwd, environment, idea: { area: 'export' }, ...part } as never, { checkReference })
const change = (files: string[] | undefined, kind = 'file') => ({ kind, files }) as never

describe('Ohne Rückfrage', () => {
  it('liest `ls` nur, was auch hinter einem Verweis im Arbeitsordner liegt', async () => {
    await symlink(environment, join(cwd, 'node_modules'), link)
    const { allowed } = unaskedActions({ cwd, environment } as never, { checkReference })
    const runs = (subject: string) => allowed({ kind: 'command', subject } as never)
    for (const command of ['ls', 'ls -la .', 'ls docs/', 'git status']) expect(await runs(command), command).toBe(true)
    for (const command of ['ls node_modules/', 'ls docs node_modules/a'])
      expect(await runs(command), command).toBe(false)
  })

  it('schreibt vorhandene und neue Dateien im eigenen Worktree', async () => {
    expect(await rule().allowed(change(['docs/da.md', '.scratch/export/issues/01-a.md']))).toBe(true)
  })

  it('nie außerhalb, auch nicht über einen Verweis oder mit einer erlaubten Datei daneben', async () => {
    await symlink(environment, join(cwd, 'heraus'), link)
    await symlink(join(environment, 'fehlt'), join(cwd, 'leer'), link)
    for (const path of ['../main/a.md', 'docs/../../main/a.md', join(environment, 'a.md'), 'heraus/a.md', 'leer'])
      expect(await rule().allowed(change(['docs/da.md', path])), path).toBe(false)
  })

  it('nie, was Git oder einen Agenten einstellt', async () => {
    for (const path of ['.git/config', '.GIT', '.claude/settings.json', '.mcp.json', 'docs/.codex/config.toml'])
      expect(await rule().allowed(change([path])), path).toBe(false)
  })

  it('nie ohne genannte Datei oder ohne Prüfung', async () => {
    expect(await rule().allowed(change([]))).toBe(false)
    const unchecked = ideaWrites({ cwd, environment, idea: { area: 'export' } } as never, undefined)
    expect(await unchecked.allowed(change(['docs/da.md']))).toBe(false)
  })
})

describe('Für wen die Regel gilt', () => {
  it('nur für Dateien einer Idee in ihrem Worktree', () => {
    const files = ['docs/da.md']
    expect(rule().concerns(change(files))).toBe(true)
    expect(rule().concerns(change(files, 'command'))).toBe(false)
    expect(rule().concerns(change(undefined))).toBe(false)
    expect(rule({ idea: undefined }).concerns(change(files))).toBe(false)
    expect(rule({ cwd: environment }).concerns(change(files))).toBe(false)
  })
})
