import { describe, expect, it } from 'vitest'
import { newSessionArguments } from './new-session'

describe('Argumente für eine neue Claude-Session', () => {
  it('übergibt Beschriftung und mehrzeilige Nachricht als einzelne Argumente', () => {
    expect(
      newSessionArguments({
        folder: '',
        model: 'sonnet',
        name: ' -Entwurf "A" ',
        prompt: 'Erste Zeile\nZweite Zeile & %PATH%\0'
      })
    ).toEqual(['--bg', '--model=sonnet', '--name=-Entwurf "A"', '--', 'Erste Zeile\nZweite Zeile & %PATH%'])
  })

  it('grenzt einen Einwort-Prompt von einem Unterbefehl ab', () => {
    expect(newSessionArguments({ folder: '', prompt: 'update' })).toEqual(['--bg', '--', 'update '])
    expect(newSessionArguments({ folder: '' })).toEqual(['--bg'])
  })
})
