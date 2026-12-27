// Gespeicherte Custom-Fragen im Profil (`interactions.json`, agent-driven-interactions/06), wie der Speicher sie
// schreibt: für Journeys, die Entscheidungen brauchen (Job 02 Use Case 7, Job 03 Use Case 8). Der Speicher liest
// die Datei beim ersten Blick auf die Umgebung; danach die App neu starten.
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot } from './harness.mjs'
import { project } from './shared.mjs'

/** Die Datei des Interaktionsspeichers im Profil. */
const decisionsFile = join(e2eRoot, 'profile', 'interactions.json')

/** Eine gespeicherte Custom-Frage aus `session` in Nordlicht. */
export function storedQuestion(id, session, { title, purpose = 'decision', state = 'pending' }) {
  const interaction = {
    id,
    owner: { environmentId: project, principal: 'claude', sessionId: session },
    purpose,
    mode: state === 'published' ? 'informational' : 'blocking',
    level: 'custom',
    title,
    version: 1,
    revision: 1,
    state,
    content: {
      type: 'custom',
      package: 'fragen',
      question: {
        id: 'auswahl',
        options: [
          { id: 'a', label: 'Variante A' },
          { id: 'b', label: 'Variante B' }
        ]
      }
    },
    events: [],
    acknowledged: 0
  }
  return {
    revisions: [{ interaction, view: { branches: { active: {}, inactive: {} } }, savedAt: Date.now() }],
    outbox: []
  }
}

/** Schreibt die Fragen (`id` → `storedQuestion(…)`) als Speicher der Umgebung Nordlicht. */
export const writeDecisions = (records) =>
  writeFile(
    decisionsFile,
    JSON.stringify({ format: 1, environments: { [project]: { interactions: records, quarantine: [] } } })
  )

/** Nimmt die Fragen wieder weg; die laufende App vergisst sie erst mit einem Neustart. */
export const removeDecisions = () => rm(decisionsFile, { force: true })
