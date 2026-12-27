/**
 * Die Interaktionsseiten in `npm run dev:web`, in der Werkbank und in den Komponententests: keine Custom-Fragen.
 * Die Übersicht folgt ihnen (agent-driven-interactions/04); ohne Antwort würde der Store warten.
 */
import { contract } from '../../../src/shared/contract'
import type { FakeTransport } from '../../support/fake-transport'
import type { PluginSample } from '../plugin-samples'

function noInteractions({ answer }: Pick<FakeTransport, 'answer'>): void {
  answer(contract.interactions.items, () => [])
  answer(contract.interactionLinks.list, () => [])
  answer(contract.interactionPins.list, () => [])
  answer(contract.interactionLibrary.list, () => ({ templates: [], rejected: [] }))
  answer(contract.interactionLibrary.components, () => ({ components: [] }))
}

/** Die Beispieldaten der Interaktionsseiten, wenn sie in der Liste stehen (erweiterungen/05). */
export const sample: PluginSample = { plugin: 'interactions', sample: noInteractions, defaults: noInteractions }
