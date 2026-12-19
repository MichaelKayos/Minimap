import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import {
  amountLine,
  baseOf,
  consumption,
  estimateTokens,
  transmitted,
  transmittedLine,
  type TransmittedInput
} from '@src/renderer/src/sessions/context-transmitted'
import type { ContextUse } from '@src/shared/work-contexts/session-links'
import type { SessionSource, SourceUse, SourcesView } from '@src/shared/work-contexts/sources'

const words = de.contextTransmitted
const id = (n: number) => `b0000000-0000-4000-8000-00000000000${n}`
const project = 'a0000000-0000-4000-8000-000000000001'
const format = (value: number) => new Intl.NumberFormat('de-DE').format(value)

const baseUse = (revision: number, outcome: ContextUse['outcome'], at: number, session = 's1'): ContextUse => ({
  session,
  contextId: id(1),
  revision,
  commandId: `c${at}`,
  outcome,
  at
})
const sourceUse = (
  revision: number,
  outcome: SourceUse['outcome'],
  at: number,
  sections = ['ziel'],
  contextId = id(2)
): SourceUse => ({ session: 's1', contextId, revision, sections, commandId: `q${at}`, outcome, at })
const source = (patch: Partial<SessionSource> = {}): SessionSource => ({
  session: 's1',
  contextId: id(2),
  projectId: project,
  project: '/atlas',
  foreign: true,
  title: 'Atlas',
  state: 'active',
  current: 2,
  mode: 'dynamic',
  grant: 'live',
  created: 1,
  updated: 1,
  ...patch
})
const view = (patch: Partial<SourcesView> = {}): SourcesView => ({ sources: [], uses: [], candidates: [], ...patch })
const input = (patch: Partial<TransmittedInput> = {}): TransmittedInput => ({
  session: 's1',
  uses: [],
  revoked: new Set(),
  sources: view(),
  contexts: [{ id: id(1), title: 'App-Architektur', revision: 3 }],
  ...patch
})

describe('Übermittelte Fassungen einer Session (Ticket 65)', () => {
  it('trennt Entwurf, Grundkontext und nachgeladene Inhalte', () => {
    const result = transmitted(
      input({
        uses: [baseUse(2, 'sent', 10)],
        attached: { contextId: id(1), revision: 3, text: 'x'.repeat(6400) },
        sources: view({
          sources: [source({ prepared: { revision: 2, sections: ['a', 'b'], digest: '0'.repeat(16), grant: id(9) } })],
          uses: [sourceUse(1, 'sent', 20)]
        })
      })
    )
    expect(result.draft.map((item) => [item.role, item.title, item.revision, item.stage])).toEqual([
      ['base', 'App-Architektur', 3, 'draft'],
      ['loaded', 'Atlas', 2, 'draft']
    ])
    expect(result.draft[0]!.amount).toEqual({ kind: 'estimated', tokens: 1600 })
    expect(result.draft[1]).toMatchObject({ sections: 2, amount: { kind: 'unknown' } })
    expect(result.base).toMatchObject([{ title: 'App-Architektur', revision: 2, stage: 'sent', newer: 3 }])
    expect(result.loaded).toMatchObject([{ title: 'Atlas', revision: 1, stage: 'sent', sections: 1, newer: 2 }])
  })

  it('behält bei geänderter Quelle jede tatsächlich übermittelte Fassung', () => {
    const result = transmitted(
      input({
        sources: view({
          sources: [source({ current: 6 })],
          uses: [sourceUse(3, 'sent', 10), sourceUse(5, 'sent', 30, ['ziel', 'plan'])]
        })
      })
    )
    expect(result.loaded.map((item) => [item.revision, item.stage, item.sections, item.newer])).toEqual([
      [5, 'sent', 2, 6],
      [3, 'sent', 1, undefined]
    ])
  })

  it('zählt offene nie und ungewisse nicht als übermittelt', () => {
    const result = transmitted(
      input({
        uses: [
          baseUse(3, 'pending', 40),
          baseUse(2, 'unclear', 20),
          baseUse(1, 'sent', 5),
          baseUse(4, 'sent', 9, 's2')
        ],
        sources: view({ sources: [source()], uses: [sourceUse(2, 'pending', 50), sourceUse(2, 'unclear', 30)] })
      })
    )
    expect(result.base.map((item) => [item.revision, item.stage])).toEqual([
      [2, 'unclear'],
      [1, 'sent']
    ])
    expect(result.loaded.map((item) => [item.revision, item.stage])).toEqual([[2, 'unclear']])
  })

  it('wertet eine Fassung als übermittelt, sobald ein Versand angenommen wurde', () => {
    const result = transmitted(input({ uses: [baseUse(2, 'sent', 10), baseUse(2, 'unclear', 20)] }))
    expect(result.base).toMatchObject([{ revision: 2, stage: 'sent', at: 10 }])
  })

  it('zeigt nach Widerruf nur Fassung und Wort, keinen Entwurf und keinen Inhalt', () => {
    const prepared = { revision: 2, sections: ['geheim'], digest: '0'.repeat(16), grant: id(9) }
    const result = transmitted(
      input({
        uses: [baseUse(3, 'sent', 10)],
        revoked: new Set([id(1)]),
        sources: view({
          sources: [source({ grant: 'revoked', prepared })],
          uses: [sourceUse(1, 'sent', 20, ['geheim'])]
        })
      })
    )
    expect(result.draft).toEqual([])
    expect(result.base).toMatchObject([{ revision: 3, revoked: true }])
    expect(result.loaded).toMatchObject([{ revision: 1, revoked: true, sections: 1 }])
    expect(JSON.stringify(result)).not.toContain('geheim')
  })

  it('nennt einen nachgeladenen Abschnitt, der heute privat ist, „Zugriff widerrufen“ (S-37)', () => {
    const result = transmitted(
      input({
        sources: view({
          sources: [source({ withdrawn: ['ziel'] })],
          uses: [sourceUse(1, 'sent', 20, ['ziel'])]
        })
      })
    )
    expect(result.loaded).toMatchObject([{ revision: 1, revoked: false, withdrawn: true }])
    expect(transmittedLine(result.loaded[0]!, words)).toBe(
      'V1 · Übermittelt · 1 Abschnitt · Neuere Fassung V2 · Zugriff widerrufen'
    )
    expect(JSON.stringify(result)).not.toContain('"ziel"')
  })

  it('nennt entfernte Quellen nach dem Bestand und gelöschte ohne Titel', () => {
    const other = id(3)
    const result = transmitted(
      input({
        sources: view({
          uses: [sourceUse(4, 'sent', 10, ['a'], other), sourceUse(1, 'sent', 20)],
          candidates: [
            {
              id: other,
              projectId: project,
              project: '/a',
              foreign: false,
              title: 'Alt',
              state: 'paused',
              revision: 4,
              milestones: []
            }
          ]
        })
      })
    )
    expect(result.loaded.map((item) => [item.title, item.revision])).toEqual([
      [undefined, 1],
      ['Alt', 4]
    ])
  })
})

describe('Zeilen und Umfang', () => {
  it('schätzt nur grob und gerundet', () => {
    expect(estimateTokens('')).toBe(0)
    expect(estimateTokens('x'.repeat(6400))).toBe(1600)
    expect(estimateTokens('x'.repeat(6543))).toBe(1600)
    expect(estimateTokens('x'.repeat(10))).toBe(3)
  })

  it('beschreibt Stufe, Abschnitte, neuere Fassung und Widerruf als Wort', () => {
    const item = { key: 'k', role: 'loaded', contextId: id(2), title: 'Atlas', revision: 3 } as const
    const unknown = { kind: 'unknown' } as const
    expect(
      transmittedLine({ ...item, stage: 'sent', sections: 2, newer: 5, revoked: false, amount: unknown }, words)
    ).toBe('V3 · Übermittelt · 2 Abschnitte · Neuere Fassung V5')
    expect(transmittedLine({ ...item, stage: 'unclear', sections: 1, revoked: true, amount: unknown }, words)).toBe(
      'V3 · Übermittlung ungewiss · 1 Abschnitt · Freigabe widerrufen'
    )
    expect(amountLine(unknown, words, format)).toBe('Umfang unbekannt')
    expect(amountLine({ kind: 'estimated', tokens: 1600 }, words, format)).toBe('ca. 1.600 Tokens · Geschätzt')
    expect(Object.values(words).join(' ')).not.toMatch(/Kosten|Abrechnung|im Kontext/)
  })

  it('nennt Übermittelt, Belegt und Abgerechnet als drei getrennte Werte, fehlende als unbekannt (S-48, 65.2)', () => {
    const item = { key: 'k', role: 'base', contextId: id(2), revision: 3, revoked: false } as const
    const sent = consumption({ ...item, stage: 'sent', amount: { kind: 'unknown' } }, words, format)
    expect(sent).toEqual([
      { key: 'transmitted', label: 'Übermittelt', value: 'Unbekannt' },
      { key: 'occupied', label: 'Belegt', value: 'Unbekannt' },
      { key: 'billed', label: 'Abgerechnet', value: 'Unbekannt' }
    ])
    // Ein bekannter Umfang füllt nur seinen eigenen Wert, nie Belegung oder Abrechnung.
    const known = consumption({ ...item, stage: 'sent', amount: { kind: 'estimated', tokens: 1600 } }, words, format)
    expect(known.map(({ value }) => value)).toEqual(['ca. 1.600 Tokens · Geschätzt', 'Unbekannt', 'Unbekannt'])
    // Kein Erklärsatz über den Unterschied, nur die benannten Werte.
    expect(JSON.stringify(words)).not.toMatch(/≠/)
  })
})

describe('Grundkontext am Eingabefeld', () => {
  const link = { contextId: id(1), attached: { revision: 3 } }
  it('nimmt nur einen unveränderten Anhang als Entwurf und lässt einen widerrufenen weg', () => {
    expect(baseOf({ kind: 'link', link, relation: { kind: 'attached' }, preview: { text: 'abc' } })).toEqual({
      attached: { contextId: id(1), revision: 3, text: 'abc' },
      revoked: new Set()
    })
    expect(baseOf({ kind: 'link', link, relation: { kind: 'recheck' }, preview: { text: 'abc' } }).attached).toBe(
      undefined
    )
    expect(baseOf({ kind: 'link', link, relation: { kind: 'revoked' } })).toEqual({ revoked: new Set([id(1)]) })
    expect(baseOf({ kind: 'none' })).toEqual({ revoked: new Set() })
  })
})
