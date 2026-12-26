/** Der Anspruch auf einen übergebenen Pull Request gegen ein nachgestelltes GitHub (remote-control/24). */
import { describe, expect, it } from 'vitest'
import type { GitHubCall } from '@src/main/adapters/github-cli/command'
import { handedPulls } from '@src/main/adapters/github-cli/handed-pulls'
import { handOver } from '@src/main/adapters/github-cli/handover'

const repository = 'org/demo'
const [mine, theirs] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222']
const ref = 'refs/minimap/claims/pr-12'
const head = 'a'.repeat(40)

function github({
  labels = ['autopilot'],
  from = repository,
  by = 'kim',
  role = 'write',
  draft = true,
  branch = 'csv'
} = {}) {
  const state = { labels: new Set(labels), refs: new Map<string, string>(), tag: false, open: true, online: true }
  const commits = new Map([[head, 'Anfang']])
  const calls: string[] = []
  /** Läuft einmal, unmittelbar bevor GitHub diesen Aufruf ausführt; `lost`: Die Antwort darauf geht verloren. */
  const before = new Map<string, () => void>()
  const lost = new Set<string>()
  const field = (args: string[], name: string) => args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1)

  function pull() {
    return {
      number: 12,
      title: 'CSV',
      body: 'Text',
      draft,
      state: state.open ? 'open' : 'closed',
      merged_at: null,
      user: { login: 'kim' },
      labels: [...state.labels].map((name) => ({ name })),
      head: { ref: branch, sha: head, repo: { full_name: from } },
      base: { ref: 'main', sha: 'f'.repeat(40), repo: { full_name: repository } }
    }
  }
  function write(method: string, path: string, args: string[]): unknown {
    if (path === 'git/commits') {
      const sha = String(commits.size).padStart(40, '0')
      commits.set(sha, field(args, 'message')!)
      return { sha, message: field(args, 'message'), tree: { sha: 'baum' } }
    }
    if (path === 'git/refs') {
      const [name, sha] = [field(args, 'ref')!, field(args, 'sha')!]
      if (state.refs.has(name)) return undefined
      state.refs.set(name, sha)
      return {}
    }
    if (path.startsWith('git/refs/')) return state.refs.delete(`refs/${path.slice(9)}`) || undefined
    if (method === 'POST') state.labels.add(field(args, 'labels[]')!)
    else state.labels.delete(decodeURIComponent(path.split('/').at(-1)!))
    return []
  }
  function read(path: string): unknown {
    if (path.startsWith('issues?'))
      return state.labels.has('autopilot') && state.open
        ? [{ number: 12, pull_request: {}, labels: pull().labels }]
        : []
    if (path === 'pulls/12') return pull()
    if (path.startsWith('git/matching-refs/'))
      return [...state.refs].map(([name, sha]) => ({ ref: name, object: { sha, type: state.tag ? 'tag' : 'commit' } }))
    if (path.startsWith('git/commits/')) {
      const sha = path.slice(12)
      return { sha, message: commits.get(sha), tree: { sha: 'baum' } }
    }
    if (path.startsWith('issues/12/events'))
      return [
        [{ event: 'labeled', actor: { login: 'admin' }, label: { name: 'autopilot' } }],
        [{ event: 'labeled', actor: { login: by }, label: { name: 'autopilot' } }]
      ]
    if (path === `collaborators/${by}/permission`) return { permission: role }
    throw new Error(path)
  }
  const gh: GitHubCall = async (args) => {
    if (args[0] === 'auth') return true
    const at = args.indexOf('-X')
    const [method, path] = [at < 0 ? 'GET' : args[at + 1]!, args[3]!.replace(`repos/${repository}/`, '')]
    await Promise.resolve()
    const call = `${method} ${path}`
    const hook = before.get(call)
    before.delete(call)
    hook?.()
    calls.push(call)
    if (!state.online) return undefined
    const answer = method === 'GET' ? read(path) : write(method, path, args)
    return lost.delete(call) ? undefined : answer
  }
  const claim = (id: string) => handedPulls(gh).claim(repository, 12, id)
  const writes = () => calls.filter((call) => !call.startsWith('GET'))
  return { state, before, lost, gh, claim, writes, pulls: handedPulls(gh) }
}

describe('Anspruch', () => {
  it('gehört bei zwei gleichzeitigen Rechnern genau einem', async () => {
    const { claim, state } = github()
    const results = await Promise.all([claim(mine), claim(theirs)])
    expect(results.filter((one) => one && 'value' in one)).toHaveLength(1)
    expect(results.filter((one) => one && 'reason' in one)).toEqual([{ reason: 'taken' }])
    expect(state.refs.size).toBe(1)
  })

  it('erkennt nach verlorener Antwort den eigenen und stellt keinen zweiten', async () => {
    const { claim, lost, writes } = github()
    lost.add('POST git/refs')
    expect(await claim(mine)).toMatchObject({ value: { number: 12, branch: 'csv', head } })
    expect(await claim(mine)).toMatchObject({ value: {} })
    expect(writes().filter((call) => call === 'POST git/refs')).toHaveLength(1)
    expect(await claim(theirs)).toEqual({ reason: 'taken' })
  })

  it('löst sich wieder, wenn jemand die Übergabe im selben Augenblick zurücknimmt', async () => {
    const { claim, before, state } = github()
    before.set('POST git/refs', () => state.labels.delete('autopilot'))
    expect(await claim(mine)).toEqual({ reason: 'withdrawn' })
    expect(state.refs.size).toBe(0)
  })

  it('und das Zurücknehmen enden nie beide erfolgreich', async () => {
    const { gh, claim, state } = github()
    const back = handOver(gh, repository, { number: 12, move: 'take-back', may: () => true })
    const [claimed, taken] = await Promise.all([claim(mine), back])
    expect(!!claimed && 'value' in claimed && 'value' in taken).toBe(false)
    if (claimed && 'value' in claimed) expect(state.labels.has('autopilot')).toBe(true)
  })

  it('weicht dem eines anderen Autopiloten und löst ihn nie (ADR 0052)', async () => {
    const { claim, pulls, state, writes } = github()
    Object.assign(state, { tag: true, refs: new Map([[ref, 'c'.repeat(40)]]) })
    expect(await pulls.waiting(repository)).toEqual([])
    expect(await claim(mine)).toEqual({ reason: 'taken' })
    expect(await pulls.release(repository, 12, mine, true)).toBe(true)
    expect(writes()).toEqual([])
  })

  it('bleibt offen, solange GitHub nicht antwortet', async () => {
    const { claim, state } = github()
    state.online = false
    expect(await claim(mine)).toBeUndefined()
  })
})

describe('Nie gestartet', () => {
  it.each([
    ['ein Label ohne Schreibrecht', { by: 'gast', role: 'read' }],
    ['ein Label mit dem Recht zu sortieren', { by: 'gast', role: 'triage' }],
    ['ein Fork', { from: 'fremd/demo' }],
    ['kein Entwurf mehr', { draft: false }],
    ['blockiert', { labels: ['autopilot', 'blocked'] }],
    ['schon in Arbeit', { labels: ['autopilot', 'autopilot:running'] }],
    ['ein Branch, der einen Befehl enthielte', { branch: 'x$(id)' }]
  ])('%s', async (_name, part) => {
    const { claim, pulls, writes } = github(part)
    expect(await pulls.waiting(repository)).toEqual([])
    expect(await claim(mine)).toEqual({ reason: 'withdrawn' })
    expect(writes()).toEqual([])
  })

  it('findet sonst den Pull Request, solange ihn niemand beansprucht', async () => {
    const { claim, pulls } = github()
    expect(await pulls.waiting(repository)).toEqual([12])
    await claim(mine)
    expect(await pulls.waiting(repository)).toEqual([])
  })
})

describe('Stand', () => {
  it('steht als Label da: arbeitet, braucht dich, arbeitet wieder', async () => {
    const { pulls, state } = github()
    expect(await pulls.show(repository, 12, 'running')).toBe(true)
    expect([...state.labels]).toEqual(['autopilot', 'autopilot:running'])
    expect(await pulls.show(repository, 12, 'question')).toBe(true)
    expect([...state.labels]).toEqual(['autopilot', 'autopilot:question'])
    expect(await pulls.state(repository, 12)).toBe('question')
    state.labels.delete('autopilot:question')
    expect(await pulls.state(repository, 12)).toBe('running')
    state.open = false
    expect(await pulls.state(repository, 12)).toBe('ended')
  })

  it('endet mit dem Anspruch; gescheitert bleibt der Pull Request für andere übergeben', async () => {
    const done = github()
    await done.claim(mine)
    await done.pulls.show(repository, 12, 'running')
    expect(await done.pulls.release(repository, 12, mine, true)).toBe(true)
    expect([done.state.labels.size, done.state.refs.size]).toEqual([0, 0])
    const failed = github()
    await failed.claim(mine)
    expect(await failed.pulls.release(repository, 12, mine, false)).toBe(true)
    expect([...failed.state.labels]).toEqual(['autopilot'])
  })

  it('löst nie den Anspruch eines anderen Rechners', async () => {
    const { claim, pulls, state } = github()
    await claim(theirs)
    await pulls.show(repository, 12, 'running')
    expect(await pulls.release(repository, 12, mine, true)).toBe(true)
    expect([state.refs.has(ref), state.labels.has('autopilot:running')]).toEqual([true, true])
  })
})
