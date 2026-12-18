import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { Session } from '@src/shared/session'
import {
  activeFilterWords,
  droppedFilters,
  filterMenu,
  fittedCount,
  identityFiltered,
  menuSections,
  shownGroups
} from '@src/renderer/src/sessions/session-filter-menu'
import { matchesSession } from '@src/renderer/src/sessions/session-identity'
import { session } from '@tests/unit/builders'
import { RECENT_ENDED_MS, sessionsInTree } from '@src/renderer/src/sessions/session-tree'

type Identity = Pick<Session, 'kind' | 'status' | 'providerId' | 'accountNumber'>
const words = messagesFor('de')

/** Die neun Sessions des Clickdummys (`BASE_SESSIONS`): Anbieter, Art, Konto und Status. */
const nine: Identity[] = [
  { status: 'running', providerId: 'claude', kind: 'terminal' },
  { status: 'needs-you', providerId: 'claude', kind: 'terminal' },
  { status: 'running', providerId: 'codex', kind: 'native', accountNumber: 1 },
  { status: 'free', providerId: 'claude', kind: 'terminal' },
  { status: 'needs-you', providerId: 'claude', kind: 'native', accountNumber: 2 },
  { status: 'ended', providerId: 'codex', kind: 'native', accountNumber: 1 },
  { status: 'running', providerId: 'codex', kind: 'terminal' },
  { status: 'free', providerId: 'claude', kind: 'terminal' },
  { status: 'ended', providerId: 'claude', kind: 'terminal' }
]
/** 60 Sessions wie `buildData('60')`: die neun, dann reihum Status und Identität. */
const cycle = ['needs-you', 'running', 'running', 'running', 'free', 'free', 'free', 'ended', 'ended', 'ended'] as const
const identities: Omit<Identity, 'status'>[] = [
  { providerId: 'claude', kind: 'terminal' },
  { providerId: 'codex', kind: 'native', accountNumber: 1 },
  { providerId: 'claude', kind: 'terminal' },
  { providerId: 'claude', kind: 'native', accountNumber: 2 },
  { providerId: 'codex', kind: 'terminal' }
]
const sixty: Identity[] = [
  ...nine,
  ...Array.from({ length: 51 }, (_, at) => ({ ...identities[(at + 9) % 5]!, status: cycle[(at + 9) % 10]! }))
]
const onlyClaude: Identity[] = nine.map(({ status }) => ({ status, providerId: 'claude', kind: 'terminal' }))

const counts = (menu: ReturnType<typeof filterMenu>) => ({
  status: menu.statuses.map(({ value, count }) => `${value} ${count}`),
  ...Object.fromEntries(
    menu.groups.map(({ key, entries }) => [key, entries.map(({ value, count }) => `${value} ${count}`)])
  )
})

describe('matchesSession mit mehreren Status', () => {
  it('passt, wenn einer der gewählten Status passt; keiner gewählt heißt alle', () => {
    expect(matchesSession(nine[0]!, { status: ['needs-you', 'running'] })).toBe(true)
    expect(matchesSession(nine[3]!, { status: ['needs-you', 'running'] })).toBe(false)
    expect(matchesSession(nine[3]!, { status: [] })).toBe(true)
    expect(matchesSession({}, { status: ['unknown', 'free'] })).toBe(true)
  })
})

describe('Gruppen im Menü „Filtern“', () => {
  it('mit neun Sessions: Status, Anbieter, Art, Konto in dieser Reihenfolge, „Alle“ zuerst, Konto „Unbekannt“ vor den Nummern', () => {
    const menu = filterMenu(nine, { status: [] })
    expect(counts(menu)).toEqual({
      status: ['needs-you 2', 'running 3', 'free 2', 'ended 2'],
      provider: [' 9', 'claude 6', 'codex 3'],
      kind: [' 9', 'terminal 6', 'native 3'],
      account: ['0 9', '-1 6', '1 2', '2 1']
    })
    expect(menu.groups.map(({ entries }) => entries[0]!.checked)).toEqual([true, true, true])
  })

  it('zählt facettiert: jede Gruppe rechnet die anderen gesetzten Gruppen mit, nicht sich selbst', () => {
    const menu = filterMenu(sixty, { status: ['running'], provider: 'codex' })
    // Status: alle Codex-Sessions je Status; Anbieter: alle laufenden je Anbieter.
    const codex = sixty.filter((one) => one.providerId === 'codex')
    const running = sixty.filter((one) => one.status === 'running')
    expect(menu.statuses.map(({ count }) => count)).toEqual(
      ['needs-you', 'running', 'free', 'ended'].map((status) => codex.filter((one) => one.status === status).length)
    )
    expect(menu.groups[0]!.entries.map(({ count }) => count)).toEqual([
      running.length,
      running.filter((one) => one.providerId === 'claude').length,
      running.filter((one) => one.providerId === 'codex').length
    ])
    expect(menu.groups[1]!.entries[0]!.count).toBe(running.filter((one) => one.providerId === 'codex').length)
    expect(menu.statuses.find(({ value }) => value === 'running')).toMatchObject({ checked: true })
    expect(menu.groups[0]!.entries.find(({ value }) => value === 'codex')).toMatchObject({ checked: true })
  })

  it('mit nur Claude Code im Terminal ohne Konto steht nur der Status', () => {
    expect(filterMenu(onlyClaude, { status: [] }).groups).toEqual([])
    expect(shownGroups(onlyClaude).size).toBe(0)
  })

  it('ein Wert einer ausgeblendeten Gruppe fällt weg, ebenso ein Konto, das nicht mehr vorkommt', () => {
    expect(droppedFilters({ provider: 'codex', status: ['free'] }, shownGroups(onlyClaude))).toEqual({ provider: '' })
    expect(droppedFilters({ account: 7 }, shownGroups(nine))).toEqual({ account: 0 })
    expect(droppedFilters({ provider: 'codex', account: -1 }, shownGroups(nine))).toBeUndefined()
  })
})

describe('Chip „Filter aktiv: …“', () => {
  it('nennt die Werte in der Reihenfolge des Menüs, Konto ohne Nummer als „Konto unbekannt“', () => {
    expect(
      activeFilterWords({ status: ['ended', 'needs-you'], provider: 'claude', kind: 'native', account: -1 }, words)
    ).toEqual(['braucht dich', 'beendet', 'Claude Code', 'Chat', 'Konto unbekannt'])
    expect(activeFilterWords({ account: 2 }, words)).toEqual(['Konto 2'])
  })

  it('zeigt so viele Werte, wie ganz hineinpassen, mindestens einen', () => {
    expect(fittedCount(4, (shown) => shown <= 2)).toBe(2)
    expect(fittedCount(4, () => true)).toBe(4)
    expect(fittedCount(3, () => false)).toBe(1)
  })

  it('der leere Treffer unterscheidet reinen Statusfilter und andere Filter', () => {
    expect(identityFiltered({ status: ['free'] })).toBe(false)
    expect(identityFiltered({ status: ['free'], kind: 'native' })).toBe(true)
  })
})

describe('Zahlen im Menü wie der Baum nach der Wahl (app-rahmen/72)', () => {
  it('eine alte beendete Vorfahrin einer laufenden Session zählt nicht unter „beendet“, denn gewählt fiele sie weg', () => {
    const now = Date.now()
    const old = now - RECENT_ENDED_MS - 1000
    const sessions = [
      session({ id: 'eltern', status: 'ended', lastActivity: old, providerId: 'claude', kind: 'terminal' }),
      session({ id: 'kind', status: 'running', lastActivity: now, startedFrom: 'eltern', kind: 'terminal' }),
      session({ id: 'frisch', status: 'ended', lastActivity: now, providerId: 'codex', kind: 'native' })
    ]
    const inTree = (list: readonly Session[]) => sessionsInTree(list, now)
    const menu = filterMenu(sessions, {}, inTree)
    const ended = menu.statuses.find(({ value }) => value === 'ended')!
    expect(ended.count).toBe(1)
    const shownWithEnded = inTree(sessions.filter((one) => matchesSession(one, { status: ['ended'] })))
    expect(shownWithEnded).toHaveLength(ended.count)
    // „Alle“ einer Gruppe zählt, was der Baum ohne diese Gruppe zeigt: hier alle drei.
    expect(menu.groups.find(({ key }) => key === 'kind')!.entries[0]!.count).toBe(3)
  })
})

describe('Einträge des Menüs mit Wort und Klick (infrastructure/24)', () => {
  it('Status mit Häkchen, die Gruppen mit einer Wahl und zuletzt „Anzeige“ ohne Zahl; ein Klick ruft die passende Aktion', () => {
    const actions = { toggleStatus: vi.fn(), choose: vi.fn(), setGrouping: vi.fn() }
    const sections = menuSections(filterMenu(nine, { status: ['free'] }), words, 'flat', actions)
    expect(sections.map(({ key }) => key)).toEqual(['status', 'provider', 'kind', 'account', 'display'])
    const [status, provider, , , display] = sections
    expect(status!.items.find(({ key }) => key === 'free')).toMatchObject({
      role: 'menuitemcheckbox',
      word: words.status.session.free,
      checked: true,
      count: 2
    })
    expect(display!.items.map(({ word, checked, count }) => ({ word, checked, count }))).toEqual([
      { word: words.sessionFilters.grouped, checked: false, count: undefined },
      { word: words.sessionFilters.flat, checked: true, count: undefined }
    ])
    status!.items[0]!.pick()
    expect(actions.toggleStatus).toHaveBeenCalledWith('needs-you')
    provider!.items.find(({ key }) => key === 'codex')!.pick()
    expect(actions.choose).toHaveBeenCalledWith('provider', 'codex')
    display!.items[0]!.pick()
    expect(actions.setGrouping).toHaveBeenCalledWith('grouped')
  })
})
