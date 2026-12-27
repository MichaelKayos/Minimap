import { describe, expect, it } from 'vitest'
import { ticket } from '../../../builders'
import {
  affectedTickets,
  canSaveEdit,
  canSunset,
  editDirty,
  editEffect,
  featureEditRequest,
  restoresTickets,
  SHOWN_TICKETS
} from '@src/renderer/src/workflow/feature-dialogs'

const alpha = { title: 'Alpha', description: 'Erstes Feature.' }

describe('editDirty', () => {
  it('ist ohne Änderung nein, auch wenn der Name Leerzeichen am Rand hat', () => {
    expect(editDirty(alpha, 'Alpha', 'Erstes Feature.')).toBe(false)
    expect(editDirty(alpha, ' Alpha ', 'Erstes Feature.')).toBe(false)
  })

  it('ist bei geändertem Namen oder geänderter Beschreibung ja; die Beschreibung zählt ohne Kürzen', () => {
    expect(editDirty(alpha, 'Beta', 'Erstes Feature.')).toBe(true)
    expect(editDirty(alpha, 'Alpha', 'Zweites.')).toBe(true)
    expect(editDirty(alpha, 'Alpha', 'Erstes Feature. ')).toBe(true)
  })

  it('ist ohne Feature nein', () => {
    expect(editDirty(undefined, 'x', 'y')).toBe(false)
  })

  it('ist ja, wenn sich ein anderes Feld geändert hat: Epic oder Autopilot (workflow-board/62)', () => {
    expect(editDirty(alpha, 'Alpha', 'Erstes Feature.', true)).toBe(true)
  })
})

describe('Knöpfe', () => {
  it('speichert nur mit Namen, Änderung und ohne laufendes Schreiben', () => {
    expect(canSaveEdit('Beta', true, false)).toBe(true)
    expect(canSaveEdit('  ', true, false)).toBe(false)
    expect(canSaveEdit('Beta', false, false)).toBe(false)
    expect(canSaveEdit('Beta', true, true)).toBe(false)
  })

  it('stellt nur ohne ungespeicherte Eingaben und ohne laufendes Schreiben ein', () => {
    expect(canSunset(false, false)).toBe(true)
    expect(canSunset(true, false)).toBe(false)
    expect(canSunset(false, true)).toBe(false)
  })

  it('bietet das Wiederherstellen der Tickets nur an, wenn es welche gibt', () => {
    expect(restoresTickets(2, true)).toBe(true)
    expect(restoresTickets(2, false)).toBe(false)
    expect(restoresTickets(0, true)).toBe(false)
  })
})

describe('editEffect', () => {
  it('ordnet jedes Ergebnis zu', () => {
    expect(editEffect({ kind: 'saved' })).toEqual({ kind: 'saved' })
    expect(editEffect({ kind: 'failed', reason: 'locked', entry: 'a/spec.md' })).toEqual({
      kind: 'writeFailed',
      message: 'a/spec.md: Ein anderes Programm hält die Datei.'
    })
    expect(editEffect({ kind: 'changed' })).toEqual({ kind: 'changed' })
    expect(editEffect({ kind: 'refused', reason: 'outside' })).toEqual({ kind: 'outside' })
    expect(editEffect({ kind: 'refused', reason: 'gone' })).toEqual({ kind: 'gone' })
  })
})

describe('affectedTickets', () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      ticket({ number: String(index + 1).padStart(2, '0'), path: `t${index}.md` })
    )

  it('zählt nur offene Tickets', () => {
    const { affected } = affectedTickets([
      ...many(2),
      ticket({ status: 'resolved' }),
      ticket({ status: 'wontfix' }),
      ticket({ status: 'archived' })
    ])
    expect(affected).toHaveLength(2)
  })

  it('zeigt bis zur Grenze alle, darüber „+N weitere“', () => {
    expect(SHOWN_TICKETS).toBe(5)
    expect(affectedTickets(many(5))).toMatchObject({ more: 0 })
    expect(affectedTickets(many(5)).shown).toHaveLength(5)
    const seven = affectedTickets(many(7))
    expect(seven.shown.map(({ number }) => number)).toEqual(['01', '02', '03', '04', '05'])
    expect(seven.more).toBe(2)
    expect(affectedTickets([])).toEqual({ affected: [], shown: [], more: 0 })
  })
})

describe('featureEditRequest', () => {
  const feature = { id: 'alpha', specHash: 'h1' }

  it('schreibt den Namen ohne Leerraum am Rand gegen den gelesenen Stand; ein unverändertes Epic bleibt weg', () => {
    expect(featureEditRequest(feature, '  Alpha ', 'Text', { changed: false, id: 'welt' })).toEqual({
      feature: 'alpha',
      hash: 'h1',
      title: 'Alpha',
      description: 'Text'
    })
  })

  it('nimmt ein geändertes Epic mit, auch leer zum Entfernen', () => {
    expect(featureEditRequest(feature, 'Alpha', '', { changed: true, id: 'welt' })).toMatchObject({ epic: 'welt' })
    expect(featureEditRequest(feature, 'Alpha', '', { changed: true, id: '' })).toMatchObject({ epic: '' })
  })

  it('nimmt eine Markierung nur mit, wenn sie sich geändert hat (workflow-board/62, workflows/87)', () => {
    const epic = { changed: false, id: '' }
    expect(featureEditRequest(feature, 'Alpha', '', epic, { autopilot: true })).toMatchObject({ autopilot: true })
    expect(featureEditRequest(feature, 'Alpha', '', epic, { fastlane: false })).toMatchObject({ fastlane: false })
    expect(featureEditRequest(feature, 'Alpha', '', epic)).not.toHaveProperty('autopilot')
  })
})
