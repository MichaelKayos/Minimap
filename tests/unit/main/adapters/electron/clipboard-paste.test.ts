import { describe, expect, it, vi } from 'vitest'
import { readPaste, type PasteBoard } from '../../../../../src/main/adapters/electron/clipboard-paste'

/** Eine Zwischenablage wie unter Windows gemessen (Ticket terminal/16). */
function board(text: string, items: Record<string, string>): PasteBoard {
  return {
    readText: async () => text,
    read: async () => [
      {
        types: Object.keys(items),
        getType: async (type: string) => new Blob([items[type] ?? ''])
      }
    ]
  }
}

const log = { error: vi.fn() }

describe('Was Strg+V einfügt', () => {
  it('nimmt Text, auch wenn daneben ein Bild liegt', async () => {
    expect(await readPaste(board('Hallo', { 'text/plain': 'Hallo', 'image/png': 'png' }), log)).toEqual({
      kind: 'text',
      text: 'Hallo'
    })
  })

  it('erkennt ein Bild am Format, auch eines aus dem Browser mit HTML daneben (T14)', async () => {
    expect(
      await readPaste(
        board('', { 'image/png': 'png', 'electron application/osclipboard;format="DataObject"': '' }),
        log
      )
    ).toEqual({ kind: 'image' })
    expect(await readPaste(board('', { 'text/html': '<img src="x">', 'image/png': 'png' }), log)).toEqual({
      kind: 'image'
    })
    expect(await readPaste(board('', { 'image/jpeg': 'jpg' }), log)).toEqual({ kind: 'image' })
  })

  it('gibt kopierte Dateien als Pfade (T14)', async () => {
    const uris = 'file:///D:/Projects/test/a%20b.txt\r\nfile:///C:/Windows/win.ini\r\n'
    const paths =
      process.platform === 'win32'
        ? ['D:\\Projects\\test\\a b.txt', 'C:\\Windows\\win.ini']
        : ['/D:/Projects/test/a b.txt', '/C:/Windows/win.ini']
    expect(
      await readPaste(
        board('', { 'text/uri-list': uris, 'electron application/osclipboard;format="FileName"': '' }),
        log
      )
    ).toEqual({ kind: 'files', paths })
  })

  it('meldet nichts Einfügbares, auch bei Adressen, die keine Dateien sind', async () => {
    expect(await readPaste(board('', {}), log)).toEqual({ kind: 'nothing' })
    expect(await readPaste(board('', { 'text/uri-list': 'https://example.com/\r\n' }), log)).toEqual({
      kind: 'nothing'
    })
    expect(
      await readPaste(board('', { 'electron application/osclipboard;format="Ole Private Data"': '' }), log)
    ).toEqual({ kind: 'nothing' })
  })

  it('meldet nichts Einfügbares, wenn das Lesen scheitert', async () => {
    expect(
      await readPaste(
        {
          readText: async () => '',
          read: async () => {
            throw new Error('besetzt')
          }
        },
        log
      )
    ).toEqual({ kind: 'nothing' })
    expect(log.error).toHaveBeenCalledWith('Zwischenablage lesen', expect.any(Error))
  })
})
