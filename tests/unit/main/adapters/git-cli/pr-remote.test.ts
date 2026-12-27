import { createGitHubClient } from '@src/main/adapters/github-cli'
import { describe, it, expect, vi } from 'vitest'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { isFastlane } from '@src/shared/pr-labels'

const repository = 'org/example'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const root = 'repos/' + repository
function entry(number: number) {
  return {
    number,
    comments: 1,
    review_comments: 0,
    commits: 1,
    changed_files: 1,
    additions: 1,
    deletions: 0,
    title: 'CSV',
    updated_at: '2026-01-02T03:04:05Z',
    body: 'Beschreibung',
    draft: false,
    state: 'open',
    merged_at: null,
    user: { login: 'Kim' },
    assignees: [{ login: 'Kim' }, { login: 'Alex' }],
    labels: [{ name: 'stage:in-review' }, { name: 'owner:alt' }],
    head: { sha: head, ref: 'feature', repo: { full_name: 'kim/example' } },
    base: { sha: base, ref: 'main', repo: { full_name: repository } }
  }
}
const times = { started_at: '2026-01-02T03:00:00Z', completed_at: '2026-01-02T03:02:30Z' }
const job = { id: 1, name: 'CI', status: 'completed', conclusion: 'success', head_sha: head, ...times }
const file = { filename: 'file', patch: '@@ -0,0 +1 @@\n+neu', additions: 1, deletions: 0 }
const comment = { id: 1, user: { login: 'Kim' }, body: 'Feedback', created_at: '2026-01-02T03:04:05Z' }
function reviewAnswer(path: string) {
  if (path.includes('/check-runs')) return { total_count: 1, check_runs: [job] }
  if (path.includes('/status?')) return { sha: head, total_count: 0, statuses: [] }
  if (path.includes('/issues/1/comments')) return [comment]
  if (path.includes('/files')) return [file]
  if (path.includes('/commits?')) return [{ sha: head, commit: { message: 'Nachricht' } }]
  return []
}
async function setup(override?: (path: string) => unknown) {
  const gh = vi.fn(async (args: string[]): Promise<unknown> => {
    const path = args[3]!
    const custom = override?.(path)
    if (custom !== undefined) return custom
    if (path === 'user') return { login: 'Luis' }
    if (args[0] === 'auth') return true
    if (path.includes('/pulls?'))
      return path.endsWith('page=1')
        ? Array.from({ length: 50 }, (_, i) => entry(i + 1))
        : [{ ...entry(51), state: 'closed', merged_at: '2026-01-01' }]
    if (path === root + '/pulls/1') return entry(1)
    if (path.endsWith('/merge')) return { merged: true }
    return reviewAnswer(path)
  })
  const runGit = vi.fn(async () => ({ exitCode: 0, stdout: 'git@github.com:' + repository + '.git\n', stderr: '' }))
  const git = createPullRequestGit({ runGit }, createGitHubClient(gh))
  const list = await git.sync('env')
  if ('reason' in list) throw Error(list.reason)
  const pr = list.value.items[0]!
  const action = { kind: 'merge', id: pr.id, head, base, repository, login: 'Luis' } as const
  return { git, gh, pr, action, list: list.value }
}
describe('Bestätigte GitHub-Interaktion', () => {
  const version = { login: 'Luis', number: 1, head, repository }
  const post = { op: 'comment', ...version, body: 'Rückfrage', reply: null } as const
  it('sendet keine doppelten Kommentare und erhält private Notizen', async () => {
    const { git, pr, gh } = await setup()
    const publicComment = { id: 5, user: { login: 'Luis' }, body: post.body }
    gh.mockResolvedValueOnce({ login: 'Luis' }).mockResolvedValueOnce(entry(1)).mockResolvedValueOnce([publicComment])
    expect(await git.interact?.('env', pr, post)).toEqual({ value: pr })
    expect(gh.mock.calls.every(([args]) => !args.includes('POST'))).toBe(true)
  })
  it('antwortet nur auf einen vorhandenen Thread des PRs', async () => {
    const { git, pr, gh } = await setup()
    const reply = { ...post, reply: 12 }
    expect(await git.interact?.('env', pr, reply)).toEqual({ reason: 'missing' })
    gh.mockResolvedValueOnce({ login: 'Luis' })
      .mockResolvedValueOnce(entry(1))
      .mockResolvedValueOnce([{ id: 12, user: { login: 'Kim' }, body: 'Frage' }])
      .mockResolvedValueOnce({ id: 15, user: { login: 'Luis' }, body: post.body, in_reply_to_id: 12 })
    expect(await git.interact?.('env', pr, reply)).toEqual({ value: pr })
    expect(gh.mock.calls.at(-1)?.[0]).toContain(root + '/pulls/1/comments/12/replies')
  })
  it('verweigert geänderte Identität und veraltete Vorschau', async () => {
    const { git, pr, gh } = await setup()
    expect(await git.interact?.('env', pr, { ...post, login: 'other' })).toEqual({ reason: 'forbidden' })
    expect(await git.interact?.('env', pr, { ...post, head: base })).toEqual({ reason: 'stale' })
    const local = { ...pr, local: true, description: 'Lokal' }
    const sync = { op: 'push', ...version, previous: 'Vorher', local: 'Lokal' } as const
    expect(await git.interact?.('env', local, sync)).toEqual({ reason: 'conflict' })
    expect(gh.mock.calls.every(([args]) => !args.includes('-X'))).toBe(true)
    expect(await git.interact?.('env', local, { ...sync, op: 'pull', previous: 'Beschreibung' })).toMatchObject({
      value: { description: 'Beschreibung', approval: null }
    })
    expect(await git.interact?.('env', local, { ...version, op: 'unpair' })).toMatchObject({
      value: { platform: null, approval: null }
    })
  })
})
describe('GitHub-PRs ohne Arbeitskopie', () => {
  it('erkennt das Label fastlane, das ein Agent mit gh gesetzt hat (workflows/87)', async () => {
    const labels = [{ name: 'ui' }, { name: 'fastlane' }]
    const { list } = await setup((path) => (path.includes('/pulls?') ? [{ ...entry(1), labels }, entry(2)] : undefined))
    expect(list.items.map(({ platform }) => isFastlane(platform?.labels ?? []))).toEqual([true, false])
  })
  it('lädt mehrere Seiten einschließlich fremder und gemergter PRs und liest den entfernten Prüfstand', async () => {
    const { git, pr, list, gh } = await setup()
    expect(list.items).toHaveLength(51)
    expect(list.items.at(-1)?.merged).toBe(true)
    expect(pr).toMatchObject({ stage: 'in-review', assignees: ['Kim', 'Alex'], local: false })
    expect(pr.updatedAt).toBe(Date.parse('2026-01-02T03:04:05Z'))
    expect(await git.inspect('env', pr)).toEqual({
      value: {
        head,
        base,
        repository,
        discussion: { login: 'Luis', number: 1, head, repository, description: 'Beschreibung', threads: [] },
        commits: ['aaaaaaaa Nachricht'],
        comments: ['Kim · Feedback'],
        messages: [{ author: 'Kim', body: 'Feedback', at: Date.parse(comment.created_at) }],
        diff: 'file\n' + file.patch,
        files: [{ path: 'file', added: 1, removed: 0, lines: 2, complete: true }],
        runs: [{ name: 'CI', result: 'success', ms: 150_000 }],
        login: 'Luis',
        checksPassed: true,
        checks: [{ name: 'CI', state: 'passed' }],
        dirty: false
      }
    })
    expect(gh.mock.calls.every(([args]) => !args.includes('-X'))).toBe(true)
  })
  it('verweigert fremde Ziele, geänderte Basis, geänderte Quelle und externe Abschlüsse vor dem Schreiben', async () => {
    const { git, pr, action, gh } = await setup()
    expect(await git.run('env', pr, { ...action, repository: 'other/name' })).toEqual({ reason: 'forbidden' })
    expect(await git.run('env', pr, { ...action, base: head })).toEqual({ reason: 'stale' })
    expect(await git.run('env', pr, { ...action, head: base })).toEqual({ reason: 'stale' })
    gh.mockResolvedValueOnce({ ...entry(1), state: 'closed' })
    expect(await git.run('env', pr, action)).toEqual({ reason: 'blocked' })
    expect(gh.mock.calls.every(([args]) => !args.includes('-X'))).toBe(true)
    expect(await git.run('env', pr, action)).toMatchObject({ value: { merged: true } })
    expect(gh.mock.calls.at(-1)?.[0]).toContain('sha=' + head)
  })
  it('veröffentlicht nur die freigegebenen Felder und bewahrt die lokale Identität', async () => {
    const { pr, action, gh } = await setup()
    const local = {
      ...pr,
      local: true,
      platform: null,
      notes: [{ text: 'Privat', createdAt: 1, head, resolved: false }]
    }
    gh.mockResolvedValueOnce({ object: { sha: head } })
      .mockResolvedValueOnce({ object: { sha: base } })
      .mockResolvedValueOnce({ login: 'Luis' })
      .mockResolvedValueOnce({ ...entry(1), draft: true, head: { ...entry(1).head, repo: { full_name: repository } } })
    expect(await createGitHubClient(gh).publish(repository, local, { ...action, kind: 'publish' })).toMatchObject({
      value: { id: pr.id, platform: { kind: 'github', number: 1, draft: true } }
    })
    const payload = gh.mock.calls.at(-1)?.[0]
    expect(payload).toContain('body=Beschreibung')
    expect(payload?.join(' ')).not.toContain('Privat')
  })
  it('meldet den Ausfall statt eine Teilliste zu liefern', async () => {
    const { git, gh } = await setup()
    gh.mockResolvedValueOnce({ login: 'Luis' }).mockResolvedValueOnce(undefined)
    expect(await git.sync('env')).toEqual({ reason: 'offline' })
  })
})

describe('Vollständiger Prüfstand vor Freigabe und Merge', () => {
  it('berücksichtigt auch die zweite Seite der Dateien, Kommentare und Checks', async () => {
    const { git, pr, action } = await setup((path) => {
      const count = path.endsWith('page=1') ? 100 : 1
      const page = Array.from({ length: count }, (_, i) => (count === 100 ? i + 1 : 101))
      if (path === root + '/pulls/1') return { ...entry(1), comments: 101, changed_files: 101, additions: 101 }
      if (path.includes('/check-runs'))
        return {
          total_count: 101,
          check_runs: page.map((id) => ({ ...job, id, conclusion: id === 101 ? 'failure' : 'success' }))
        }
      if (path.includes('/files')) return page.map((id) => ({ ...file, filename: 'file' + id }))
      if (path.includes('/issues/1/comments')) return page.map((id) => ({ ...comment, id }))
    })
    const answer = await git.inspect('env', pr)
    if ('reason' in answer) throw Error(answer.reason)
    expect(answer.value.diff).toContain('file101')
    expect(answer.value.comments).toHaveLength(101)
    expect(answer.value.checks).toHaveLength(101)
    expect(answer.value.checksPassed).toBe(false)
    expect(await git.run('env', pr, action)).toEqual({ reason: 'blocked' })
  })
  it.each([null, [], [file, file], [{ filename: 'file' }]].map((value) => ({ value })))(
    'verweigert eine fehlende oder abgeschnittene Dateiliste (%j)',
    async ({ value }) => {
      const { git, pr } = await setup((path) => (path.includes('/files') ? value : undefined))
      expect(await git.inspect('env', pr)).toEqual({ reason: 'unavailable' })
    }
  )
  it.each([
    ['ohne Diff (Bild, zu groß)', { filename: 'bild.png', additions: 0, deletions: 0 }],
    ['mit leerem Diff', { ...file, patch: '' }],
    ['mit abgeschnittenem Diff', { ...file, additions: 3 }]
  ])('eine Datei %s verdeckt die übrigen Angaben nicht und steht als unvollständig da', async (_name, broken) => {
    const second = { ...file, filename: 'zweite' }
    const { git, pr } = await setup((path) => {
      if (path === root + '/pulls/1') return { ...entry(1), changed_files: 2, additions: 1 + broken.additions }
      return path.includes('/files') ? [broken, second] : undefined
    })
    const answer = await git.inspect('env', pr)
    if ('reason' in answer) throw Error(answer.reason)
    expect(answer.value).toMatchObject({
      incomplete: true,
      checks: [{ name: 'CI', state: 'passed' }],
      comments: ['Kim · Feedback'],
      files: [
        { path: broken.filename, added: broken.additions, complete: false },
        { path: 'zweite', added: 1, removed: 0, lines: 2, complete: true }
      ]
    })
    expect(answer.value.diff).toContain('zweite\n' + file.patch)
  })
  it('hält den Prüfstand für unvollständig, wenn die Summe der Zeilen nicht zum PR passt', async () => {
    const { git, pr } = await setup((path) => (path === root + '/pulls/1' ? { ...entry(1), additions: 2 } : undefined))
    expect(await git.inspect('env', pr)).toMatchObject({ value: { incomplete: true } })
  })
  it('nennt zu einem Kommentar am Code Datei und Zeile, auch wenn die Zeile inzwischen fehlt', async () => {
    const at = { ...comment, id: 7, path: 'src/a.ts' }
    const { git, pr } = await setup((path) => {
      if (path === root + '/pulls/1') return { ...entry(1), review_comments: 2 }
      if (!path.includes('/pulls/1/comments')) return
      return [
        { ...at, line: 12 },
        { ...at, id: 8, line: null, original_line: 9 }
      ]
    })
    const answer = await git.inspect('env', pr)
    if ('reason' in answer) throw Error(answer.reason)
    expect(answer.value.messages?.map(({ place }) => place)).toEqual([undefined, 'src/a.ts:12', 'src/a.ts:9'])
  })
  it('rät keine Dauer, solange eine Prüfung läuft oder Zeiten fehlen', async () => {
    const running = { ...job, status: 'in_progress', conclusion: null, completed_at: null }
    const { git, pr } = await setup((path) =>
      path.includes('/check-runs') ? { total_count: 1, check_runs: [running] } : undefined
    )
    expect(await git.inspect('env', pr)).toMatchObject({ value: { runs: [{ name: 'CI', result: 'in_progress' }] } })
  })
  it('behält den lokalen Vergleich und nennt den Grund, wenn GitHub fehlt oder abweicht', async () => {
    const { pr, gh } = await setup()
    const client = createGitHubClient(gh)
    const local = { head, base, diff: 'lokal', dirty: false, commits: [], checks: [], comments: [] }
    expect(await client.inspect(repository, pr, { ...local, head: base })).toMatchObject({
      value: { diff: 'lokal', remoteProblem: 'differs' }
    })
    const complete = gh.getMockImplementation()!
    gh.mockImplementation(async (args) => (args[3]?.includes('/check-runs') ? undefined : complete(args)))
    expect(await client.inspect(repository, pr, local)).toEqual({ value: { ...local, remoteProblem: 'unavailable' } })
    gh.mockImplementation(async () => undefined)
    expect(await client.inspect(repository, pr, local)).toEqual({ value: { ...local, remoteProblem: 'signed-out' } })
  })
  it('unterscheidet offline und nicht angemeldet', async () => {
    const { git, pr, gh } = await setup()
    gh.mockImplementation(async (args) => (args[0] === 'auth' ? true : undefined))
    expect(await git.inspect('env', pr)).toEqual({ reason: 'offline' })
    gh.mockImplementation(async () => undefined)
    expect(await git.inspect('env', pr)).toEqual({ reason: 'signed-out' })
  })
  it.each([
    { total_count: 0, check_runs: [] },
    { total_count: 2, check_runs: [job] },
    { total_count: 1, check_runs: [{ ...job, status: 'in_progress' }] }
  ])('verweigert den Merge ohne vollständige grüne Checks (%j)', async (response) => {
    const { git, pr, action } = await setup((path) => (path.includes('/check-runs') ? response : undefined))
    expect(await git.run('env', pr, action)).toEqual({ reason: 'blocked' })
  })
  it('verweigert den Merge nach einem Kontowechsel', async () => {
    const { git, pr, action } = await setup()
    expect(await git.run('env', pr, { ...action, login: 'Eve' })).toEqual({ reason: 'forbidden' })
  })
})
