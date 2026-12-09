import { describe, expect, it } from 'vitest'
import { extensionOf, previewClassOf, sortEntries, type ExplorerEntry } from '../../../src/shared/explorer'
import { isBlockedReason } from '../../../src/shared/explorer-delete'
import { saveProblemText } from '../../../src/shared/save-problem'
import { messagesFor } from '../../../src/shared/i18n'

describe('extensionOf', () => {
  it.each([
    ['a.TXT', '.txt'],
    ['dir/a.tar.gz', '.gz'],
    ['C:\\p.x\\prog', ''],
    ['.bashrc', ''],
    ['a.', '.'],
    ['ohne', '']
  ])('%s -> %s', (path, extension) => expect(extensionOf(path)).toBe(extension))
})

describe('sortEntries', () => {
  const file = (name: string): ExplorerEntry => ({ name, kind: 'file' })
  const folder = (name: string): ExplorerEntry => ({ name, kind: 'folder' })

  it('stellt Ordner vor Dateien, zählt Zahlen als Zahlen und ändert die Eingabe nicht', () => {
    const input = [file('a10.md'), file('a2.md'), folder('zeta'), folder('Äpfel')]
    expect(sortEntries(input, 'de-DE').map((entry) => entry.name)).toEqual(['Äpfel', 'zeta', 'a2.md', 'a10.md'])
    expect(input[0]?.name).toBe('a10.md')
  })

  it('sortiert in der Sprache der Oberfläche', () => {
    const names = (locale: string): string[] => sortEntries([file('z'), file('ä')], locale).map((entry) => entry.name)
    expect(names('de-DE')).toEqual(['ä', 'z'])
    expect(names('sv-SE')).toEqual(['z', 'ä'])
  })
})

describe('previewClassOf', () => {
  it.each([
    ['a.PNG', { kind: 'image', mimeType: 'image/png' }],
    ['a.jpg', { kind: 'image', mimeType: 'image/jpeg' }],
    ['a.svg', { kind: 'image', mimeType: 'image/svg+xml' }],
    ['a.pdf', { kind: 'no-text' }],
    ['a.md', { kind: 'text' }],
    ['LICENSE', { kind: 'text' }],
    ['constructor', { kind: 'text' }]
  ])('%s', (entry, expected) => expect(previewClassOf(entry)).toEqual(expected))
})

describe('isBlockedReason', () => {
  it.each([
    ['Access is denied.', true],
    ['Zugriff verweigert', true],
    ['EPERM: operation not permitted', true],
    ['Datei wird von einem anderen Prozess verwendet', true],
    ['No trash available', false]
  ])('%s', (reason, blocked) => expect(isBlockedReason(reason)).toBe(blocked))
})

describe('saveProblemText', () => {
  const text = messagesFor('de').failures.save
  it.each([
    ['missing', text.folderGone],
    ['not-a-file', text.notAFile],
    ['locked', text.noPermission],
    ['denied', text.noPermission],
    ['no-space', text.diskFull],
    ['read-only', text.readOnly],
    ['exists', text.existsNow],
    ['failed', text.notSaved],
    ['toString', text.notSaved]
  ])('%s', (reason, expected) => expect(saveProblemText(reason, text)).toBe(expected))
})
