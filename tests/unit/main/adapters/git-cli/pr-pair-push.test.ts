import { createGitHubClient } from '@src/main/adapters/github-cli'
import { describe, it, expect, vi } from 'vitest'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import type { PullRequest } from '@src/shared/pull-requests'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'

const repository = 'org/project'
const url = 'https://github.com/' + repository + '.git'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const request = { op: 'pair', number: 45, repository, head, base } as const
const push = { id: 'local', kind: 'push', head, base, login: 'Luis', repository } as const
const pr: PullRequest = {
  id: 'local',
  title: 'CSV',
  description: 'Lokal',
  stage: 'design',
  branch: 'feature/csv',
  base: 'main',
  worktree: null,
  contextId: null,
  local: true,
  closed: false,
  merged: false,
  platform: null,
  assignees: [],
  blockers: [],
  tickets: [],
  notes: [],
  approval: 'alt',
  favorite: true
}
const entry = {
  number: 45,
  title: 'Titel online',
  body: 'Beschreibung',
  user: { login: 'Luis' },
  labels: [],
  state: 'open',
  draft: true,
  merged_at: null,
  head: { ref: 'feature/csv', sha: head, repo: { full_name: repository } },
  base: { ref: 'main', sha: base, repo: { full_name: repository } }
}

// Die Doppelgänger ersetzen sämtliche CLI-Aufrufe, der echte Adapter prüft die lokale Hook-Sperre.
function setup(folder: string) {
  const status: {
    entry: unknown
    login: string
    pushURL: string
    forbidden: boolean
    failed: boolean
    missing: boolean
  } = { entry, login: 'Luis', pushURL: url, forbidden: false, failed: false, missing: false }
  const pushes = vi.fn<(args: readonly string[]) => void>()
  function read(args: readonly string[]) {
    if (args.includes('get-url')) return args.includes('--push') ? status.pushURL : url
    if (args.includes('worktree')) return 'worktree ' + folder + '\nHEAD ' + base + '\nbranch refs/heads/main\n\n'
    if (args.includes('--verify')) return args.at(-1)?.startsWith('refs/heads/main') ? base : head
    if (args.includes('rev-parse')) return folder
    if (args.includes('config') && status.forbidden) return 'core.hooksPath\0'
    return ''
  }
  const runGit = async (args: readonly string[]) => {
    if (args.includes('push')) pushes(args)
    if ((args.includes('push') && status.failed) || (args.includes('--verify') && status.missing))
      return { reason: 'failed' } as const
    return { exitCode: 0, stdout: read(args), stderr: '' }
  }
  const gh = vi.fn(async (args: string[]) => (args[3] === 'user' ? { login: status.login } : status.entry))
  const adapter = createPullRequestGit({ runGit }, createGitHubClient(gh))
  return {
    status,
    pushes,
    gh,
    send: () => adapter.run(folder, pr, push),
    link: (item = pr, tips = { head, base }) => adapter.interact?.(folder, item, { ...request, ...tips })
  }
}

describe('Bestätigter Push und Zuordnung zum GitHub-PR', () => {
  it('bewahrt lokale Daten und verknüpft nur den tatsächlich geprüften Stand', async () => {
    const { link, gh, status } = setup(tmpdir())
    expect(await link()).toMatchObject({
      value: { id: pr.id, title: pr.title, favorite: true, approval: null, platform: { kind: 'github', number: 45 } }
    })
    expect(gh).toHaveBeenCalledWith(['api', '--hostname', 'github.com', 'repos/org/project/pulls/45'])
    expect(await link({ ...pr, local: false })).toEqual({ reason: 'forbidden' })
    expect(await link({ ...pr, closed: true })).toEqual({ reason: 'forbidden' })
    expect(await link({ ...pr, branch: '-f' })).toEqual({ reason: 'forbidden' })
    expect(await link({ ...pr, merged: true })).toEqual({ reason: 'forbidden' })
    expect(await link(pr, { head: base, base })).toEqual({ reason: 'stale' })
    expect(await link(pr, { head, base: head })).toEqual({ reason: 'stale' })
    status.missing = true
    expect(await link()).toEqual({ reason: 'missing' })
  })
  it('verweigert geänderte Branches, fremde Forks, geschlossene Ziele und fehlende Antworten', async () => {
    const { link, status } = setup(tmpdir())
    status.entry = { ...entry, head: { ...entry.head, sha: base } }
    expect(await link()).toEqual({ reason: 'stale' })
    status.entry = { ...entry, base: { ...entry.base, ref: 'other' } }
    expect(await link()).toEqual({ reason: 'stale' })
    status.entry = { ...entry, state: 'closed' }
    expect(await link()).toEqual({ reason: 'forbidden' })
    status.entry = { ...entry, head: { ...entry.head, repo: { full_name: 'other/project' } } }
    expect(await link()).toEqual({ reason: 'forbidden' })
    status.entry = undefined
    expect(await link()).toEqual({ reason: 'offline' })
  })
  it('prüft vor jedem Push Hooks, Ziel und aktives Konto und pusht nur den bestätigten Commit', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'git-push-check-'))
    try {
      const { send, pushes, status } = setup(folder)
      status.forbidden = true
      expect(await send()).toEqual({ reason: 'forbidden' })
      status.forbidden = false
      status.pushURL = 'https://github.com/other/project.git'
      expect(await send()).toEqual({ reason: 'forbidden' })
      status.pushURL = url
      status.login = 'Eve'
      expect(await send()).toEqual({ reason: 'forbidden' })
      expect(pushes).not.toHaveBeenCalled()
      status.login = 'Luis'
      status.failed = true
      expect(await send()).toEqual({ reason: 'unavailable' })
      expect(pushes).toHaveBeenCalledTimes(1)
      status.failed = false
      expect(await send()).toEqual({ value: pr })
      expect(pushes).toHaveBeenCalledTimes(2)
      expect(pushes.mock.calls[1]?.[0].slice(-3)).toEqual(['--', url, head + ':refs/heads/feature/csv'])
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  })
})
