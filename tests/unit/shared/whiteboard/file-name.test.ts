import { describe, expect, it } from 'vitest'
import { canvasEntry, nameFromTitle, whiteboardNameOf } from '@src/shared/whiteboard/file-name'

describe('Namen der Whiteboard-Dateien', () => {
  it('was Windows verbietet, wird ein Leerzeichen; ein reservierter Name bekommt einen Strich', () => {
    expect(['Sessions', 'a/b: c', 'con', 'nul.md', '???', ''].map(nameFromTitle)).toEqual([
      'Sessions',
      'a b c',
      '_con',
      '_nul.md',
      'Whiteboard',
      'Whiteboard'
    ])
  })

  it('ein langer Titel nutzt den Platz bis zur Zahl und zerteilt kein Zeichen', () => {
    expect(nameFromTitle('a'.repeat(200))).toBe('a'.repeat(72))
    expect(nameFromTitle(`${'a'.repeat(71)}😀b`)).toBe('a'.repeat(71))
    expect(nameFromTitle('😀'.repeat(60))).toBe('😀'.repeat(36))
  })

  it('ein vorhandenes heißt wie seine Datei ohne Endung', () => {
    expect(whiteboardNameOf('.minimap/whiteboards/Retro Q4.canvas')).toBe('Retro Q4')
    expect(whiteboardNameOf('plan.CANVAS')).toBe('plan')
  })

  it('nur eine .canvas unter der Wurzel ist eine Datei eines Whiteboards', () => {
    expect(canvasEntry('docs/a:b.Canvas')).toBe('docs/a:b.Canvas')
    for (const path of ['../a.canvas', '/a.canvas', 'C:/a.canvas', 'c:\\a.canvas', 'docs/a.md', '.canvas/x', ''])
      expect(canvasEntry(path), path).toBeUndefined()
  })
})
