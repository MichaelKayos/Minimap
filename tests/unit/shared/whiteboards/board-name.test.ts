import { describe, expect, it } from 'vitest'
import { entryPath, ROOT_ENTRY } from '@src/shared/brands'
import { boardNameProblem, boardTarget, newBoardPath } from '@src/shared/whiteboards/board-name'

const folder = entryPath('Whiteboards')

describe('Name eines neuen Whiteboards (whiteboard-canvas/02)', () => {
  it('legt Projektboards am Speicherort und persönliche in der Wurzel an', () => {
    expect(newBoardPath(folder, '  Plan  ')).toBe('Whiteboards/Plan.canvas')
    expect(newBoardPath(ROOT_ENTRY, 'Plan')).toBe('Plan.canvas')
  })

  it.each(['', '   ', '../Plan', 'a/b', 'a\\b', 'con', 'LPT1', 'a:b', 'a*b', '.versteckt', 'x'.repeat(81)])(
    'weist „%s“ ab',
    (name) => {
      expect(newBoardPath(folder, name)).toBeUndefined()
      expect(newBoardPath(ROOT_ENTRY, name)).toBeUndefined()
    }
  )

  it('meldet leer, ungültig und vergeben', () => {
    const existing = ['Whiteboards/Plan.canvas', 'docs/Skizze.canvas']

    expect(boardNameProblem(folder, ' ', existing)).toBe('empty')
    expect(boardNameProblem(folder, 'a/b', existing)).toBe('invalid')
    expect(boardNameProblem(folder, 'plan', existing)).toBe('exists')
    expect(boardNameProblem(folder, 'Skizze', existing)).toBeUndefined()
    expect(boardNameProblem(folder, 'Neu', existing)).toBeUndefined()
  })

  it('erlaubt denselben Namen im anderen Bereich', () => {
    expect(boardNameProblem(ROOT_ENTRY, 'Plan', ['Whiteboards/Plan.canvas'])).toBeUndefined()
    expect(boardNameProblem(ROOT_ENTRY, 'Plan', ['Plan.canvas'])).toBe('exists')
  })

  it('ohne bekannten Ordner gilt nur die Regel für den Namen, und kein Ziel steht da', () => {
    expect(boardNameProblem(undefined, 'Plan', ['Whiteboards/Plan.canvas'])).toBeUndefined()
    expect(boardNameProblem(undefined, 'a/b', [])).toBe('invalid')
    expect([undefined, ROOT_ENTRY, folder].map((at) => boardTarget(at, ''))).toEqual(['', '', 'Whiteboards/'])
    expect(boardTarget(folder, 'Plan')).toBe('Whiteboards/Plan.canvas')
  })
})
