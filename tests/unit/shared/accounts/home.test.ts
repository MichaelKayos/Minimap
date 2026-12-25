import { describe, expect, it } from 'vitest'
import { fromHome, shortFolder } from '@src/shared/accounts/home'

describe('„~“ am Anfang eines Ordners', () => {
  it.each([
    ['~/.claude-x', '/home/a', 'posix', '/home/a/.claude-x'],
    ['~', '/home/a', 'posix', '/home/a'],
    ['~\\.claude-x', 'C:\\Users\\a', 'win32', 'C:\\Users\\a\\.claude-x'],
    ['~/.claude-x', 'C:\\Users\\a', 'win32', 'C:\\Users\\a\\.claude-x'],
    ['~b/.claude', '/home/a', 'posix', '~b/.claude'],
    ['~\\x', '/home/a', 'posix', '~\\x'],
    ['/k/~/x', '/home/a', 'posix', '/k/~/x']
  ] as const)('löst „%s“ mit %s (%s) zu „%s“ auf', (folder, home, platform, full) => {
    expect(fromHome(folder, home, platform)).toBe(full)
  })

  it.each([
    ['/home/a/.claude', '/home/a', 'posix', '~/.claude'],
    ['/home/a', '/home/a', 'posix', '~'],
    ['/home/ab/.claude', '/home/a', 'posix', '/home/ab/.claude'],
    ['c:\\users\\a\\.Claude-X', 'C:\\Users\\a', 'win32', '~\\.Claude-X'],
    ['/Volumes/Stick/.claude', '/Users/a', 'darwin', '/Volumes/Stick/.claude']
  ] as const)('kürzt %s mit %s (%s) zu %s', (folder, home, platform, short) => {
    expect(shortFolder(folder, home, platform)).toBe(short)
  })
})
