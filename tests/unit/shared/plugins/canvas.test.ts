import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { canvas } from '@src/shared/contract/canvas'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { corePluginsWithContract } from '@src/shared/plugins/contracts'
import { canvasPlugin } from '@src/shared/plugins/canvas'
import { coreMessages } from '@src/shared/plugins/messages'
import { contractOf, paneKindOf, settingsOf } from '@src/shared/plugins/registry'

describe('Canvas als Kern-Erweiterung (erweiterungen/08)', () => {
  it('steht in der Liste der Kern-Erweiterungen, mit Namen für die Liste der Einstellungen', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('canvas')
    expect(canvasPlugin.title?.(coreMessages.canvas.de)).toBe('Canvas')
  })

  it('Bereich und Texte kommen aus ihrem Eintrag, unter den alten Kanälen; keine Einstellungen', () => {
    expect(contractOf(corePluginsWithContract)).toHaveProperty('canvas', canvas)
    expect(contract.canvas).toBe(canvas)
    expect(canvas.show.channel).toBe('canvas.show')
    expect(settingsOf([canvasPlugin])).toEqual({})
    expect(messagesFor('de').canvas.loading).toBe('Canvas wird gelesen …')
    expect(messagesFor('en').canvas.label).toBe('Canvas')
    expect(messagesFor('de').files).not.toHaveProperty('canvas')
  })

  it('erklärt ihre Inhaltsart der Felder: Dateien auf `.canvas` (contributes.paneKinds)', () => {
    expect(paneKindOf(corePlugins, 'board.canvas')).toEqual({ plugin: 'canvas', kind: 'canvas' })
    expect(paneKindOf(corePlugins, 'BOARD.CANVAS')).toEqual({ plugin: 'canvas', kind: 'canvas' })
    expect(paneKindOf(corePlugins, 'notes.md')).toBeUndefined()
    expect(paneKindOf([], 'board.canvas')).toBeUndefined()
  })
})
