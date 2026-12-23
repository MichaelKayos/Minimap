/**
 * Die Daten der Erweiterungs-Entwicklung (erweiterungen/32, Kriterien 1, 2, 9): in der Liste, frisch aus
 * (`defaultSwitch: 'off'`), Namen bleiben (`extension-development.*`), der Befehl `new-extension` öffnet die eigene
 * Zeile in den Einstellungen; ihr Name und der Befehl stehen deutsch und englisch im eigenen Katalog.
 */
import { describe, expect, it } from 'vitest'
import { corePlugins } from '@src/shared/plugins'
import { extensionDevelopmentPlugin } from '@src/shared/plugins/extension-development'
import { extensionDevelopmentWithContract } from '@src/shared/plugins/extension-development/contract'
import { switchedOff } from '@src/shared/plugins/order'
import { stoppedCommands } from '@src/shared/plugins/registry'
import { uiCommands } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'

describe('Erweiterungs-Entwicklung als Kern-Erweiterung (erweiterungen/32)', () => {
  it('steht in der Liste und ist frisch aus; eingeschaltet läuft sie', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('extension-development')
    expect(extensionDevelopmentPlugin.defaultSwitch).toBe('off')
    expect(switchedOff(corePlugins, {})).toContain('extension-development')
    expect(switchedOff(corePlugins, { 'extension-development': 'on' })).not.toContain('extension-development')
  })

  it('Vertrag unter dem alten Namen, Ausnahme von der Vertrauensfrage als Fähigkeit', () => {
    expect(
      Object.values(extensionDevelopmentWithContract.contract.extensionDevelopment).map(({ channel }) => channel)
    ).toEqual(['extension-development.state', 'extension-development.choose-folder'])
    expect(extensionDevelopmentPlugin.capabilities).toEqual(['trust-exemption', 'session-tools'])
  })

  it('„Neue Erweiterung…“ öffnet die eigene Zeile in den Einstellungen; aus fehlt der Befehl', () => {
    expect(uiCommands['new-extension']).toMatchObject({ opens: { settings: true } })
    expect(stoppedCommands(corePlugins, switchedOff(corePlugins, {}))).toContain('new-extension')
    const on = switchedOff(corePlugins, { 'extension-development': 'on' })
    expect(stoppedCommands(corePlugins, on)).not.toContain('new-extension')
    // Die Texte des Abschnitts stehen seit erweiterungen/32 (Teil 2) im eigenen Katalog unter `section`.
    expect(messagesFor('de').extensionDevelopment).toMatchObject({
      title: 'Erweiterungs-Entwicklung',
      newExtension: 'Neue Erweiterung…',
      section: expect.objectContaining({ folder: 'Entwicklungsordner', id: 'Kennung' })
    })
    expect(messagesFor('en').extensionDevelopment).toMatchObject({
      title: 'Extension development',
      newExtension: 'New extension…'
    })
  })
})
