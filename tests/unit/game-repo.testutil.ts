/**
 * Ein Repo nach dem Muster des Spiel-Repos (workflow-board/49): viele kleine
 * Features, sieben Epics in `workflow.json` (eines ohne Feature), ein Feature
 * ohne `spec.md`, ein Epic, das nur über `epic:` bekannt ist, und lose Features.
 * Dazu, welche Features dich brauchen oder laufen, und wie viele Tickets sie haben.
 */
import type { AttentionCounts } from '../../src/shared/workflow/board'
import type { Feature, Ticket, WorkflowEpic } from '../../src/shared/workflow/model'
import { feature, ticket } from './builders'

export const gameEpics: WorkflowEpic[] = [
  { id: 'farm', title: 'Farm und Wirtschaft', description: 'Felder, Tiere und Handel.', features: [] },
  { id: 'welt', title: 'Welt', description: 'Karte, Dorf und Wege.', features: [] },
  { id: 'figuren', title: 'Figuren', description: '', features: [] },
  { id: 'steuerung', title: 'Steuerung', description: 'Gamepad, Tastatur und Zuschauer.', features: [] },
  { id: 'darstellung', title: 'Darstellung', description: 'Kamera und Licht.', features: [] },
  { id: 'werkzeuge', title: 'Werkzeuge', description: 'Editor und Debug-Ansichten.', features: [] },
  { id: 'spaeter', title: 'Später', description: 'Noch nichts zugeordnet.', features: [] }
]

const of = (epic: string, ...ids: string[]): Feature[] =>
  ids.map((id) => feature({ id, path: `.scratch/${id}`, title: id[0]!.toUpperCase() + id.slice(1), epic }))

export const gameFeatures: Feature[] = [
  ...of('farm', 'acker', 'tiere', 'handel', 'ernte'),
  ...of('welt', 'dorf', 'wege', 'karte', 'wetter', 'hoehlen'),
  ...of('figuren', 'bauern', 'haendler'),
  ...of('steuerung', 'gamepad', 'zuschauer', 'tastatur'),
  ...of('darstellung', 'kamera', 'licht'),
  ...of('werkzeuge', 'editor', 'debug'),
  // `aussenwelt` steht nicht in `workflow.json`: nur über `epic:` bekannt.
  ...of('aussenwelt', 'portale'),
  // Ohne Epic; „Notizen“ hat keine spec.md (Titel aus dem Ordner).
  feature({ id: 'ideen', path: '.scratch/ideen', title: 'Ideen' }),
  feature({ id: 'notizen', path: '.scratch/notizen', title: 'Notizen', hasSpec: false })
]

/** Wer dich braucht und wer läuft. */
export const gameAttention: Record<string, AttentionCounts> = {
  gamepad: { needsYou: 2, running: 0 },
  zuschauer: { needsYou: 1, running: 1 },
  dorf: { needsYou: 0, running: 1 },
  wege: { needsYou: 1, running: 0 },
  karte: { needsYou: 0, running: 1 },
  wetter: { needsYou: 0, running: 1 },
  kamera: { needsYou: 1, running: 0 },
  ideen: { needsYou: 1, running: 0 }
}

export const attentionOf = (id: string): AttentionCounts => gameAttention[id] ?? { needsYou: 0, running: 0 }

/** Zwei Tickets je Feature (eines offen, eines geschlossen); `notizen` hat keine. */
export const gameTickets: Ticket[] = gameFeatures
  .filter(({ id }) => id !== 'notizen')
  .flatMap(({ id }) => [
    ticket({ path: `.scratch/${id}/issues/01-a.md`, feature: id, number: '01' }),
    ticket({ path: `.scratch/${id}/issues/02-b.md`, feature: id, number: '02', status: 'resolved' })
  ])
