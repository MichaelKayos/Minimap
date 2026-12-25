import { afterEach, describe, expect, it } from 'vitest'
import { useLanguage } from '@src/shared/i18n/current'
import {
  deletedFolderName,
  deletedIdOf,
  SANDBOX_ID,
  sandboxFolderName,
  sandboxIdFrom,
  sandboxIdOf,
  stagingFolderName,
  stagingIdOf,
  worktreesFolderName
} from '@src/shared/sandbox/folder-name'
import {
  parseSandboxMarker,
  SANDBOX_MARKER_PATH,
  sandboxMarkerText,
  withDeletionSettled,
  withNotDeleted,
  withoutDeletionSettled
} from '@src/shared/sandbox/marker'
import { sandboxFailureOf } from '@src/shared/sandbox/model'
import { sandboxName } from '@src/shared/sandbox/name'

const marker = { id: 'abc234', createdAt: 1_800_000_000_000, profile: 'p1', firstCommit: 'a'.repeat(40) }

describe('Markierung einer Sandbox', () => {
  it('liegt unter .minimap und liest sich, wie sie geschrieben wurde', () => {
    expect(SANDBOX_MARKER_PATH).toBe('.minimap/sandbox.json')
    expect(parseSandboxMarker(sandboxMarkerText(marker))).toEqual({ version: 1, ...marker })
  })

  it('stört sich nicht an unbekannten Feldern und einer BOM', () => {
    const text = `\uFEFF${JSON.stringify({ version: 1, ...marker, notDeleted: 'changes' })}`
    expect(parseSandboxMarker(text)).toMatchObject(marker)
  })

  it('nimmt den Grund eines gescheiterten Löschens auf und lässt alles andere', () => {
    const notDeleted = { reason: 'busy' as const, at: 1_800_000_000_001 }
    const old = JSON.stringify({ version: 1, ...marker, fremd: { a: 1 } })
    const text = withNotDeleted(`\uFEFF${old}`, notDeleted) ?? ''
    expect(JSON.parse(text)).toEqual({ version: 1, ...marker, fremd: { a: 1 }, notDeleted })
    expect(parseSandboxMarker(text)).toEqual({ version: 1, ...marker, notDeleted })
    expect(parseSandboxMarker(old)?.notDeleted).toBeUndefined()
    expect(withNotDeleted('{ kaputt', notDeleted)).toBeUndefined()
    expect(withNotDeleted('{}', notDeleted)).toBeUndefined()
  })

  it('vermerkt, dass das Löschen feststeht; Zurücknehmen und ein gescheitertes Löschen entfernen das', () => {
    const plain = sandboxMarkerText(marker)
    const settled = withDeletionSettled(plain, 5) ?? ''
    expect(parseSandboxMarker(settled)).toEqual({ version: 1, ...marker, deletionSettledAt: 5 })
    expect(withoutDeletionSettled(settled)).toBe(plain)
    expect(withNotDeleted(settled, { reason: 'busy', at: 6 })).not.toContain('deletionSettledAt')
    expect(withDeletionSettled('{}', 5)).toBeUndefined()
  })

  it.each([
    ['leer', ''],
    ['kein JSON', '{ kaputt'],
    ['kein Objekt', '[]'],
    ['neuere Fassung', JSON.stringify({ version: 2, ...marker })],
    ['ohne Kennung', JSON.stringify({ version: 1, ...marker, id: undefined })],
    ['fremde Kennung', JSON.stringify({ version: 1, ...marker, id: '../../x' })],
    ['Zeit als Text', JSON.stringify({ version: 1, ...marker, createdAt: 'heute' })],
    ['Zeit außerhalb', JSON.stringify({ version: 1, ...marker, createdAt: 9e15 })],
    ['leeres Profil', JSON.stringify({ version: 1, ...marker, profile: '' })],
    ['kein Hash', JSON.stringify({ version: 1, ...marker, firstCommit: 'HEAD' })]
  ])('gilt nicht: %s', (_name, text) => {
    expect(parseSandboxMarker(text)).toBeUndefined()
  })
})

describe('Namen im Sandbox-Ordner', () => {
  it('macht aus jedem Byte ein Zeichen und liest die Kennung zurück', () => {
    for (let byte = 0; byte < 256; byte++) {
      const id = sandboxIdFrom(new Uint8Array(6).fill(byte))
      expect(id).toMatch(SANDBOX_ID)
      expect(sandboxIdOf(sandboxFolderName(id))).toBe(id)
    }
  })

  it('liest die Kennung aus den Resten des Anlegens und Löschens, nie aus dem Ordner der Worktrees', () => {
    expect(stagingIdOf(stagingFolderName('abc234'))).toBe('abc234')
    expect(deletedIdOf(deletedFolderName('abc234'))).toBe('abc234')
    expect(deletedIdOf(worktreesFolderName(deletedFolderName('abc234')))).toBeUndefined()
    expect(deletedIdOf(sandboxFolderName('abc234'))).toBeUndefined()
    expect(stagingIdOf(deletedFolderName('abc234'))).toBeUndefined()
    expect(worktreesFolderName(sandboxFolderName('abc234'))).toBe('sandbox-abc234.worktrees')
  })

  it('erkennt nur fertige Sandboxes', () => {
    for (const name of [
      stagingFolderName('abc234'),
      'sandbox-',
      'sandbox-abc23',
      'sandbox-abc2345',
      'sandbox-ABC234',
      'projekt'
    ])
      expect(sandboxIdOf(name)).toBeUndefined()
  })
})

describe('Angezeigter Name', () => {
  afterEach(() => useLanguage('de'))

  it('nennt Datum und Uhrzeit in der Sprache der App', () => {
    const at = new Date(2026, 11, 22, 14, 5).getTime()
    expect(sandboxName(at)).toBe('Sandbox · 22.12.2026 14:05')
    useLanguage('en')
    expect(sandboxName(at)).toMatch(/^Sandbox · Dec 22, 2026 2:05\sPM$/)
  })
})

it('fasst die Gründe des Datei-Ports zusammen', () => {
  expect(sandboxFailureOf('no-space')).toBe('no-space')
  expect(sandboxFailureOf('denied')).toBe('denied')
  expect(sandboxFailureOf('read-only')).toBe('denied')
  expect(sandboxFailureOf('locked')).toBe('failed')
  expect(sandboxFailureOf(undefined)).toBe('failed')
})
