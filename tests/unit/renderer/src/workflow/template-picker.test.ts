import { describe, expect, it } from 'vitest'
import { templateFile } from '../components/workflow/test-support'
import { messagesFor } from '../../../../../src/shared/i18n'
import {
  closesPicker,
  filePathOf,
  initialSelection,
  manyFiles,
  mixedOrigins,
  moveInfo,
  noTemplateOf,
  pickedOf,
  pickerTemplates,
  selectedOf,
  templateChips,
  templateFilePath,
  textOf,
  withEdit,
  withoutEdit
} from '../../../../../src/renderer/src/workflow/template-picker'

const a = templateFile('a', { name: 'A' })
const b = templateFile('b', { name: 'B' })
const none = noTemplateOf('session', 'Keine Vorlage', 'Nur die Datei im Prompt.')

describe('Liste und Vorauswahl', () => {
  it('stellt „Keine Vorlage“ nur mit `none` voran', () => {
    expect(pickerTemplates(true, none, [a, b])).toEqual([none, a, b])
    expect(pickerTemplates(false, none, [a, b])).toEqual([a, b])
    expect(pickerTemplates(undefined, none, [])).toEqual([])
  })

  it('baut „Keine Vorlage“ mit leerem Prompt und leerer ID für den Einstieg', () => {
    expect(none).toMatchObject({ id: '', origin: 'builtin', entries: ['session'], defaults: [], prompt: '' })
  })

  it('wählt vor: „Keine Vorlage“, sonst den Standard, sonst die erste, sonst nichts', () => {
    expect(initialSelection(true, b, [a, b])).toBe('')
    expect(initialSelection(false, b, [a, b])).toBe('b')
    expect(initialSelection(undefined, undefined, [a, b])).toBe('a')
    expect(initialSelection(undefined, undefined, [])).toBe('')
  })

  it('findet die gewählte Vorlage und fällt auf die erste zurück', () => {
    expect(selectedOf([a, b], 'b')).toBe(b)
    expect(selectedOf([a, b], 'weg')).toBe(a)
    expect(selectedOf([], 'a')).toBeUndefined()
  })

  it('spricht ab zwei Dateien von Dateien', () => {
    expect([undefined, 1, 2, 5].map(manyFiles)).toEqual([false, false, true, true])
  })
})

describe('geänderter Text je Vorlage', () => {
  it('nimmt den geänderten Text, sonst den gefüllten, ohne Vorlage nichts', () => {
    expect(textOf({ a: 'mein' }, a, 'gefüllt')).toBe('mein')
    expect(textOf({ a: 'mein' }, b, 'gefüllt')).toBe('gefüllt')
    expect(textOf({ a: '' }, a, 'gefüllt')).toBe('')
    expect(textOf({}, undefined, 'gefüllt')).toBe('')
  })

  it('ändert und setzt zurück, ohne die anderen zu berühren', () => {
    const edits = withEdit({ a: '1' }, 'b', '2')
    expect(edits).toEqual({ a: '1', b: '2' })
    expect(withoutEdit(edits, 'a')).toEqual({ b: '2' })
    expect(edits).toEqual({ a: '1', b: '2' })
  })
})

describe('pickedOf', () => {
  it('meldet einen unveränderten Text nicht und „Mit Optionen“ nur, wenn gewählt', () => {
    expect(pickedOf(a, 'x', false, false)).toEqual({ template: a })
    expect(pickedOf(a, 'x', true, false)).toEqual({ template: a, text: 'x' })
    expect(pickedOf(a, 'x', true, true)).toEqual({ template: a, text: 'x', withOptions: true })
    expect(pickedOf(a, 'x', false, true)).toEqual({ template: a, withOptions: true })
  })
})

describe('Dateien', () => {
  const local = (name: string): string => `(lokal)/${name}`

  it('nennt die Datei im Repository und lokal, eingebaut keine', () => {
    expect(templateFilePath('repo', 'bauen', local)).toBe('.minimap/templates/bauen.md')
    expect(templateFilePath('local', 'bauen', local)).toBe('(lokal)/bauen.md')
    expect(templateFilePath('builtin', 'bauen', local)).toBeUndefined()
    expect(filePathOf('repo', 'x', local)).toBe('.minimap/templates/x.md')
  })
})

describe('Marken', () => {
  const words = messagesFor('de').workflow.templates.picker

  it('zeigt am Standard „Standard“ vor der Herkunft, an „Keine Vorlage“ nichts', () => {
    expect(templateChips(a, 'a', words).map(({ key }) => key)).toEqual(['standard', 'origin'])
    expect(templateChips(b, 'a', words)).toEqual([
      { key: 'origin', class: 'chip', title: words.originHint[b.origin], text: words.origin[b.origin] }
    ])
    expect(templateChips(none, undefined, words)).toEqual([])
  })

  it('lässt die Herkunft weg, wenn die Liste nur eine kennt', () => {
    expect(templateChips(a, 'a', words, false).map(({ key }) => key)).toEqual(['standard'])
    expect(templateChips(b, 'a', words, false)).toEqual([])
    const local = { ...a, id: 'l', origin: 'local' as const }
    const builtin = { ...a, id: 'v', origin: 'builtin' as const }
    expect(
      mixedOrigins([
        { ...a, origin: 'repo' },
        { ...b, origin: 'repo' }
      ])
    ).toBe(false)
    expect(mixedOrigins([{ ...a, origin: 'repo' }, local])).toBe(true)
    expect(mixedOrigins([none, builtin])).toBe(false)
  })
})

describe('Ziel und Esc', () => {
  it('sagt, ob das Ticket wandert', () => {
    expect(moveInfo('verify')).toEqual({ kind: 'moves', target: 'verify' })
    expect(moveInfo(undefined)).toEqual({ kind: 'stays' })
    expect(moveInfo('')).toEqual({ kind: 'stays' })
  })

  it('schließt auf Esc, nicht bei der Eingabe von Schriftzeichen', () => {
    expect(closesPicker({ key: 'Escape', isComposing: false })).toBe(true)
    expect(closesPicker({ key: 'Escape', isComposing: true })).toBe(false)
    expect(closesPicker({ key: 'a', isComposing: false })).toBe(false)
  })
})
