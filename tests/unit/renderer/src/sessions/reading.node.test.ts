import { describe, expect, it } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import {
  canTakeOver,
  groupHistory,
  awayFromEnd,
  isAtEnd,
  liveLine,
  mergeRendered,
  toolLabel,
  toolSummary,
  topLineIndex
} from '@src/renderer/src/sessions/reading'

describe('canTakeOver', () => {
  it('geht nur aus einem Terminal ohne Host-App', () => {
    expect(canTakeOver({ location: 'terminal', hostApp: undefined })).toBe(true)
    expect(canTakeOver({ location: 'terminal', hostApp: 'vscode' })).toBe(false)
    expect(canTakeOver({ location: 'background', hostApp: undefined })).toBe(false)
    expect(canTakeOver(undefined)).toBe(false)
  })
})

describe('isAtEnd', () => {
  it('gilt knapp über dem Ende noch als unten', () => {
    expect(isAtEnd({ scrollHeight: 1000, scrollTop: 561, clientHeight: 400 })).toBe(true)
    expect(isAtEnd({ scrollHeight: 1000, scrollTop: 560, clientHeight: 400 })).toBe(false)
    expect(isAtEnd({ scrollHeight: 300, scrollTop: 0, clientHeight: 400 })).toBe(true)
  })
})

describe('awayFromEnd: die Inbox liest weiter oben (infrastructure/27)', () => {
  it('erst mehr als 40 Pixel vor dem Ende; genau 40 zählt noch als am Ende', () => {
    expect(awayFromEnd({ scrollHeight: 1000, scrollTop: 559, clientHeight: 400 })).toBe(true)
    expect(awayFromEnd({ scrollHeight: 1000, scrollTop: 560, clientHeight: 400 })).toBe(false)
    expect(awayFromEnd({ scrollHeight: 300, scrollTop: 0, clientHeight: 400 })).toBe(false)
  })
})

describe('topLineIndex', () => {
  it('überspringt einen schmalen Rest oberhalb der Lesezeile', () => {
    expect(topLineIndex([110, 200, 300], 100)).toBe(1)
    expect(topLineIndex([117, 200], 100)).toBe(0)
  })

  it('findet nichts, wenn alles darüber liegt', () => {
    expect(topLineIndex([50, 60], 100)).toBeUndefined()
    expect(topLineIndex([], 0)).toBeUndefined()
  })
})

describe('mergeRendered', () => {
  const base = (rendered: [string, string | null][], current: string[]) => ({
    rendered: new Map(rendered),
    current: new Set(current)
  })

  it('übernimmt die Ergebnisse und merkt die Texte als aktuell', () => {
    const result = mergeRendered({
      before: base([], []),
      shown: new Set(['a', 'b']),
      texts: ['a', 'b'],
      htmls: ['<p>a</p>', undefined],
      jobLanguage: 'de',
      language: 'de'
    })
    expect([...result.rendered]).toEqual([
      ['a', '<p>a</p>'],
      ['b', null]
    ])
    expect([...result.current]).toEqual(['a', 'b'])
  })

  it('wirft Texte weg, die die Session nicht mehr zeigt', () => {
    const result = mergeRendered({
      before: base(
        [
          ['alt', '<p>alt</p>'],
          ['a', '<p>a</p>']
        ],
        ['alt', 'a']
      ),
      shown: new Set(['a']),
      texts: [],
      htmls: undefined,
      jobLanguage: 'de',
      language: 'de'
    })
    expect([...result.rendered.keys()]).toEqual(['a'])
    expect([...result.current]).toEqual(['a'])
  })

  it('hält das Ergebnis eines Auftrags in der alten Sprache für nicht fertig', () => {
    const before = base([['a', '<p>alt</p>']], [])
    const result = mergeRendered({
      before,
      shown: new Set(['a', 'b']),
      texts: ['a', 'b'],
      htmls: [undefined, '<p>b</p>'],
      jobLanguage: 'en',
      language: 'de'
    })
    // `a` scheiterte, behält aber das alte HTML; `b` ist besser als Klartext.
    expect(result.rendered.get('a')).toBe('<p>alt</p>')
    expect(result.rendered.get('b')).toBe('<p>b</p>')
    expect(result.current.size).toBe(0)
  })

  it('merkt einen gescheiterten Text, den es noch nicht kannte, auch in der alten Sprache', () => {
    const result = mergeRendered({
      before: base([], []),
      shown: new Set(['a']),
      texts: ['a'],
      htmls: [undefined],
      jobLanguage: 'en',
      language: 'de'
    })
    expect(result.rendered.get('a')).toBeNull()
  })
})

describe('groupHistory', () => {
  const message = (text: string): HistoryEntry => ({ kind: 'message', role: 'assistant', text })
  const tool = (name: string, subagent = false): HistoryEntry => ({ kind: 'tool', name, subagent })

  it('fasst Werkzeuge hintereinander zu einer Zeile zusammen und zählt sie je Name', () => {
    const rows = groupHistory([tool('Read'), tool('Edit'), tool('Read', true), message('x'), tool('Bash')])
    expect(rows.map((row) => row.kind)).toEqual(['tools', 'message', 'tools'])
    expect(rows[0]).toMatchObject({
      tools: [
        { name: 'Read', count: 2 },
        { name: 'Edit', count: 1 }
      ],
      count: 3,
      subagents: 1,
      key: 0
    })
    expect(rows[2]).toMatchObject({ tools: [{ name: 'Bash', count: 1 }], count: 1, subagents: 0, key: 4 })
  })

  it('stellt Werkzeuge von MCP-Servern hinter die eingebauten', () => {
    const [row] = groupHistory([tool('mcp__ccd_turn__update_plan'), tool('Read'), tool('Edit')])
    expect(row).toMatchObject({ tools: [{ name: 'Read' }, { name: 'Edit' }, { name: 'mcp__ccd_turn__update_plan' }] })
  })

  it('lässt Nachrichten unberührt und gibt für nichts nichts', () => {
    expect(groupHistory([])).toEqual([])
    expect(groupHistory([message('a'), message('b')]).map((row) => row.kind)).toEqual(['message', 'message'])
  })
})

describe('toolLabel und toolSummary', () => {
  it('macht aus MCP-Namen lesbaren Text, eingebaute bleiben', () => {
    expect(toolLabel('mcp__ccd_turn__update_plan')).toBe('update plan')
    expect(toolLabel('mcp__claude-artifacts__publish_version')).toBe('publish version')
    expect(toolLabel('Read')).toBe('Read')
    expect(toolLabel('mcp__nur_server')).toBe('mcp__nur_server')
  })

  it('nennt Zahlen ab zwei Aufrufen und kürzt nach vier Werkzeugen', () => {
    const tools = [
      { name: 'Read', count: 4 },
      { name: 'Edit', count: 1 },
      { name: 'Grep', count: 2 },
      { name: 'Bash', count: 1 },
      { name: 'mcp__a__wrap_up', count: 1 }
    ]
    expect(toolSummary(tools)).toBe('Read ×4, Edit, Grep ×2, Bash …')
    expect(toolSummary(tools.slice(0, 2))).toBe('Read ×4, Edit')
  })
})

describe('liveLine (infrastructure/24)', () => {
  it('nennt am Ende, was die Session tut; bei „braucht dich“, worauf sie wartet', () => {
    expect(liveLine({ status: 'running' }, true, 'Antworte dort.')).toMatchObject({ status: 'running' })
    const waiting = liveLine({ status: 'needs-you', waitingFor: 'Freigabe' }, true, 'Antworte dort.')
    expect(waiting?.detail).toMatch(/^[A-ZÄÖÜ].*\. Antworte dort\.$/)
  })

  it('fehlt bei beendeten Sessions und ohne gezeigten Verlauf', () => {
    expect(liveLine({ status: 'ended' }, true, '')).toBeUndefined()
    expect(liveLine({ status: 'running' }, false, '')).toBeUndefined()
    expect(liveLine(undefined, true, '')).toBeUndefined()
  })
})
