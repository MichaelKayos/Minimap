/**
 * Die Momentaufnahme fürs Team (kosten/09): sicherer Dateiname aus dem Hostname, nur Zahlen und IDs mit der
 * Zuordnung je Session, Lesen über das Schema (Ungültiges fällt weg) und das Zusammenführen ohne doppelte Sessions.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { costs } from '@src/shared/contract/costs'
import { costDataOf, type CostDataInput } from '@src/shared/costs/cost-data'
import { builtInPrices } from '@src/shared/costs/price-file'
import {
  cleanMachineLabel,
  defaultMachineLabel,
  FALLBACK_MACHINE,
  machineFileName,
  readTeamSnapshot,
  teamInputOf,
  teamSnapshotOf,
  teamSnapshotSchema,
  type TeamSnapshot
} from '@src/shared/costs/team-snapshot'
import { costMetrics, dayBuckets, sessionUsage } from '@tests/fakes/cost-data'
import { sid } from '@tests/fakes/session-id'
import { feature, ticket } from '@tests/unit/builders'

const T1 = '.scratch/alpha/issues/01-anmelden.md'
const T2 = '.scratch/alpha/issues/02-abmelden.md'

function input(fields: Partial<CostDataInput> = {}): CostDataInput {
  return {
    usage: [
      sessionUsage('a', {
        own: dayBuckets('claude-x', ['2026-12-18', 100, 10]),
        startedAt: '2026-12-18T09:00:00Z',
        metrics: costMetrics({
          changedFiles: ['src/geheim.ts', 'docs/a.md'],
          prs: [{ number: 7, url: 'https://example.com/pr/7' }],
          tools: { Read: 3 }
        })
      }),
      sessionUsage('b', { own: dayBuckets('claude-x', ['2026-12-17', 5, 1]) })
    ],
    book: { state: 'stored' },
    timeZone: 'UTC',
    board: {
      root: '.scratch',
      features: [
        feature({ id: 'alpha', path: '.scratch/alpha', epic: 'e1' }),
        feature({ id: 'beta', path: '.scratch/beta' })
      ],
      tickets: [
        ticket({ path: T1, feature: 'alpha', number: '01', sessions: ['a'] }),
        ticket({ path: T2, feature: 'alpha', number: '02' })
      ]
    },
    epics: [{ id: 'e1', title: 'Epos', description: '', features: [] }],
    epicLinks: { e2: [sid('b')] },
    sessions: [],
    prices: builtInPrices(),
    now: new Date(Date.UTC(2026, 11, 19, 10)),
    ...fields
  }
}

function snapshot(machine: string, writtenAt: string, sessions: TeamSnapshot['sessions']): TeamSnapshot {
  return { version: 1, machine, writtenAt, sessions }
}

const ME = { label: 'Luis Laptop', machineId: 'id-luis' }

const ownSnapshot = () => teamSnapshotOf(costDataOf(input()), ME, '2026-12-19T10:00:00.000Z')

describe('Dateiname aus dem Hostname (kosten/09)', () => {
  it.each([
    ['Luis-MacBook.local', 'luis-macbook'],
    ['build server 2', 'build-server-2'],
    ['Jörg’s PC', 'jorg-s-pc'],
    ['DESKTOP-AB12CD', 'desktop-ab12cd'],
    ['--a__b--', 'a__b'],
    ['con', `con-${FALLBACK_MACHINE}`],
    ['東京', FALLBACK_MACHINE],
    ['', FALLBACK_MACHINE],
    ['   ', FALLBACK_MACHINE],
    ['.versteckt', FALLBACK_MACHINE],
    ['../../etc/passwd', FALLBACK_MACHINE]
  ])('„%s“ wird „%s“', (hostname, name) => {
    expect(machineFileName(hostname)).toBe(name)
  })

  it('kürzt auf 63 Zeichen ohne Strich am Ende', () => {
    const name = machineFileName(`${'a'.repeat(62)}-b`)
    expect(name).toBe('a'.repeat(62))
  })
})

describe('Bezeichnung des Rechners (kosten/09)', () => {
  it('nimmt den Hostname bis zum ersten Punkt, sonst den Ersatznamen', () => {
    expect(defaultMachineLabel('Luis-MacBook.local')).toBe('Luis-MacBook')
    expect(defaultMachineLabel('  ')).toBe(FALLBACK_MACHINE)
    expect(defaultMachineLabel('x'.repeat(80))).toBe('x'.repeat(63))
  })

  it('räumt eine Bezeichnung auf und lehnt leere oder zu lange ab', () => {
    expect(cleanMachineLabel('  Büro\nRechner ')).toBe('Büro Rechner')
    expect(cleanMachineLabel('   ')).toBeUndefined()
    expect(cleanMachineLabel('x'.repeat(64))).toBeUndefined()
  })
})

describe('Momentaufnahme schreiben (kosten/09)', () => {
  it('enthält nur Zahlen und IDs: keine Pfade geänderter Dateien, keine Links, keine Titel', () => {
    const written = ownSnapshot()
    expect(v.safeParse(teamSnapshotSchema, written).success).toBe(true)
    expect(written).toMatchObject({
      version: 1,
      machine: 'Luis Laptop',
      machineId: 'id-luis',
      writtenAt: '2026-12-19T10:00:00.000Z'
    })
    const a = written.sessions.find((one) => one.sessionId === sid('a'))!
    expect(a.metrics).toMatchObject({ changedFiles: 2, prs: 1, tools: { Read: 3 } })
    expect(a.startedAt).toBe('2026-12-18T09:00:00Z')
    const text = JSON.stringify(written)
    expect(text).not.toContain('geheim')
    expect(text).not.toContain('example.com')
    expect(text).not.toContain('.scratch/')
    expect(text).not.toContain('transcriptMissing')
  })

  it('lässt Sessions ohne Verbrauch weg: ohne Tokens und ohne gemeldeten Betrag', () => {
    const cost = { totalCostUSD: 0.2, byModel: {}, hasUnknownModelCost: false }
    const usage = [
      ...input().usage,
      sessionUsage('leer', {}),
      sessionUsage('nur-gemeldet', { reported: { kind: 'own', cost } })
    ]
    const written = teamSnapshotOf(costDataOf(input({ usage })), ME, '2026-12-19T10:00:00Z')
    expect(written.sessions.map((one) => one.sessionId)).toEqual([sid('a'), sid('b'), sid('nur-gemeldet')])
  })

  it('nennt je Session die Zuordnung: Tickets als Feature, Nummer und Name, dazu Epics aus kosten/13', () => {
    const written = ownSnapshot()
    expect(written.sessions.find((one) => one.sessionId === sid('a'))!.links).toEqual({
      tickets: [{ feature: 'alpha', number: '01', name: '01-anmelden' }],
      features: [],
      epics: []
    })
    expect(written.sessions.find((one) => one.sessionId === sid('b'))!.links).toEqual({
      tickets: [],
      features: [],
      epics: []
    })
    const linked = teamSnapshotOf(
      costDataOf(input({ epics: [{ id: 'e2', title: 'Zwei', description: '', features: [] }] })),
      ME,
      '2026-12-19T10:00:00Z'
    )
    expect(linked.sessions.find((one) => one.sessionId === sid('b'))!.links.epics).toEqual(['e2'])
  })
})

describe('Momentaufnahme lesen (kosten/09)', () => {
  it('liest, was sie schrieb, und lässt Fremdes weg', () => {
    const written = ownSnapshot()
    const text = JSON.stringify({ ...written, user: 'luis@example.com' })
    const read = readTeamSnapshot(text)
    expect(read).toEqual(written)
    expect(read).not.toHaveProperty('user')
  })

  it('behält abweichende Stufe, Tempo und Ort einer Summe (kosten/03)', () => {
    const written = ownSnapshot()
    const first = written.sessions[0]!
    const tiered = { ...first, own: first.own.map((bucket) => ({ ...bucket, serviceTier: 'priority', speed: 'fast' })) }
    const read = readTeamSnapshot(JSON.stringify({ ...written, sessions: [tiered] }))
    expect(read?.sessions[0]!.own[0]).toMatchObject({ serviceTier: 'priority', speed: 'fast' })
  })

  it('lässt eine ungültige Datei ganz weg und eine ungültige Session allein', () => {
    expect(readTeamSnapshot('kein json')).toBeUndefined()
    expect(readTeamSnapshot(JSON.stringify({ ...ownSnapshot(), version: 2 }))).toBeUndefined()
    expect(readTeamSnapshot(JSON.stringify({ ...ownSnapshot(), machine: '' }))).toBeUndefined()
    // Eine Datei von vor der Bezeichnung hat keine `machineId`; sie gilt trotzdem.
    const { machineId: _id, ...older } = ownSnapshot()
    expect(readTeamSnapshot(JSON.stringify(older))).toEqual(older)
    const written = ownSnapshot()
    const read = readTeamSnapshot(
      JSON.stringify({ ...written, sessions: [{ sessionId: 'kaputt' }, written.sessions[0]] })
    )
    expect(read?.sessions).toEqual([written.sessions[0]])
  })

  it('lässt eine Session mit unendlicher oder negativer Zahl allein weg', () => {
    const written = ownSnapshot()
    const first = written.sessions[0]!
    const withTokens = (input: number) => ({
      ...first,
      own: first.own.map((bucket, index) => (index ? bucket : { ...bucket, tokens: { ...bucket.tokens, input } }))
    })
    // `1e999` liest JSON als Infinity; `JSON.stringify` schreibt es nicht, darum als Text eingesetzt.
    const infinite = JSON.stringify({ ...written, sessions: [withTokens(987654321), first] }).replace(
      '987654321',
      '1e999'
    )
    expect(readTeamSnapshot(infinite)?.sessions).toEqual([first])
    const negative = [
      withTokens(-5),
      { ...first, metrics: { ...first.metrics, prompts: -1 } },
      { ...first, metrics: { ...first.metrics, tools: { Read: -2 } } },
      { ...first, reported: { kind: 'own', cost: { totalCostUSD: -1, byModel: {}, hasUnknownModelCost: false } } },
      { ...first, runtime: { ms: -10, source: 'reported' } },
      first
    ]
    expect(readTeamSnapshot(JSON.stringify({ ...written, sessions: negative }))?.sessions).toEqual([first])
  })
})

describe('Team zusammenführen (kosten/09)', () => {
  const other = (id: string, links: Partial<TeamSnapshot['sessions'][number]['links']> = {}) => ({
    ...ownSnapshot().sessions[0]!,
    sessionId: sid(id),
    links: { tickets: [], features: [], epics: [], ...links }
  })

  it('zählt keine Session doppelt: die eigene gilt, sonst die der jüngsten Momentaufnahme', () => {
    const team = teamInputOf(
      [
        snapshot('alt', '2026-12-10T00:00:00Z', [other('a'), other('x', { epics: ['alt'] })]),
        snapshot('neu', '2026-12-18T00:00:00Z', [other('x', { epics: ['neu'] }), other('y')])
      ],
      [sid('a'), sid('b')]
    )!
    expect(team.sessions.map(({ session }) => session.sessionId)).toEqual([sid('x'), sid('y')])
    expect(team.sessions[0]!.links.epics).toEqual(['neu'])
    expect(team.machines).toEqual([
      { name: 'neu', writtenAt: '2026-12-18T00:00:00Z', sessions: 2 },
      { name: 'alt', writtenAt: '2026-12-10T00:00:00Z', sessions: 0 }
    ])
    expect(teamInputOf([], [])).toBeUndefined()
  })

  it('macht aus einer fremden Session eine des Stoffs mit gezählten Dateien und Pull Requests', () => {
    const team = teamInputOf([snapshot('neu', '2026-12-18T00:00:00Z', [other('x')])], [])!
    const session = team.sessions[0]!.session
    expect(session.metrics).toMatchObject({ changedFiles: [], prs: [], unlisted: { changedFiles: 2, prs: 1 } })
    expect(session.transcriptMissing).toBe(false)
    expect(session).not.toHaveProperty('links')
  })

  it('ordnet fremde Sessions über Ticket, Feature und Epic zu, eigene bleiben, wie sie sind', () => {
    const team = teamInputOf(
      [
        snapshot('neu', '2026-12-18T00:00:00Z', [
          // Umbenannt: Der Name passt nicht mehr, die Nummer ist eindeutig.
          other('x', { tickets: [{ feature: 'alpha', number: '02', name: '02-alter-name' }] }),
          other('y', { features: ['beta'], epics: ['e1'] }),
          other('z', { tickets: [{ feature: 'gamma', number: '01', name: '01-weg' }] })
        ])
      ],
      [sid('a'), sid('b')]
    )
    const data = { ...costDataOf(input({ team })), revision: 1 }
    expect(data.assignment.folder).toEqual([sid('a'), sid('b')])
    const merged = data.team!.assignment
    expect(merged.folder).toEqual([sid('a'), sid('b'), sid('x'), sid('y'), sid('z')])
    expect(merged.tickets[T2]?.sessions).toEqual([sid('x')])
    expect(merged.features['beta']?.sessions).toEqual([sid('y')])
    expect(merged.epics['e1']?.sessions).toEqual([sid('a'), sid('x'), sid('y')])
    expect(merged.withoutTicket).toEqual([sid('b'), sid('z')])
    expect(data.team!.names.tickets[T2]).toMatchObject({ number: '02' })
    expect(data.team!.sessions.map(({ sessionId }) => sessionId)).toEqual([sid('x'), sid('y'), sid('z')])
    expect(v.safeParse(costs.changed.value, data).success).toBe(true)
  })

  it('findet bei doppelter Nummer nur über den Namen', () => {
    const tickets = [
      ticket({ path: '.scratch/alpha/issues/11-eins.md', feature: 'alpha', number: '11' }),
      ticket({ path: '.scratch/alpha/issues/11-zwei.md', feature: 'alpha', number: '11' })
    ]
    const team = teamInputOf(
      [
        snapshot('neu', '2026-12-18T00:00:00Z', [
          other('x', { tickets: [{ feature: 'alpha', number: '11', name: '11-zwei' }] }),
          other('y', { tickets: [{ feature: 'alpha', number: '11', name: '11-drei' }] })
        ])
      ],
      []
    )
    const data = costDataOf(input({ usage: [], board: { root: '.scratch', features: [], tickets }, team }))
    expect(data.team!.assignment.tickets['.scratch/alpha/issues/11-zwei.md']?.sessions).toEqual([sid('x')])
    expect(data.team!.assignment.withoutTicket).toEqual([sid('y')])
  })

  it('ohne Momentaufnahmen anderer gibt es kein Team', () => {
    expect(costDataOf(input())).not.toHaveProperty('team')
  })
})
