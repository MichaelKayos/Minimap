import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { TemplateStep } from '@src/renderer/src/workflow/template-form'
import {
  autosaveReady,
  conflictTextOf,
  heldWord,
  removeVerdict,
  saveVerdict,
  seedAskTextOf
} from '@src/renderer/src/workflow/template-drafts'
import { templateFile } from '../components/workflow/test-support'

// Was der Entwurf im Abschnitt „Workflow › Vorlagen“ sagt und wie Speichern und Löschen ausgehen (infrastructure/27).

const words = messagesFor('de').workflow.templates.manage
const template = { ...templateFile('mein-check', { name: 'Mein Check' }), hash: 'h1' }
const step = (id: string): TemplateStep => ({ kind: 'delete', origin: 'repo', id })
const noSpace = { kind: 'failed' as const, reason: 'no-space' as const, entry: '.minimap/templates/b.md' }

describe('Stilles Speichern und Rückfragen des Entwurfs (app-rahmen/90)', () => {
  const state = { dirty: true, problem: undefined, conflict: false, asking: false, naming: false }

  it('speichert eine geänderte, gültige Vorlage ohne offene Wahl oder Frage', () => {
    expect(autosaveReady(state, false)).toBe(true)
    expect(autosaveReady({ ...state, dirty: false }, false)).toBe(false)
    expect(autosaveReady({ ...state, problem: 'name' }, true)).toBe(false)
    expect(autosaveReady({ ...state, conflict: true }, true)).toBe(false)
    expect(autosaveReady({ ...state, asking: true }, true)).toBe(false)
  })

  it('eine neue Vorlage erst, wenn ihr Name feststeht, beim Verlassen aber gleich', () => {
    expect(autosaveReady({ ...state, naming: true }, false)).toBe(false)
    expect(autosaveReady({ ...state, naming: true }, true)).toBe(true)
  })

  it('sagt „Nicht gespeichert“ nur, solange ein Problem eine Änderung aufhält', () => {
    expect(heldWord(true, 'prompt', 'Nicht gespeichert')).toBe('Nicht gespeichert')
    expect(heldWord(false, 'prompt', 'Nicht gespeichert')).toBe('')
    expect(heldWord(true, undefined, 'Nicht gespeichert')).toBe('')
  })

  it('unterscheidet den Konflikt beim Speichern von einer Änderung außerhalb', () => {
    expect(conflictTextOf('save', words)).toBe(words.changed)
    expect(conflictTextOf('outside', words)).toBe(words.outside)
  })

  it('nennt in der Frage vor dem ersten Speichern die Einstiege und den Ort', () => {
    const repo = seedAskTextOf(['ticket', 'new-bug'], 'repo', words)
    expect(repo).toContain('bei Ticket, Neuer Bug nicht mehr')
    expect(repo).toContain('im Repository')
    expect(seedAskTextOf(['ticket'], 'local', words)).toContain('lokal mit anlegen')
    expect(seedAskTextOf(undefined, undefined, words)).toContain('lokal')
  })
})

describe('Wie Speichern ausgeht', () => {
  const ohneVorgaben = { ran: false } as const

  it('lässt den Entwurf bei einem Konflikt und sagt, warum die Vorlage nicht geschrieben ist', () => {
    expect(saveVerdict({ kind: 'conflict' }, ohneVorgaben, words)).toEqual({ kind: 'conflict' })
    expect(
      saveVerdict({ kind: 'refused', failure: { step: step('b'), result: { kind: 'exists' } } }, ohneVorgaben, words)
    ).toEqual({ kind: 'refused', failure: words.exists })
    expect(
      saveVerdict({ kind: 'refused', failure: { step: step('b'), result: { kind: 'refused' } } }, ohneVorgaben, words)
    ).toEqual({ kind: 'refused', failure: words.refused })
    const failed = saveVerdict({ kind: 'refused', failure: { step: step('b'), result: noSpace } }, ohneVorgaben, words)
    expect(failed).toMatchObject({ kind: 'refused', failure: expect.stringContaining('kein Speicherplatz') })
  })

  it('meldet die gespeicherte Vorlage, ohne Vorgaben schlicht', () => {
    expect(saveVerdict({ kind: 'saved', template, failures: [] }, ohneVorgaben, words)).toEqual({
      kind: 'saved',
      template,
      message: { notice: 'Vorlage „Mein Check“ gespeichert.' }
    })
  })

  it('nennt jeden späteren Schritt, der nicht gelang, vor dem Anlegen der Vorgaben', () => {
    const verdict = saveVerdict(
      {
        kind: 'saved',
        template,
        failures: [
          { step: step('a'), result: { kind: 'changed' } },
          { step: step('c'), result: { kind: 'refused' } }
        ]
      },
      { ran: true, result: { ok: true, entries: [{ action: 'create' }] } },
      words
    )
    expect(verdict).toEqual({
      kind: 'saved',
      template,
      message: { failure: `${words.partial('a', words.changed)} ${words.partial('c', words.refused)}` }
    })
  })

  it('zählt angelegte und ausgelassene Vorgaben; scheitert das Anlegen, ist es ein Fehler', () => {
    const entries = [{ action: 'create' as const }, { action: 'create' as const }, { action: 'skip' as const }]
    expect(
      saveVerdict({ kind: 'saved', template, failures: [] }, { ran: true, result: { ok: true, entries } }, words)
    ).toMatchObject({ message: { notice: 'Vorlage „Mein Check“ gespeichert. 2 Vorlagen angelegt, 1 ausgelassen.' } })
    expect(
      saveVerdict(
        { kind: 'saved', template, failures: [] },
        { ran: true, result: { ok: false, message: 'weg' } },
        words
      )
    ).toMatchObject({ message: { failure: 'Vorlage „Mein Check“ gespeichert. Anlegen gescheitert: weg' } })
  })
})

describe('Wie Löschen ausgeht', () => {
  it('ein anderer Stand ist ein Konflikt; gelöscht oder schon weg meldet es; sonst sagt es warum', () => {
    expect(removeVerdict({ kind: 'changed' }, 'B', words)).toEqual({ kind: 'conflict' })
    expect(removeVerdict({ kind: 'deleted' }, 'B', words)).toEqual({ kind: 'removed', notice: 'Vorlage „B“ gelöscht.' })
    expect(removeVerdict({ kind: 'missing' }, 'B', words)).toEqual({ kind: 'removed', notice: 'Vorlage „B“ gelöscht.' })
    expect(removeVerdict({ kind: 'refused' }, 'B', words)).toEqual({ kind: 'failed', failure: words.refused })
    expect(removeVerdict(noSpace, 'B', words)).toMatchObject({
      kind: 'failed',
      failure: expect.stringContaining('kein Speicherplatz')
    })
  })
})
