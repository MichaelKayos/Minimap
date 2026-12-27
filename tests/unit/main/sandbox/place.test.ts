import { posix } from 'node:path'
import { describe, expect, it } from 'vitest'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { sandboxPlace } from '@src/main/sandbox'
import { absolutePath } from '@src/shared/brands'

const standard = { userData: absolutePath('/home/a/.config/Minimap'), sandboxes: absolutePath('/daten/sandboxes') }
const profileAt = (userData: string) => ({ file: (...parts: string[]) => absolutePath(posix.join(userData, ...parts)) })

describe('Ort der Sandboxes', () => {
  it('nimmt im Standardprofil den Ordner des Systems, sonst einen eigenen mit eigener Kennung', () => {
    const own = sandboxPlace(profileAt('/home/a/.config/Minimap'), standard, 'posix', sha256OfText)
    expect(own.root).toBe('/daten/sandboxes')
    expect(own.profile).toMatch(/^[0-9a-f]{16}$/)
    for (const other of ['/tmp/dev', '/home/a/.config/Minimap/dev', '/home/a/.config']) {
      const place = sandboxPlace(profileAt(other), standard, 'posix', sha256OfText)
      expect(place.root).toBe(posix.join(other, 'Sandboxes'))
      expect(place.profile).not.toBe(own.profile)
    }
  })

  it('unterscheidet unter Windows Groß und Klein nicht', () => {
    const windows = { userData: absolutePath('C:\\Users\\a\\Minimap'), sandboxes: absolutePath('D:\\S') }
    const at = (path: string) => sandboxPlace({ file: () => absolutePath(path) }, windows, 'win32', sha256OfText)
    expect(at('c:\\users\\A\\minimap')).toEqual(at('C:\\Users\\a\\Minimap'))
    expect(at('c:\\users\\A\\minimap').root).toBe('D:\\S')
  })
})
