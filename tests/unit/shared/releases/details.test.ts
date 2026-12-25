/** Name, Zieldatum und Status auf der Seite eines Releases (releases/08). */
import { describe, expect, it } from 'vitest'
import { detailChange, settledEdit, statusChoices, withEdit } from '@src/shared/releases/details'
import { isReleaseDay } from '@src/shared/releases/values'
import { readFile, release, releaseFile } from '../../release-builders'

const one = release({ name: 'Anfang', plannedReleaseDate: '2027-01-15' })

describe('Eingaben', () => {
  it('behält nur, was vom gelesenen Stand abweicht, auch ein Leerzeichen beim Tippen', () => {
    expect(withEdit({}, { name: 'Anfang ' }, one)).toEqual({ name: 'Anfang ' })
    expect(withEdit({ name: 'Ende', status: 'cancelled' }, { name: 'Anfang' }, one)).toEqual({ status: 'cancelled' })
    expect(withEdit({}, { name: '', plannedReleaseDate: '' }, release())).toEqual({})
  })

  it('lässt nach einem neuen Stand weg, was er schon enthält', () => {
    const edit = { name: 'Ende ', plannedReleaseDate: '2027-02-01' }
    expect(settledEdit(edit, { ...one, name: 'Ende' })).toEqual({ plannedReleaseDate: '2027-02-01' })
  })

  it('kürzt beim Tippen nicht: Das Leerzeichen vor dem nächsten Wort bleibt', () => {
    expect(settledEdit({ name: 'Neuer ' }, one)).toEqual({ name: 'Neuer ' })
  })

  it('lässt an einem abgesagten Release nur „geplant“ zu, an einem veröffentlichten nichts', () => {
    const edit = { name: 'Ende', status: 'planned' } as const
    expect(settledEdit(edit, { ...one, status: 'cancelled' })).toEqual({ status: 'planned' })
    expect(settledEdit(edit, { ...one, status: 'released' })).toEqual({})
  })
})

it('bietet „veröffentlicht“ nie an (D9)', () => {
  expect(statusChoices({ status: 'in-progress' })).toEqual(['planned', 'in-progress', 'cancelled'])
  expect(statusChoices({ status: 'cancelled' })).toEqual(['planned', 'cancelled'])
  expect(statusChoices({ status: 'released' })).toEqual([])
})

describe('detailChange', () => {
  const file = releaseFile({ name: 'Anfang', plannedReleaseDate: '2027-01-15' })

  it('nennt genau die geänderten Felder; geleert heißt `null`', () => {
    expect(detailChange(file, { name: ' ', plannedReleaseDate: '', status: 'in-progress' })?.fields).toEqual({
      name: null,
      plannedReleaseDate: null,
      status: 'in-progress'
    })
    expect(detailChange(file, { name: ' Ende ' })).toEqual({
      fileName: '0.1.0.md',
      hash: 'h-0.1.0.md',
      fields: { name: 'Ende' }
    })
  })

  it('gibt ohne Abweichung und für eine ungültige Datei keine Änderung', () => {
    expect(detailChange(file, { name: 'Anfang ' })).toBeUndefined()
    expect(detailChange(readFile('0.1.0.md', 'version: "0.1'), { name: 'Ende' })).toBeUndefined()
  })
})

it('kennt nur Tage, die es im Kalender gibt', () => {
  expect(['2027-02-28', '2027-02-30', '12027-01-01', ''].map(isReleaseDay)).toEqual([true, false, false, false])
})
