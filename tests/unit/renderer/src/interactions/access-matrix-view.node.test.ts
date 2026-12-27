// Ticket 57: Was der Rahmen an der Berechtigungsmatrix ableitet. Jede Zelle trägt eine eindeutige Beschriftung aus
// Rolle und Ressource, Vorgabe ist kein Zugriff, und das Sortieren der Zeilen erhält alle IDs. Vorschau und gesendete
// Antwort rechnen mit derselben Funktion wie der Host.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
import { describe, expect, it } from 'vitest'
import {
  accessLeafOf,
  accessPreviewOf,
  accessRowsOf,
  cellLabelsOf,
  levelOptions,
  reasonStateWord
} from '@src/renderer/src/interactions/access-matrix-view'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { withAccess } from '@src/shared/interactions/quick/compose-access'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

type Content = Parameters<typeof quickFrameOf>[0]
const itemOf = (values?: ComposeValues, content: Content = access.example.content): FrameItem => {
  const frame = quickFrameOf(content)!
  return {
    interactionId: 'i57',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'access',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
const leafOf = (item = itemOf()) => accessLeafOf(item.compose ?? [])!
const words = de.accessMatrix
const guestRaw = () => withAccess(leafOf(), undefined, 'guest', 'raw', 'read')!

describe('Berechtigungsmatrix: Zellen und Beschriftung', () => {
  it('beschriftet jede Zelle eindeutig mit Rolle und Ressource', () => {
    const labels = [...cellLabelsOf(leafOf(), words).values()]
    expect(labels).toEqual([
      'Team · Statistik',
      'Team · Rohdaten',
      'Team · Protokoll',
      'Gast · Statistik',
      'Gast · Rohdaten',
      'Gast · Protokoll'
    ])
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('nennt bei gleichen Namen die IDs, damit jede Beschriftung eindeutig bleibt', () => {
    const content = {
      type: 'access',
      roles: [
        { id: 'a', label: 'Team' },
        { id: 'b', label: 'Team' }
      ],
      resources: [{ id: 'raw', label: 'Rohdaten' }]
    }
    const labels = [...cellLabelsOf(leafOf(itemOf(undefined, content)), words).values()]
    expect(labels).toEqual(['Team · Rohdaten (a · raw)', 'Team · Rohdaten (b · raw)'])
  })

  it('zeigt ohne Wahl jede Zelle mit kein Zugriff und bietet die Stufen in fester Reihenfolge', () => {
    const rows = accessRowsOf(leafOf(), undefined, 'given', words)
    expect(rows.flatMap((row) => row.cells.map((cell) => cell.level))).toEqual(Array(6).fill('none'))
    expect(levelOptions(words).map((option) => option.label)).toEqual(['Kein Zugriff', 'Lesen', 'Bearbeiten'])
    expect(levelOptions(en.accessMatrix).map((option) => option.label)).toEqual(['No access', 'Read', 'Edit'])
  })
})

describe('Berechtigungsmatrix: Sortieren', () => {
  it('sortiert die Zeilen nach Namen und erhält alle IDs mit ihren Stufen', () => {
    const values = { grants: guestRaw() }
    const given = accessRowsOf(leafOf(), values, 'given', words)
    const sorted = accessRowsOf(leafOf(), values, 'name', words)
    expect(given.map((row) => row.id)).toEqual(['summary', 'raw', 'log'])
    expect(sorted.map((row) => row.id)).toEqual(['log', 'raw', 'summary'])
    const cells = (rows: typeof given) =>
      rows.flatMap((row) => row.cells.map((cell) => `${cell.roleId}/${row.id}:${cell.level}:${cell.label}`)).sort()
    expect(cells(sorted)).toEqual(cells(given))
    expect(sorted.find((row) => row.id === 'raw')?.cells.map((cell) => cell.level)).toEqual(['none', 'read'])
  })

  it('schreibt nach dem Sortieren über Rolle und Ressource in dieselbe Zelle', () => {
    const sorted = accessRowsOf(leafOf(), undefined, 'name', words)
    const first = sorted[0]!
    const value = withAccess(leafOf(), undefined, 'team', first.id, 'write')
    const again = accessRowsOf(leafOf(), { grants: value! }, 'given', words)
    expect(again.find((row) => row.id === 'log')?.cells[0]?.level).toBe('write')
    expect(again.filter((row) => row.id !== 'log').flatMap((row) => row.cells.map((cell) => cell.level))).toEqual(
      Array(4).fill('none')
    )
  })
})

describe('Berechtigungsmatrix: Begründung und Vorschau', () => {
  it('nennt die Begründung nötig, sobald ein Zugriff vorgeschlagen ist, und sperrt bis dahin den Versand', () => {
    expect(reasonStateWord(leafOf(), undefined, words)).toBeUndefined()
    expect(reasonStateWord(leafOf(), { grants: guestRaw() }, words)).toBe('Begründung nötig')
    expect(hasDraft(itemOf({ grants: guestRaw() }))).toBe(false)
    const reasoned = { grants: guestRaw(), reason: 'Stichprobe' }
    expect(reasonStateWord(leafOf(), reasoned, words)).toBe('Begründet')
    expect(hasDraft(itemOf(reasoned))).toBe(true)
  })

  it('kann ohne Wahl nicht senden und zeigt danach Stufen gezählt und Begründung', () => {
    expect(hasDraft(itemOf())).toBe(false)
    expect(technicalOf(itemOf())).toBeUndefined()
    const item = itemOf({ grants: guestRaw(), reason: 'Stichprobe' })
    expect(accessPreviewOf(item, de)).toBe('Kein Zugriff 5 · Lesen 1 · Begründung: Stichprobe')
    expect(previewOf(item, de)).toEqual({ test: 'draft', text: 'Kein Zugriff 5 · Lesen 1 · Begründung: Stichprobe' })
    expect(JSON.parse(technicalOf(item)!)).toMatchObject({
      kind: 'answer',
      payload: {
        reason: 'Stichprobe',
        grants: expect.arrayContaining([{ roleId: 'guest', resourceId: 'raw', access: 'read' }])
      }
    })
  })

  it('zeigt eine gesendete Antwort mit denselben Wörtern wie davor', () => {
    const sent = quickSentValuesOf(access.example.content, access.answer)!
    const item: FrameItem = {
      ...itemOf(),
      state: 'answered',
      sent: { kind: 'answer', delivery: 'delivered', values: sent }
    }
    expect(previewOf(item, de).text).toContain('Kein Zugriff 1 · Lesen 4 · Bearbeiten 1')
  })
})
