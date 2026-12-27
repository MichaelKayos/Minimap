import data from '@fixtures/native-agent-sessions/data-pilot.json'
import { parse } from 'valibot'
import { describe, expect, it } from 'vitest'
import { nativeBlock, type NativeBlock } from '@src/shared/sessions/native-blocks'
import type { BlockRow } from '@src/renderer/src/sessions/native-block-timeline'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import {
  pinScope,
  restoreScope,
  scopeCandidates,
  scopeChanged,
  scopeText
} from '@src/renderer/src/sessions/native-handoff-scope'
import { nativeBlocks } from '@src/shared/i18n/de/native-blocks'
import { nativeHandoff } from '@src/shared/i18n/de/native-handoff'
import { nativeBlocks as enBlocks } from '@src/shared/i18n/en/native-blocks'
import { nativeHandoff as enHandoff } from '@src/shared/i18n/en/native-handoff'

const words = { blocks: nativeBlocks, handoff: nativeHandoff }
const envelope = { messageId: 'm-1', author: 'agent', origin: 'provider', status: 'complete' } as const
const row = (raw: Record<string, unknown>): BlockRow => ({
  id: String(raw['blockId']),
  kind: 'block',
  sessionId: 's',
  runId: 'run',
  block: parse(nativeBlock, { ...envelope, order: 1, version: 1, ...raw }) as NativeBlock
})
const note = row({ blockId: 'n-1', type: 'markdown', alt: 'Befund', text: 'Befund\n\nDer Import verliert Spalten.' })
const pilot = row(data.pilot)
const quiz = row({
  blockId: 'q-1',
  type: 'interaction',
  alt: 'Quiz zur Pilotwoche',
  kind: 'quiz',
  interactionId: 'pilot-quiz',
  interactionVersion: 1
})
const decision = row({
  blockId: 'i-1',
  type: 'interaction',
  alt: 'Entscheidung: Import zuerst',
  kind: 'decision',
  interactionId: 'pilot-plan',
  interactionVersion: 2
})
const rows: NativeRow[] = [{ kind: 'user', id: 'u1', text: 'Frage' }, note, pilot, quiz, decision]
const keysOf = (items: readonly { key: string }[]) => items.map((item) => item.key)

describe('Übergabe im Gespräch: wählbare Ergebnisse und Belege', () => {
  it('bietet fertige Agentenblöcke und Belege je Zeile an, ohne Quiz', () => {
    const items = scopeCandidates(rows, words, 'de')
    expect(keysOf(items)).toEqual(['n-1', 'd-1', 'd-1/r-1', 'd-1/r-2', 'd-1/r-3', 'i-1'])
    expect(items.find((item) => item.key === 'n-1')?.label).toBe('Befund')
  })

  it('lässt laufende, fehlgeschlagene und eigene Blöcke weg', () => {
    const running = row({ blockId: 'x', type: 'markdown', alt: 'x', text: 'x', status: 'streaming' })
    const failed = row({ blockId: 'y', type: 'markdown', alt: 'y', text: 'y', status: 'failed' })
    const own = row({ blockId: 'z', type: 'markdown', alt: 'z', text: 'z', author: 'user' })
    expect(scopeCandidates([running, failed, own], words, 'de')).toEqual([])
  })

  it('nennt je Beleg Quelle, Revision, Stelle und Zuordnung als Wort', () => {
    const items = scopeCandidates(rows, words, 'de')
    const evidence = items.find((item) => item.key === 'd-1/r-3')
    expect(evidence?.sources).toEqual([
      expect.objectContaining({ sourceId: 'pilot', revision: '9b0d311', location: 'Zeilen 17–19' })
    ])
    expect(evidence?.sources[0]?.state).toBe('Ungeprüft · andere Revision')
    const table = items.find((item) => item.key === 'd-1')
    expect(table?.sources.map((source) => source.sourceId)).toEqual(data.pilot.sources.map((source) => source.sourceId))
  })

  it('trägt Quelle, Revision und Ort eines Mediums in die Übergabe', () => {
    const page = row({
      blockId: 'm-1',
      type: 'media',
      alt: 'Seite 3 des Berichts',
      title: 'Bericht',
      kind: 'pdf-page',
      source: { label: 'Jahresbericht', revision: 'v2', path: 'docs/bericht.pdf' },
      excerpt: { page: 3, pageCount: 12 }
    })
    const items = scopeCandidates([page], words, 'de')
    expect(items[0]?.sources).toEqual([
      {
        sourceId: 'docs/bericht.pdf',
        label: 'Jahresbericht',
        revision: 'v2',
        location: 'docs/bericht.pdf · Seite 3 von 12'
      }
    ])
    const text = scopeText(items, ['m-1'], words)
    expect(text).toContain('Quelle: Jahresbericht · Revision v2 · docs/bericht.pdf · Seite 3 von 12')
  })
})

describe('Übergabe im Gespräch: Text und Prüfung', () => {
  it('überträgt nur gewählte Inhalte mit Block, Fassung und Quelle', () => {
    const items = scopeCandidates(rows, words, 'de')
    const text = scopeText(items, ['d-1/r-1', 'n-1'], words)
    expect(text).toContain('Der Import verliert Spalten.')
    expect(text).toContain('Block n-1 · Fassung 1')
    expect(text).toContain('Vier Zeilen verlieren beim Einlesen eine Spalte.')
    expect(text).toContain('Revision c41a7e2')
    expect(text).not.toContain('Format ergänzen')
    expect(text).not.toContain('Entscheidung')
    expect(text.indexOf('Befund')).toBeLessThan(text.indexOf('Vier Zeilen'))
  })

  it('überträgt keine Quizantwort und kein Quiz, auch wenn danach gefragt wird', () => {
    const items = scopeCandidates(rows, words, 'de')
    const text = scopeText(items, ['q-1', 'i-1'], words)
    expect(text).not.toContain('pilot-quiz')
    expect(text).not.toContain('Quiz')
    expect(text).toContain('Entscheidung: Import zuerst')
    expect(text).toContain('pilot-plan')
    expect(scopeText(items, [], words)).toBe('')
  })

  it('verlangt eine neue Prüfung, wenn sich ein gewählter Block geändert hat oder fehlt', () => {
    const items = scopeCandidates(rows, words, 'de')
    const pinned = pinScope(items, ['n-1', 'd-1/r-2'])
    expect(scopeChanged(pinned, items)).toBe(false)
    const newer = { ...note, block: { ...note.block, version: 2 } } as BlockRow
    expect(scopeChanged(pinned, scopeCandidates([newer, pilot], words, 'de'))).toBe(true)
    expect(scopeChanged(pinned, scopeCandidates([note], words, 'de'))).toBe(true)
    const other = { ...decision, block: { ...decision.block, version: 3 } } as BlockRow
    expect(scopeChanged(pinned, scopeCandidates([note, pilot, other], words, 'de'))).toBe(false)
  })

  it('unterscheidet gleiche Block-IDs aus zwei Läufen über ihre Zeile im Verlauf', () => {
    const later = { ...note, id: 'b9', runId: 'run-2', block: { ...note.block, text: 'Zweiter Lauf' } } as BlockRow
    const items = scopeCandidates([note, later], words, 'de')
    expect(keysOf(items)).toEqual(['n-1', 'b9'])
    const text = scopeText(items, ['b9'], words)
    expect(text).toContain('Zweiter Lauf')
    expect(text).not.toContain('Der Import verliert Spalten.')
  })

  it('wählt beim Laden eines gespeicherten Texts die unveränderten Einträge wieder', () => {
    const items = scopeCandidates(rows, words, 'de')
    const stored = ['Bitte prüfen', scopeText(items, ['n-1', 'd-1/r-2'], words)].join('\n\n')
    expect(restoreScope(items, stored, words)).toEqual({
      text: 'Bitte prüfen',
      keys: ['n-1', 'd-1/r-2'],
      changed: false
    })
    const newer = { ...note, block: { ...note.block, version: 2 } } as BlockRow
    const now = scopeCandidates([newer, pilot], words, 'de')
    const restored = restoreScope(now, stored, words)
    expect(restored.keys).toEqual(['d-1/r-2'])
    expect(restored.changed).toBe(true)
    expect(restored.text).toContain('Block n-1 · Fassung 1')
  })

  it('meldet einen Eintrag im gespeicherten Text auch, wenn er in einer anderen Sprache steht', () => {
    const items = scopeCandidates(rows, words, 'de')
    const stored = scopeText(items, ['n-1'], words)
    const english = { blocks: enBlocks, handoff: enHandoff }
    const restored = restoreScope(scopeCandidates(rows, english, 'en'), stored, english)
    expect(restored.keys).toEqual([])
    expect(restored.changed).toBe(true)
    expect(restored.text).toContain('Block n-1 · Fassung 1')
  })
})
