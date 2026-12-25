import { it, expect, vi } from 'vitest'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { stackOrder } from '@src/shared/pr-dependencies'
const repository = 'org/project'
const head = 'a'.repeat(40)
const identity = { repository, number: 4, login: 'Ada', head }
const current = {
  id: 71,
  run_number: 14,
  run_attempt: 2,
  name: 'Prüfung',
  head_sha: head,
  event: 'push',
  status: 'completed',
  conclusion: 'failure',
  created_at: '2026-01-03'
}
const command = { ...identity, run: 71, attempt: 2 }
function setup() {
  const branch = { ref: 'main', sha: head, repo: { full_name: repository } }
  const pr = {
    number: 4,
    title: 'Ansicht',
    body: null,
    draft: false,
    state: 'open',
    merged_at: null,
    user: null,
    labels: [],
    base: branch,
    head: branch
  }
  const gh = vi.fn(async (args: string[]) => {
    if (args[0] === 'run') return 'token=geheim'
    const path = args[3]!
    if (path === 'user') return { login: 'Ada' }
    if (path.endsWith('/pulls/4')) return pr
    if (path.includes('head_sha=')) return { workflow_runs: [current], total_count: 1 }
    if (path.endsWith('/71')) return current
    return args.at(-1) === '--silent'
  })
  const request = createGitHubClient(gh).workflows!
  return { gh, request }
}
it('liest Läufe und maskiert die Fehlerausgabe des richtigen Versuchs', async () => {
  const { request } = setup()
  expect(await request(repository, { op: 'list', ...identity })).toMatchObject({
    value: { runs: [current], more: false }
  })
  expect(await request(repository, { ...command, op: 'logs' })).toMatchObject({ value: { text: 'token=•••' } })
})
it('verweigert fremde Konten, frühere Versuche und veränderte Köpfe vor dem Start', async () => {
  const { request, gh } = setup()
  for (const changed of [
    { login: 'Lin' },
    { repository: 'org/other' },
    { head: 'b'.repeat(40) },
    { attempt: 1 },
    { run: 7 }
  ]) {
    expect(await request(repository, { ...command, ...changed, op: 'rerun' })).toHaveProperty('reason')
  }
  expect(gh.mock.calls.some(([args]) => args.includes('POST'))).toBe(false)
  for (const op of ['failed', 'rerun'] as const)
    expect(await request(repository, { ...command, op })).toEqual({ value: { kind: 'queued' } })
  expect(gh.mock.calls.filter(([args]) => args.includes('POST')).map(([args]) => args[3])).toEqual([
    'repos/org/project/actions/runs/71/rerun-failed-jobs',
    'repos/org/project/actions/runs/71/rerun'
  ])
})
it('ordnet parallele Stufen, explizite Blocker und unauflösbare Kreise getrennt ein', () => {
  const make = (id: string, base: string, blockers: string[] = []) => ({
    id,
    branch: id,
    base,
    blockers,
    platform: null
  })
  const rows = stackOrder([make('c', 'a', ['b']), make('b', 'main'), make('a', 'main'), make('x', 'y'), make('y', 'x')])
  expect(rows.map((row) => [row.item.id, row.level])).toEqual([
    ['b', 1],
    ['a', 1],
    ['c', 2],
    ['x', null],
    ['y', null]
  ])
})
