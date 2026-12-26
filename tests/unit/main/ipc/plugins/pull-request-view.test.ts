// Die Fähigkeiten `pull-request-view` und `pull-request-sessions` der Erweiterung Pull Requests (remote-control/12, 13):
// Liste ohne Netz, Einzelheiten erst auf Nachfrage, Ort und Verknüpfung, nichts davon nach dem Abschalten.
import { expect, it, vi } from 'vitest'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { pullRequestsMain } from '@src/main/ipc/plugins/pull-requests'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { newRecord, writeRecord } from '@src/main/pull-requests/records'
import { pullRequestSessions } from '@src/main/ipc/plugins/pull-requests/sessions'
import type { PullRequestGit } from '@src/main/ports/pull-request-git'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeGit } from '@tests/fakes/git'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

const root = absolutePath('/shop')
const ticket = '.scratch/export/issues/04-csv.md'

function setup() {
  const pr = newRecord('pr-csv', {
    title: 'CSV-Export',
    description: 'Exportiert Listen.',
    branch: 'csv',
    base: 'main',
    tickets: [ticket],
    contextId: 'a'
  })
  const without = { ...pr, id: 'pr-ohne', branch: 'ohne' }
  const done = { ...pr, id: 'pr-alt', branch: 'alt', merged: true }
  const git = fakeGit()
  git.workflow.listWorktrees = async () => ({
    value: 'worktree /shop\nHEAD ' + 'a'.repeat(40) + '\nbranch refs/heads/csv\n\n'
  })
  git.nativeFolders.list = async () => ({ value: [{ path: root, key: 'k', busy: false }] })
  const remote = {
    inspect: vi.fn<PullRequestGit['inspect']>(async () => ({ reason: 'offline' })),
    sync: vi.fn<PullRequestGit['sync']>(),
    run: vi.fn<PullRequestGit['run']>(),
    interact: vi.fn<NonNullable<PullRequestGit['interact']>>()
  }
  const { appData } = memoryAppData()
  const core = {
    git,
    files: memoryFiles({
      '.minimap/pull-requests/pr-csv.md': writeRecord(pr),
      '.minimap/pull-requests/pr-ohne.md': writeRecord(without),
      '.minimap/pull-requests/pr-alt.md': writeRecord(done),
      [ticket]: '# 04: CSV schreiben\n\n**Status:** resolved\n'
    }),
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    workContexts: { projectId: async () => ({ value: 'projekt' }) },
    board: {},
    boardConfig: { read: (_root: string, defaults: unknown) => ({ value: defaults }) },
    ports: { pullRequestGit: remote },
    autopilot: { touch: vi.fn() },
    settings: { get: () => 5, onSet: () => () => {} },
    registry: { environmentOf: () => null }
  }
  const capabilities = createCapabilities(() => ['pull-requests'])
  let running = new Map() as ReturnType<typeof startSwitched>
  routeHarness((router) => {
    running = startSwitched([pullRequestsMain], router, core as never, { error: vi.fn() }, { capabilities })
  })
  return {
    remote,
    core,
    git,
    view: () => capabilities.get('pull-request-view'),
    sessions: () => capabilities.get('pull-request-sessions'),
    handover: () => capabilities.get('pull-request-handover'),
    off: () => running.get('pull-requests')!.dispose()
  }
}

it('liest die offenen Pull Requests vom Rechner, ohne GitHub zu fragen', async () => {
  const { view, remote } = setup()
  expect(await view()!.list({ root })).toEqual({
    value: {
      project: 'projekt',
      items: [
        expect.objectContaining({ id: 'pr-csv', title: 'CSV-Export', updatedAt: expect.any(Number) }),
        expect.objectContaining({ id: 'pr-ohne' })
      ],
      branches: [],
      syncedAt: null
    }
  })
  for (const call of Object.values(remote)) expect(call).not.toHaveBeenCalled()
})

it('zeigt ohne GitHub Beschreibung und Tickets mit Spalte und nennt den Grund', async () => {
  const { view, remote } = setup()
  const read = await view()!.read({ root, id: 'pr-csv' })
  expect(read).toMatchObject({
    value: {
      glance: { id: 'pr-csv' },
      view: {
        description: expect.stringContaining('Exportiert Listen.'),
        tickets: { items: [{ name: 'export/04 CSV schreiben', state: 'Geschlossen' }], total: 1 },
        problem: 'offline'
      }
    }
  })
  expect(remote.inspect).toHaveBeenCalledOnce()
  expect(await view()!.read({ root, id: 'fremd' })).toEqual({ reason: 'missing' })
})

it('gleicht im Hintergrund ab, zählt die Tickets am Commit und lässt den Stand am Rechner gültig', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    const { view, remote, core } = setup()
    const platform = {
      kind: 'github' as const,
      number: 7,
      url: '',
      draft: true,
      head: 'c'.repeat(40),
      labels: ['autopilot'],
      author: 'kim',
      repository: 'org/shop'
    }
    const far = {
      ...newRecord('github-7', {
        title: 'Suche',
        description: '',
        branch: 's',
        base: 'main',
        tickets: [],
        contextId: ''
      }),
      description: 'Text\n\n<!-- minimap-pr: pr-suche -->',
      local: false,
      platform
    }
    const record = writeRecord({
      ...far,
      id: 'pr-suche',
      description: 'Suche',
      platform: null,
      tickets: [ticket, ticket.replace('04', '05')]
    })
    const refresh = vi.fn<NonNullable<PullRequestGit['refresh']>>(async () => ({
      value: { items: [far], login: 'kim' }
    }))
    const texts = vi.fn<NonNullable<PullRequestGit['texts']>>(async (_env, files) =>
      files.map(({ path }) =>
        path.startsWith('.minimap/') ? record : path.includes('/04-') ? '# 04: A\n\n**Status:** resolved\n' : undefined
      )
    )
    Object.assign(remote, { refresh, texts })
    const before = core.prProfile.records.read()
    expect(await view()!.refresh({ root })).toEqual({ value: {} })
    const listed = await view()!.list({ root })
    expect(listed).toMatchObject({ value: { syncedAt: Date.now() } })
    expect('value' in listed && listed.value.items.find(({ id }) => id === 'github-7')).toMatchObject({
      handover: 'queued',
      progress: { built: 1, total: 2 }
    })
    expect(core.prProfile.records.read()).toEqual(before)
    // Derselbe Commit wird nicht noch einmal gelesen, und zu früh fragt niemand GitHub.
    await view()!.refresh({ root })
    expect(refresh).toHaveBeenCalledOnce()
    // Wer es jetzt will, wartet die Pause nicht ab, löst aber auch kein Dauerfeuer aus.
    await view()!.refresh({ root, now: true })
    expect(refresh).toHaveBeenCalledOnce()
    vi.setSystemTime(Date.now() + 4_000)
    await Promise.all([view()!.refresh({ root, now: true }), view()!.refresh({ root, now: true })])
    expect(refresh).toHaveBeenCalledTimes(2)
    const synced = Date.now()
    vi.setSystemTime(synced + 26_000)
    refresh.mockResolvedValueOnce({ reason: 'limited' })
    await view()!.refresh({ root })
    expect(await view()!.list({ root })).toMatchObject({ value: { syncedAt: synced, problem: 'limited' } })
    vi.setSystemTime(synced + 52_000)
    await view()!.refresh({ root })
    expect(await view()!.list({ root })).not.toHaveProperty('value.problem')
    expect(texts).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})

it('lässt weg, was GitHub nicht mehr als offen nennt, auch wenn der Datensatz hier das noch sagt', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    const { view, remote, core } = setup()
    const linked = (number: number, title: string) => ({
      ...newRecord('pr-' + number, { title, description: '', branch: title, base: 'main', tickets: [], contextId: '' }),
      platform: {
        kind: 'github' as const,
        number,
        url: `https://github.com/org/shop/pull/${number}`,
        draft: true,
        head: 'c'.repeat(40),
        labels: [],
        author: 'kim',
        repository: 'org/shop'
      }
    })
    const save = async (number: number, title: string) => {
      const path = entryPath(`.minimap/pull-requests/pr-${number}.md`)
      await core.files.writeText(root, path, writeRecord(linked(number, title)), 'absent')
    }
    const shown = async () => {
      const listed = await view()!.list({ root })
      return 'value' in listed ? listed.value.items.map(({ title }) => title).sort() : listed
    }
    await save(3, 'Gemergt')
    await save(7, 'Offen')
    const items = [{ ...linked(7, 'Offen'), id: 'github-7', local: false }]
    Object.assign(remote, { refresh: async () => ({ value: { items, login: 'kim' } }), texts: async () => [] })
    expect(await shown()).toEqual(['CSV-Export', 'CSV-Export', 'Gemergt', 'Offen'])
    vi.setSystemTime(Date.now() + 1000)
    await view()!.refresh({ root })
    expect(await shown()).toEqual(['CSV-Export', 'CSV-Export', 'Offen'])
    // Nach dem Abgleich angelegt: Den kann GitHub noch nicht genannt haben.
    vi.setSystemTime(Date.now() + 1000)
    await save(9, 'Neu')
    expect(await shown()).toEqual(['CSV-Export', 'CSV-Export', 'Neu', 'Offen'])
  } finally {
    vi.useRealTimers()
  }
})

it('übergibt an den Autopiloten, prüft den frischen Stand und zeigt es in der nächsten Liste', async () => {
  const { view, handover, remote } = setup()
  const platform = {
    ...{ kind: 'github' as const, number: 7, url: '', draft: true },
    ...{ head: 'c'.repeat(40), author: 'kim', repository: 'org/shop' }
  }
  const signals = { ci: 'passed', requested: false, changesRequested: false, unresolved: 0, partial: false } as const
  const base = newRecord('github-7', {
    title: 'Suche',
    description: '',
    branch: 's',
    base: 'main',
    tickets: [],
    contextId: ''
  })
  const pull = (labels: string[], description = `## Tickets\n\n- \`${ticket}\``) => ({
    ...base,
    description,
    local: false,
    platform: { ...platform, labels }
  })
  const known = { ...pull([]), platform: { ...platform, labels: [], signals } }
  const hand = vi.fn<NonNullable<PullRequestGit['handOver']>>(async (_env, { move, may }) => {
    if (move === 'give' && !may(pull([]))) return { reason: 'open' }
    return { value: pull(move === 'give' ? ['autopilot'] : []) }
  })
  Object.assign(remote, {
    refresh: async () => ({ value: { items: [known], login: 'kim' } }),
    texts: async () => ['# 04: A'],
    handOver: hand
  })
  await view()!.refresh({ root })
  const row = async () => {
    const listed = await view()!.list({ root })
    return 'value' in listed ? listed.value.items.find(({ id }) => id === 'github-7') : undefined
  }
  expect(await row()).toMatchObject({ ready: true, ci: 'passed' })
  expect(await handover()!.hand({ root, id: 'github-7', move: 'give' })).toEqual({ value: true })
  expect(hand.mock.calls[0]![1].number).toBe(7)
  expect(await row()).toMatchObject({ handover: 'queued', ci: 'passed' })
  expect(await row()).not.toHaveProperty('ready')
  await handover()!.hand({ root, id: 'github-7', move: 'take-back' })
  expect(await row()).toMatchObject({ ready: true })
  // Inzwischen steht auf GitHub wieder eine Frage.
  hand.mockImplementationOnce(async (_env, { may }) =>
    may(pull([], '## Offene Fragen\n\n- Name?')) ? { value: pull(['autopilot']) } : { reason: 'open' }
  )
  expect(await handover()!.hand({ root, id: 'github-7', move: 'give' })).toEqual({ reason: 'open' })
  expect(await handover()!.hand({ root, id: 'fremd', move: 'give' })).toEqual({ reason: 'missing' })
})

it('nennt die Frage aus dem ersten ungebauten Ticket am Stand von GitHub, sonst keine', async () => {
  const { view, handover, remote } = setup()
  const paths = ['01-a', '02-b', '03-c'].map((name) => `.scratch/export/issues/${name}.md`)
  const pull = {
    ...newRecord('github-7', {
      title: 'Suche',
      description: `## Tickets\n\n${paths.map((path) => `- \`${path}\``).join('\n')}`,
      branch: 's',
      base: 'main',
      tickets: [],
      contextId: ''
    }),
    local: false,
    platform: {
      kind: 'github' as const,
      number: 7,
      url: '',
      draft: true,
      head: 'c'.repeat(40),
      author: 'kim',
      repository: 'org/shop',
      labels: ['autopilot', 'autopilot:question']
    }
  }
  const hand = vi.fn<NonNullable<PullRequestGit['handOver']>>(async () => ({ value: pull }))
  Object.assign(remote, {
    refresh: async () => ({ value: { items: [pull], login: 'kim' } }),
    texts: async () => [
      '# 01: A\n\n**Status:** resolved\n\n## Comments\n\n**Frage:** Längst erledigt?',
      '# 02: B\n\n## Comments\n\n**Frage:** Alt?\n\nJa.\n\n**Frage:** Welches Format?\n- CSV\n- JSON\n\nMehr dazu später.',
      '# 03: C\n\n## Comments\n\n**Frage:** Noch nicht dran?'
    ],
    handOver: hand
  })
  await view()!.refresh({ root })
  const question = 'Welches Format?\n- CSV\n- JSON'
  const listed = await view()!.list({ root })
  const row = 'value' in listed && listed.value.items.find(({ id }) => id === 'github-7')
  expect(row).toMatchObject({ handover: 'question', question })
  const answer = { value: { handover: 'question', question, title: 'Suche', branch: 's', number: 7 } }
  expect(await handover()!.asked({ root, id: 'github-7' })).toEqual(answer)
  expect(hand.mock.calls.map(([, { move }]) => move)).toEqual(['check'])
  for (const [labels, state] of [
    [['autopilot', 'autopilot:running'], 'running'],
    [[], null]
  ] as const) {
    hand.mockResolvedValueOnce({ value: { ...pull, platform: { ...pull.platform, labels: [...labels] } } })
    expect(await handover()!.asked({ root, id: 'github-7' })).toMatchObject({
      value: { handover: state, question: '' }
    })
  }
  expect(await handover()!.asked({ root, id: 'fremd' })).toEqual({ reason: 'missing' })
})

it('bietet nach dem Abschalten nichts mehr an', () => {
  const { view, sessions, handover, off } = setup()
  expect([view(), sessions(), handover()]).not.toContain(undefined)
  off()
  expect([view(), sessions(), handover()]).toEqual([undefined, undefined, undefined])
})

it('nennt den Worktree, in dem der Branch jetzt liegt, und die verknüpften Sessions, ohne GitHub zu fragen', async () => {
  const { sessions, remote, git } = setup()
  const offer = sessions()!
  expect(await offer.place({ root, id: 'pr-csv' })).toEqual({
    value: { worktree: '/shop', branch: 'csv', sessions: [] }
  })
  expect(await offer.place({ root, id: 'pr-ohne' })).toEqual({
    value: { worktree: null, branch: 'ohne', sessions: [] }
  })
  for (const id of ['pr-alt', 'fremd']) expect(await offer.place({ root, id })).toEqual({ reason: 'missing' })
  // Derselbe Ordner, inzwischen auf einem anderen Branch.
  git.workflow.listWorktrees = async () => ({
    value: 'worktree /shop\nHEAD ' + 'a'.repeat(40) + '\nbranch refs/heads/anderer\n\n'
  })
  expect(await offer.place({ root, id: 'pr-csv' })).toEqual({ value: { worktree: null, branch: 'csv', sessions: [] } })
  for (const call of Object.values(remote)) expect(call).not.toHaveBeenCalled()
})

it('findet den Worktree auch für einen Pull Request, den der Rechner nur von GitHub kennt, nie für einen Fork', async () => {
  const { view, sessions, remote } = setup()
  const known = (number: number, fork?: true) => ({
    ...newRecord(`github-${number}`, {
      title: 'Idee',
      description: '',
      branch: 'csv',
      base: 'main',
      tickets: [],
      contextId: ''
    }),
    local: false,
    platform: {
      kind: 'github' as const,
      number,
      url: '',
      draft: true,
      head: 'c'.repeat(40),
      labels: [],
      author: 'kim',
      repository: 'org/shop',
      ...(fork && { fork })
    }
  })
  Object.assign(remote, {
    refresh: async () => ({ value: { items: [known(7), known(8, true)], login: 'kim' } }),
    texts: async () => []
  })
  await view()!.refresh({ root })
  const at = (id: string) => sessions()!.place({ root, id })
  expect(await at('github-7')).toEqual({ value: { worktree: '/shop', branch: 'csv', sessions: [] } })
  expect(await at('github-8')).toEqual({ value: { worktree: null, branch: 'csv', fork: true, sessions: [] } })
})

it('verknüpft eine Session einmal, auch bei zwei Aufrufen, und keine mit einem fehlenden Pull Request', async () => {
  const offer = setup().sessions()!
  const link = (id: string, session: string) => offer.link({ root, id, session })
  expect([await link('pr-csv', 's1'), await link('pr-csv', 's1'), await link('pr-csv', 's2')]).toEqual([
    { value: true },
    { value: true },
    { value: true }
  ])
  expect(await offer.place({ root, id: 'pr-csv' })).toMatchObject({ value: { sessions: ['s1', 's2'] } })
  expect(await link('fremd', 's1')).toEqual({ reason: 'missing' })
})

it('wartet mit der Verknüpfung, solange eine andere Aktion läuft, aber nicht endlos', async () => {
  const list = vi.fn(async () => ({ reason: 'busy' as const }))
  const wait = vi.fn(async () => undefined)
  const offer = pullRequestSessions({ list, change: vi.fn(), place: vi.fn(), places: vi.fn() }, wait)
  expect(await offer.link({ root, id: 'pr-csv', session: 's1' })).toEqual({ reason: 'busy' })
  expect(list).toHaveBeenCalledTimes(4)
  expect(wait.mock.calls).toEqual([[200], [600], [1500]])
})
