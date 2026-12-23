/**
 * Die Erweiterungs-Entwicklung ohne Hauptprozess (erweiterungen/32): ohne gewählten Ordner, das Fenster zeigt keinen
 * Ordner. Für `npm run dev:web`, die Werkbank und die Komponententests gleich.
 */
import { extensionDevelopment } from '../../../src/shared/contract/extension-development'
import type { FakeTransport } from '../../support/fake-transport'
import type { PluginSample } from '../plugin-samples'

function developmentDefaults(fake: Pick<FakeTransport, 'answer'>): void {
  fake.answer(extensionDevelopment.state, () => ({ here: false }))
}

export const sample: PluginSample = {
  plugin: 'extension-development',
  sample: developmentDefaults,
  defaults: developmentDefaults
}
