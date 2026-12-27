import { describe, expect, it } from 'vitest'
import { reviewPath } from '@src/shared/git/review-diff'

// Pfadwache für den Diff einer Prüfung (ADR 0023): nur relative Git-Pfade mit `/` innerhalb des Worktrees.
describe('reviewPath', () => {
  it.each(['src/app.ts', 'Src/App.TS', 'README.md', 'a..b/c.ts', 'dir/.hidden', 'ordner mit leerzeichen/ä.md'])(
    'lässt %s zu',
    (path) => {
      expect(reviewPath(path)).toBe(true)
    }
  )

  it.each(['..', '../geheim', 'src/../../geheim', 'src/..', './src/app.ts', 'src/./app.ts', ''])(
    'verweigert Traversal und leere Pfade: %s',
    (path) => {
      expect(reviewPath(path)).toBe(false)
    }
  )

  it.each(['/etc/passwd', 'C:/Windows/win.ini', 'c:/windows/win.ini', 'D:relativ', '\\\\server\\share\\a'])(
    'verweigert absolute Pfade unabhängig von Groß- und Kleinschreibung: %s',
    (path) => {
      expect(reviewPath(path)).toBe(false)
    }
  )

  it.each(['src\\app.ts', '..\\geheim', 'src\\..\\..\\geheim'])('verweigert Windows-Trenner: %s', (path) => {
    expect(reviewPath(path)).toBe(false)
  })

  it.each(['-p', '--output=/tmp/x', 'ordner/', 'a\0b'])('verweigert Optionen, Ordner und Nullbytes: %j', (path) => {
    expect(reviewPath(path)).toBe(false)
  })
})
