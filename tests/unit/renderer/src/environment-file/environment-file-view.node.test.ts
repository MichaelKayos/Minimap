import { describe, expect, it } from 'vitest'
import { changed, draftOf, fieldsOf, stateWord } from '@src/renderer/src/environment-file/environment-file-view'
import { EMPTY_FIELDS } from '@src/shared/environment-file/model'
import { environmentFile as words } from '@src/shared/i18n/de/environment-file'

const fields = {
  name: 'Nordlicht',
  docs: { product: 'PRODUCT.md' },
  backlog: '.scratch',
  whiteboards: 'Skizzen',
  setup: ['npm install']
}

describe('stateWord', () => {
  it('nennt den Stand als Wort, bei ungültiger Datei mit Grund', () => {
    expect(stateWord({ state: 'missing' }, words)).toBe('fehlt')
    expect(stateWord({ state: 'valid', fields, invalid: [], version: 'v' }, words)).toBe('gültig')
    expect(stateWord({ state: 'valid', fields, invalid: ['backlog'], version: 'v' }, words)).toBe('teilweise ungültig')
    expect(stateWord({ state: 'invalid', problem: 'no-head', version: 'v' }, words)).toBe('ungültig: ohne Frontmatter')
  })
})

describe('Entwurf', () => {
  it('Felder und Entwurf gehen ineinander über', () => {
    expect(fieldsOf(draftOf(fields))).toEqual(fields)
    expect(fieldsOf(draftOf(EMPTY_FIELDS))).toEqual(EMPTY_FIELDS)
  })

  it('trimmt, leere Felder sind nicht gesetzt, leere Zeilen fallen weg', () => {
    const draft = { ...draftOf(EMPTY_FIELDS), name: '  A ', backlog: ' ', setup: 'npm ci\n\n  npm test  \n' }
    expect(fieldsOf(draft)).toEqual({ ...EMPTY_FIELDS, name: 'A', setup: ['npm ci', 'npm test'] })
  })

  it('geändert ist nur, was anders geschrieben würde', () => {
    expect(changed({ ...draftOf(fields), name: 'Nordlicht ' }, fields)).toBe(false)
    expect(changed({ ...draftOf(fields), name: 'Polarlicht' }, fields)).toBe(true)
  })
})
