import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import {
  canSaveEpic,
  epicDeleteNotice,
  epicFormDirty,
  epicFormTexts,
  epicPickNotice,
  epicShownId,
  fieldEpicOptions,
  NEW_EPIC,
  oneLine
} from '@src/renderer/src/workflow/epic-field'
import { gameEpics, gameFeatures } from '../../../game-repo.testutil'

// Die Dialoge eines Epics: Speichern, Wörter je Modus und Meldungen (infrastructure/27).

const words = messagesFor('de').workflow.epic

describe('Feld „Epic“ mit Vorbelegung', () => {
  const ids = (value: string) => fieldEpicOptions(gameEpics, gameFeatures, value).map(({ id }) => id)

  it('hängt ein vorbelegtes Epic an, das es weder gibt noch ein Feature nennt', () => {
    const options = fieldEpicOptions(gameEpics, gameFeatures, 'neu-hier')
    expect(options.at(-1)).toEqual({ id: 'neu-hier', title: 'neu-hier', listed: false, readonly: false })
    expect(options.slice(0, -1).every(({ readonly }) => !readonly)).toBe(true)
  })

  it('zeigt eine ungültige ID nur an, ohne sie anzubieten', () => {
    expect(fieldEpicOptions(gameEpics, gameFeatures, 'Farm Wirtschaft').at(-1)).toMatchObject({ readonly: true })
  })

  it('hängt nichts an ohne Wahl, bei „Neues Epic …“ oder einem bekannten Epic', () => {
    const plain = ids('')
    expect(ids(NEW_EPIC)).toEqual(plain)
    expect(ids('welt')).toEqual(plain)
    expect(ids('aussenwelt')).toEqual(plain)
  })
})

describe('Neues Epic, Epic eintragen, Epic bearbeiten', () => {
  const entry = { title: 'Welt', description: 'Karte und Dorf.' }

  it('fasst die Beschreibung in eine Zeile', () => {
    expect(oneLine('  Karte\n und   Dorf. ')).toBe('Karte und Dorf.')
  })

  it('ist ohne Eintrag immer geändert; sonst zählen Titel ohne Rand und Beschreibung in einer Zeile', () => {
    expect(epicFormDirty(undefined, 'Welt', '')).toBe(true)
    expect(epicFormDirty(entry, ' Welt ', 'Karte\nund Dorf.')).toBe(false)
    expect(epicFormDirty(entry, 'Welten', 'Karte und Dorf.')).toBe(true)
    expect(epicFormDirty(entry, 'Welt', 'Karte.')).toBe(true)
  })

  it('speichert mit Titel; Bearbeiten braucht dazu eine Änderung, und nie während des Schreibens', () => {
    expect(canSaveEpic('new', 'Welt', false, false)).toBe(true)
    expect(canSaveEpic('register', 'Welt', false, false)).toBe(true)
    expect(canSaveEpic('edit', 'Welt', false, false)).toBe(false)
    expect(canSaveEpic('edit', 'Welt', true, false)).toBe(true)
    expect(canSaveEpic('new', '  ', true, false)).toBe(false)
    expect(canSaveEpic('new', 'Welt', true, true)).toBe(false)
  })

  it('zeigt beim Anlegen die ID aus dem Titel, sonst die feste', () => {
    const idFor = (title: string) => `id-${title.trim()}`
    expect(epicShownId('new', ' Welt ', undefined, idFor)).toBe('id-Welt')
    expect(epicShownId('new', '  ', undefined, idFor)).toBe('…')
    expect(epicShownId('edit', 'Neu', 'welt', idFor)).toBe('welt')
    expect(epicShownId('register', 'Neu', undefined, idFor)).toBe('')
  })

  it('nimmt je Modus Überschrift, Hinweis zur ID, Knopf und Meldung', () => {
    const idle = { busy: false, dirty: true }
    expect(epicFormTexts('new', undefined, idle, words)).toMatchObject({
      heading: words.newEpic.title,
      idHint: words.newEpic.idHint,
      submit: words.newEpic.create,
      submitTitle: undefined
    })
    expect(epicFormTexts('new', undefined, idle, words).done('Welt')).toBe(words.newEpic.created('Welt'))
    const register = epicFormTexts('register', 'aussenwelt', idle, words)
    expect(register).toMatchObject({
      heading: words.register.title('aussenwelt'),
      idHint: words.register.idHint,
      submit: words.register.submit
    })
    expect(register.done('Außenwelt')).toBe(words.register.registered('Außenwelt'))
    const edit = epicFormTexts('edit', 'welt', idle, words)
    expect(edit).toMatchObject({ heading: words.edit.title, idHint: words.edit.idHint, submit: words.edit.save })
    expect(edit.done('Welt')).toBe(words.edit.saved)
  })

  it('sagt beim Bearbeiten ohne Änderung „Nichts geändert.“ und während des Schreibens den Knopf beschäftigt', () => {
    expect(epicFormTexts('edit', 'welt', { busy: false, dirty: false }, words).submitTitle).toBe(words.edit.unchanged)
    expect(epicFormTexts('new', undefined, { busy: false, dirty: true }, words).submitTitle).toBeUndefined()
    for (const mode of ['new', 'register', 'edit'] as const)
      expect(epicFormTexts(mode, 'x', { busy: true, dirty: true }, words).submit).toBe(words.newEpic.busy)
  })
})

describe('Meldungen von „Epic …“ und „Epic löschen?“', () => {
  it('nennt das Epic mit Titel, sonst mit ID; ohne Epic steht das Feature wieder in der Übersicht', () => {
    expect(epicPickNotice('Acker', 'welt', 'Welt', words.pick)).toBe(words.pick.assigned('Acker', 'Welt'))
    expect(epicPickNotice('Acker', 'aussenwelt', undefined, words.pick)).toBe(
      words.pick.assigned('Acker', 'aussenwelt')
    )
    expect(epicPickNotice('Acker', '', undefined, words.pick)).toBe(words.pick.removed('Acker'))
  })

  it('zählt beim Löschen die Features; blieb epic: irgendwo stehen, nennt es sie', () => {
    expect(epicDeleteNotice('Welt', { failed: [], members: 2 }, words.delete)).toBe(words.delete.deleted('Welt', 2))
    expect(epicDeleteNotice('Welt', { failed: ['Acker'], members: 2 }, words.delete)).toBe(
      words.delete.partial('Welt', ['Acker'])
    )
  })
})
