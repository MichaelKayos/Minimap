/** Der Draft-PR einer Idee (remote-control/22) mit echtem Git und nachgestelltem GitHub; ins Netz geht nichts. */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ideaPublish } from '@src/main/adapters/git-cli/idea-publish'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { spawnGit } from '@src/main/adapters/platform/git-launch'
import type { IdeaOrder } from '@src/main/ports/idea-publish'
import { absolutePath } from '@src/shared/brands'
import { draftSection } from '@src/shared/remote/pull-body'
import { realGitRepo } from './real-git'

const area = 'csv-export-1a2b'
const branch = `minimap/${area}/feature`
const repository = 'example/buchungen'
const url = `https://github.com/${repository}.git`
const texts = { outcome: 'Ergebnis', decisions: 'Entscheidungen', open: 'Offene Fragen' }
const empty = { decisions: [], open: [], tickets: [] }

interface Pull {
  number: number
  state: 'open' | 'closed'
  body: string
  draft: boolean
  title: string
  labels?: string[]
}

async function setup() {
  const { repo, git, env } = await realGitRepo()
  const root = join(repo, '..')
  const hub = join(root, 'hub.git').replaceAll('\\', '/')
  const put = async (path: string, text: string) => {
    await mkdir(join(repo, path, '..'), { recursive: true })
    await writeFile(join(repo, path), text)
  }
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.org')
  await rm(join(repo, '.git', 'hooks'), { recursive: true, force: true })
  await put('README.md', 'Anfang')
  await put('.gitignore', '.scratch/')
  await git('add', '.')
  await git('commit', '-qm', 'Anfang')
  await git('init', '-q', '--bare', hub)
  await git('remote', 'add', 'origin', url)
  await git('update-ref', 'refs/remotes/origin/main', 'main')
  await git('checkout', '-qb', branch)
  await put(`.scratch/${area}/spec.md`, '# CSV-Export')
  await put(`.scratch/${area}/issues/01-export.md`, '# 01: Export')

  const state = { offline: false, lost: false, pushFails: false, private: false, push: true, signedIn: true }
  const pulls: Pull[] = []
  const pushes: string[][] = []
  const onHub = async () => {
    const read = await spawnGit('git', ['--git-dir', hub, 'rev-parse', '--verify', '-q', branch], {
      cwd: repo,
      timeoutMs: 10000,
      env
    })
    return 'stdout' in read ? read.stdout.trim() : ''
  }
  const shown = async ({ number, state: open, body, labels = [] }: Pull) => ({
    number,
    state: open,
    body,
    labels: labels.map((name) => ({ name })),
    head: { ref: branch, sha: await onHub(), repo: { full_name: repository } }
  })
  const field = (args: string[], name: string) =>
    args.find((value) => value.startsWith(name + '='))?.slice(name.length + 1)
  async function gh(args: string[]): Promise<unknown> {
    if (args[0] === 'auth') return state.signedIn
    if (state.offline) return undefined
    const path = args[3]!
    if (path === `repos/${repository}`)
      return {
        full_name: repository,
        private: state.private,
        default_branch: 'main',
        permissions: { push: state.push }
      }
    if (args.includes('POST')) {
      // Wie GitHub: je Branch nur ein offener Pull Request.
      if (pulls.some((pull) => pull.state === 'open')) return undefined
      const pull: Pull = {
        number: pulls.length + 12,
        state: 'open',
        body: field(args, 'body')!,
        title: field(args, 'title')!,
        draft: args.includes('draft=true')
      }
      pulls.push(pull)
      return state.lost ? undefined : shown(pull)
    }
    if (args.includes('PATCH')) {
      const pull = pulls.find(({ number }) => path.endsWith(`/${number}`))!
      pull.body = field(args, 'body')!
      return shown(pull)
    }
    return Promise.all(pulls.map(shown))
  }
  const service = ideaPublish(
    {
      runGit: async (given, options) => {
        const args = [...given]
        const at = args.indexOf(url)
        if (args.includes('push') && at > 0) {
          pushes.push(args)
          if (state.pushFails) return { exitCode: 1, stdout: '', stderr: '' }
          return spawnGit('git', ['-c', 'protocol.file.allow=always', ...args.with(at, hub)], { ...options, env })
        }
        return spawnGit('git', args, { ...options, env })
      }
    },
    createGitHubClient(gh)
  )!
  const cwd = absolutePath(repo)
  const order: IdeaOrder = {
    area,
    repository,
    isPublic: true,
    title: 'CSV-Export',
    message: 'Plan und Tickets',
    section: draftSection({ ...empty, outcome: 'Eine Datei' }, [`.scratch/${area}/issues/01-export.md`], texts),
    create: true,
    allowed: () => true
  }
  const publish = (part: Partial<IdeaOrder> = {}) => service.publish(cwd, { ...order, ...part })
  const files = async (range: string) => (await git('diff', '--name-only', range)).split('\n').filter(Boolean)
  return { git, put, state, pulls, pushes, onHub, place: () => service.place(cwd), publish, files }
}

describe('Anlegen', () => {
  it('nennt Repository und Sichtbarkeit', async () => {
    const { place, state } = await setup()
    expect(await place()).toEqual({ value: { repository, isPublic: true } })
    state.private = true
    expect(await place()).toEqual({ value: { repository, isPublic: false } })
  })

  it('bringt nur Plan und Tickets hinaus, auch wenn das Projekt sie ignoriert', async () => {
    const { publish, put, git, pulls, onHub, files } = await setup()
    await put('geheim.txt', 'x')
    await put('README.md', 'Vorgemerkt')
    await put(`.scratch/${area}/notiz.txt`, 'x')
    await git('add', 'README.md')
    expect(await publish()).toEqual({ value: 12 })
    expect(pulls).toMatchObject([{ draft: true, title: 'CSV-Export', body: expect.stringContaining('## Tickets') }])
    expect(await onHub()).toBe((await git('rev-parse', 'HEAD')).trim())
    expect(await files('main..HEAD')).toEqual([`.scratch/${area}/issues/01-export.md`, `.scratch/${area}/spec.md`])
    // Was jemand daneben vorgemerkt hat, bleibt vorgemerkt.
    expect((await git('diff', '--cached', '--name-only')).trim()).toBe('README.md')
  })

  it('bleibt bei einem, auch nach verlorener Antwort oder erneutem Auftrag', async () => {
    const { publish, pulls, pushes, state } = await setup()
    state.lost = true
    expect(await publish()).toEqual({ value: 12 })
    expect(await publish()).toEqual({ value: 12 })
    expect(pulls).toHaveLength(1)
    expect(pushes).toHaveLength(1)
  })

  it('findet nach einem Abbruch zwischen Push und Antwort denselben wieder', async () => {
    const { publish, pulls, state, git } = await setup()
    state.pushFails = true
    expect(await publish()).toEqual({ reason: 'push' })
    expect(pulls).toEqual([])
    state.pushFails = false
    expect(await publish()).toEqual({ value: 12 })
    // Der Commit des ersten Versuchs zählt; ein zweiter entsteht nicht.
    expect((await git('rev-list', '--count', 'main..HEAD')).trim()).toBe('1')
  })
})

describe('Ablehnen, ohne dass etwas hinausgeht', () => {
  it.each([
    ['anderes Repository', { repository: 'example/anderes' }, 'changed'],
    ['andere Sichtbarkeit', { isPublic: false }, 'changed'],
    ['entzogenes Recht', { allowed: () => false }, 'gone'],
    ['nur nachführen, ohne Pull Request', { create: false }, 'closed']
  ])('%s', async (_name, part, reason) => {
    const { publish, pushes, pulls } = await setup()
    expect(await publish(part)).toEqual({ reason })
    expect([pushes, pulls]).toEqual([[], []])
  })

  it.each([
    ['nicht angemeldet', { signedIn: false }, 'signed-out'],
    ['ohne Schreibrecht', { push: false }, 'rights'],
    ['ohne Antwort von GitHub', { offline: true }, 'github']
  ])('%s', async (_name, part, reason) => {
    const { publish, pushes, state } = await setup()
    Object.assign(state, part)
    expect(await publish()).toEqual({ reason })
    expect(pushes).toEqual([])
  })

  it.each<[string, string, (parts: Awaited<ReturnType<typeof setup>>) => Promise<unknown>]>([
    ['Hooks', 'policy', ({ git }) => git('config', 'core.hooksPath', '.husky')],
    ['Signaturpflicht', 'policy', ({ git }) => git('config', 'commit.gpgsign', 'true')],
    ['ein anderer Branch', 'branch', ({ git }) => git('checkout', '-q', 'main')],
    ['kein GitHub', 'no-remote', ({ git }) => git('remote', 'set-url', 'origin', 'https://example.org/a.git')],
    ['ein leerer Entwurf', 'empty', ({ git }) => git('clean', '-qfdx', '.scratch')],
    [
      'Commits mit anderen Dateien, auch wieder entfernten',
      'foreign',
      async ({ git, put }) => {
        await put('geheim.txt', 'x')
        await git('add', 'geheim.txt')
        await git('commit', '-qm', 'a')
        await git('rm', '-q', 'geheim.txt')
        await git('commit', '-qm', 'b')
      }
    ]
  ])('%s', async (_name, reason, change) => {
    const parts = await setup()
    await change(parts)
    expect(await parts.publish()).toEqual({ reason })
    expect([parts.pushes, parts.pulls]).toEqual([[], []])
  })
})

describe('Nachführen', () => {
  const later = draftSection({ ...empty, outcome: 'Zwei Dateien' }, [], texts)

  it('legt spätere Antworten als Commit in denselben und lässt fremden Text stehen', async () => {
    const { publish, put, pulls, git, onHub } = await setup()
    await publish()
    pulls[0]!.body = `Vorwort\r\n\r\n${pulls[0]!.body.replaceAll('\n', '\r\n')}\r\n\r\nNachwort`
    await put(`.scratch/${area}/spec.md`, '# CSV-Export\n\nZwei')
    await rm(join((await git('rev-parse', '--show-toplevel')).trim(), `.scratch/${area}/issues/01-export.md`))
    expect(await publish({ create: false, section: later })).toEqual({ value: 12 })
    expect(pulls).toHaveLength(1)
    expect(pulls[0]!.body).toBe(`Vorwort\n\n${later}\n\nNachwort`)
    expect(await onHub()).toBe((await git('rev-parse', 'HEAD')).trim())
    expect((await git('rev-list', '--count', 'main..HEAD')).trim()).toBe('2')
  })

  it('lässt Branch und Beschreibung stehen, solange der Autopilot den Pull Request hat', async () => {
    const { publish, put, pulls, pushes, git } = await setup()
    await publish()
    const [before, head] = [pulls[0]!.body, await git('rev-parse', 'HEAD')]
    pulls[0]!.labels = ['autopilot', 'autopilot:running']
    await put(`.scratch/${area}/spec.md`, '# CSV-Export\n\nNeu')
    expect(await publish({ create: false })).toEqual({ reason: 'handed' })
    expect([pulls[0]!.body, await git('rev-parse', 'HEAD'), pushes.length]).toEqual([before, head, 1])
    pulls[0]!.labels = []
    expect(await publish({ create: false })).toEqual({ value: 12 })
    expect(pushes).toHaveLength(2)
  })

  it('schreibt nichts in einen geschlossenen und ändert eine selbst geschriebene Beschreibung nicht', async () => {
    const { publish, put, pulls, pushes } = await setup()
    await publish()
    pulls[0]!.body = 'Selbst geschrieben'
    expect(await publish({ create: false, section: later })).toEqual({ value: 12 })
    expect(pulls[0]!.body).toBe('Selbst geschrieben')
    pulls[0]!.state = 'closed'
    await put(`.scratch/${area}/spec.md`, '# Neu')
    expect(await publish({ create: false })).toEqual({ reason: 'closed' })
    expect(await publish()).toEqual({ reason: 'closed' })
    expect(pushes).toHaveLength(1)
  })
})
