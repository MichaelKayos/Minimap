/** Übergabe an den Autopiloten und zurück gegen ein nachgestelltes GitHub (remote-control/23). */
import { describe, expect, it, vi } from 'vitest'
import type { GitHubCall } from '@src/main/adapters/github-cli/command'
import type { HandoverOrder } from '@src/main/ports/pull-request-git'
import { handOver } from '@src/main/adapters/github-cli/handover'

const repository = 'org/demo'
const claim = 'refs/minimap/claims/pr-12'

/** `before`: geschieht, unmittelbar bevor GitHub diesen Aufruf ausführt, etwa durch einen anderen Rechner. */
function github({ labels = [] as string[], refs = [] as string[], from = repository } = {}) {
  const state = { labels: new Set(labels), refs: new Set(refs), online: true, signedIn: true, writable: true }
  const before = new Map<string, () => void>()
  const calls: string[] = []
  const pull = () => ({
    number: 12,
    title: 'CSV',
    body: null,
    draft: true,
    state: 'open',
    merged_at: null,
    user: { login: 'kim' },
    labels: [...state.labels].map((name) => ({ name })),
    head: { ref: 'csv', sha: 'a'.repeat(40), repo: { full_name: from } },
    base: { ref: 'main', sha: 'f'.repeat(40), repo: { full_name: repository } }
  })
  function write(call: string) {
    if (!state.writable) return undefined
    if (call.startsWith('POST')) state.labels.add('autopilot')
    if (call.startsWith('DELETE')) state.labels.delete(decodeURIComponent(call.split('/').at(-1)!))
    return []
  }
  const gh = vi.fn<GitHubCall>(async (args) => {
    if (args[0] === 'auth') return state.signedIn || undefined
    const at = args.indexOf('-X')
    const call = `${at < 0 ? 'GET' : args[at + 1]} ${args[3]!.replace(`repos/${repository}/`, '')}`
    before.get(call)?.()
    calls.push(call)
    if (!state.online || !state.signedIn) return undefined
    if (call.startsWith('GET git/matching-refs/')) return [...state.refs].map((ref) => ({ ref, object: { sha: 'c' } }))
    return call === 'GET pulls/12' ? pull() : write(call)
  })
  const hand = (move: HandoverOrder['move'], may = () => true) => handOver(gh, repository, { number: 12, move, may })
  const writes = () => calls.filter((call) => !call.startsWith('GET'))
  return { state, before, hand, writes }
}

describe('Übergeben', () => {
  it('setzt das Label und nennt den neuen Stand', async () => {
    const { hand, writes, state } = github()
    expect(await hand('give')).toMatchObject({ value: { platform: { number: 12, labels: ['autopilot'] } } })
    expect([...state.labels]).toEqual(['autopilot'])
    expect(await hand('give')).toMatchObject({ value: {} })
    expect(writes()).toEqual(['POST issues/12/labels'])
  })

  it('entscheidet am frischen Stand und nie für einen Fork', async () => {
    const open = github()
    expect(await open.hand('give', () => false)).toEqual({ reason: 'open' })
    const fork = github({ from: 'fremd/demo' })
    expect(await fork.hand('give')).toEqual({ reason: 'fork' })
    expect([open.writes(), fork.writes()]).toEqual([[], []])
  })

  it.each([
    ['github', { online: false }],
    ['signed-out', { signedIn: false }],
    ['rights', { writable: false }]
  ])('nennt „%s“ als Grund', async (reason, part) => {
    const { hand, state } = github()
    Object.assign(state, part)
    expect(await hand('give')).toEqual({ reason })
  })

  it('sagt, wenn offen ist, ob es ankam', async () => {
    const { hand, state, before } = github()
    before.set('POST issues/12/labels', () => (state.online = false))
    expect(await hand('give')).toEqual({ reason: 'uncertain' })
  })
})

describe('Zurücknehmen', () => {
  it('entfernt das Label; doppelt schadet nicht', async () => {
    const { hand, writes, state } = github({ labels: ['autopilot'], refs: ['refs/minimap/claims/pr-120'] })
    expect(await hand('take-back')).toMatchObject({ value: { platform: { labels: [] } } })
    expect(await hand('take-back')).toMatchObject({ value: {} })
    expect(writes()).toEqual(['DELETE issues/12/labels/autopilot'])
    expect(state.labels.size).toBe(0)
  })

  it.each([
    ['beansprucht', { labels: ['autopilot'], refs: [claim] }],
    ['in Arbeit', { labels: ['autopilot', 'autopilot:running'] }],
    ['mit Frage', { labels: ['autopilot', 'autopilot:question'] }]
  ])('ändert nichts, wenn ein Rechner angefangen hat: %s', async (_name, part) => {
    const { hand, writes } = github(part)
    expect(await hand('take-back')).toEqual({ reason: 'started' })
    expect(writes()).toEqual([])
  })

  it('stellt das Label wieder her, wenn ein Rechner im selben Augenblick beansprucht', async () => {
    const { hand, state, before } = github({ labels: ['autopilot'] })
    before.set('DELETE issues/12/labels/autopilot', () => state.refs.add(claim))
    expect(await hand('take-back')).toEqual({ reason: 'started' })
    expect([...state.labels]).toEqual(['autopilot'])
  })
})

describe('Nach einer Frage', () => {
  const asking = { labels: ['autopilot', 'autopilot:question'], refs: [claim] }

  it('macht der Autopilot weiter, sobald ihr Label weg ist; mehr ändert sich nicht', async () => {
    const { hand, writes, state } = github(asking)
    expect(await hand('resume')).toMatchObject({ value: { platform: { labels: ['autopilot'] } } })
    expect(await hand('resume')).toMatchObject({ value: {} })
    expect(writes()).toEqual(['DELETE issues/12/labels/autopilot%3Aquestion'])
    expect([...state.refs]).toEqual([claim])
  })

  it('zeigt das Nachsehen den frischen Stand und ändert nichts', async () => {
    const waiting = github(asking)
    expect(await waiting.hand('check')).toMatchObject({ value: { platform: { number: 12 } } })
    const working = github({ labels: ['autopilot', 'autopilot:running'], refs: [claim] })
    expect(await working.hand('check')).toMatchObject({
      value: { platform: { labels: ['autopilot', 'autopilot:running'] } }
    })
    expect([waiting.writes(), working.writes()]).toEqual([[], []])
  })
})
