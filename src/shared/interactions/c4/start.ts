/**
 * Ein neues C4-Modell (agent-driven-interactions/51, „Modellstart“): eine Person, ein System, ihre Verbindung und die
 * Kontextsicht des Systems, das kleinste gültige Modell. Die Texte kommen aus dem Katalog der Oberfläche; hier stehen
 * nur die stabilen IDs.
 */
import type { C4Model } from './model'

interface C4StartWords {
  title: string
  person: string
  personTask: string
  system: string
  systemTask: string
  action: string
  protocol: string
  view: string
}

/** Der Stand eines neuen Modells, bevor es Belege gibt. */
const C4_START_REVISION = 'entwurf-1'

export function startC4Model(words: C4StartWords): C4Model {
  return {
    title: words.title,
    revision: C4_START_REVISION,
    elements: [
      { id: 'user', kind: 'person', label: words.person, description: words.personTask },
      { id: 'app', kind: 'system', label: words.system, description: words.systemTask }
    ],
    relations: [{ id: 'use', from: 'user', to: 'app', label: words.action, protocol: words.protocol }],
    views: [{ id: 'start', kind: 'context', title: words.view, scope: 'app', members: ['user', 'app'], links: ['use'] }]
  }
}
