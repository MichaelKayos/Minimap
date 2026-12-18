import { describe, expect, it } from 'vitest'
import { setupOriginLine } from '@src/renderer/src/sessions/setup-origins'

describe('Herkunft der Befehle über der Rückfrage (worktree-management/19)', () => {
  it('die Datei, bei einer Lockdatei mit ihrer Installation; mehrere mit Komma', () => {
    expect(setupOriginLine([{ file: '.minimap/worktree.json' }])).toBe('.minimap/worktree.json')
    expect(
      setupOriginLine([
        { file: 'package-lock.json', command: 'npm ci' },
        { file: 'uv.lock', command: 'uv sync' }
      ])
    ).toBe('package-lock.json → npm ci, uv.lock → uv sync')
  })

  it('ohne Angabe nichts', () => {
    expect(setupOriginLine(undefined)).toBe('')
  })
})
