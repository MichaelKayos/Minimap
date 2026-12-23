/**
 * Ein ausführbares Beispiel je Darstellungsstufe (agent-driven-interactions/14, Q61, Q70): die Argumente für
 * create_interaction, die Folgeaufrufe und die Antwort, die der Agent danach liest. Die Tests schicken genau
 * diese Aufrufe durch den echten MCP-Prozess; ein Beispiel, das der Server ablehnt, ist ein Fehler der Doku.
 *
 * Inhalt und Beschriftungen sind englisch wie die Werkzeugbeschreibungen: Sie richten sich an den Agenten.
 */
import type { Level } from '../purposes'

/** Ein Werkzeugaufruf, wie ihn der Agent kopieren kann. */
export interface DocCall {
  name: 'create_interaction' | 'wait_for_response' | 'get_response' | 'get_state'
  arguments: Record<string, unknown>
}

/** Das Beispiel eines Kurztyps (46): Inhalt für create_interaction und, wenn der Typ eine hat, die Antwort. */
export interface QuickExample {
  content: { readonly type: string } & Readonly<Record<string, unknown>>
  answer?: Readonly<Record<string, unknown>>
}

interface LevelExample {
  level: Level
  title: string
  /** Wann diese Stufe passt, in einem Satz. */
  when: string
  call: DocCall
  /** Danach, in dieser Reihenfolge; `<id>` und `<sequence>` stehen für die Werte aus der Antwort davor. */
  next: readonly DocCall[]
  /** Die Nutzlast des Ereignisses `answer`, wenn der Nutzer wie im Beispiel antwortet. */
  answer: Record<string, unknown>
}

/** Die Folgeaufrufe sind für jede Stufe gleich: warten mit dem Cursor, dann lückenlos quittieren. */
const follow: readonly DocCall[] = [
  { name: 'wait_for_response', arguments: { interactionId: '<id>', afterSequence: 0, waitMs: 15_000 } },
  { name: 'get_response', arguments: { interactionId: '<id>', afterSequence: 0, ackThrough: '<sequence>' } }
]

/** Die Seite der Custom-Stufe: Inline-HTML, das die Auswahl über das SDK `minimap` meldet, ohne fremde Ressource. */
const CUSTOM_PAGE = [
  '<!doctype html><meta name="viewport" content="width=device-width">',
  '<style>body{font:14px system-ui;margin:16px}button{margin:0 8px 8px 0;padding:8px 12px}</style>',
  '<button data-id="side">Sidebar</button><button data-id="top">Top bar</button>',
  "<script>for (const b of document.querySelectorAll('button')) b.onclick = () => minimap.select('layout', [b.dataset.id])</script>"
].join('')

export const LEVEL_EXAMPLES: readonly LevelExample[] = [
  {
    level: 'quick',
    title: 'One decision',
    when: 'A registered content type fits the question; send data only, Minimap draws it.',
    call: {
      name: 'create_interaction',
      arguments: {
        requestKey: 'docs-quick-1',
        content: {
          type: 'choice',
          question: 'Who should test first?',
          options: [
            { id: 'pilot', label: 'Pilot team', description: 'Feedback in two days, few users affected' },
            { id: 'all', label: 'All users', description: 'Fastest rollout, a bug reaches everyone' }
          ],
          recommendedId: 'pilot'
        },
        waitMs: 0
      }
    },
    next: follow,
    answer: { optionId: 'pilot' }
  },
  {
    level: 'compose',
    title: 'Several inputs on one page',
    when: 'No single type fits, but leaves (choice, ranking, slider, text, compare, steps) and a data node do.',
    call: {
      name: 'create_interaction',
      arguments: {
        requestKey: 'docs-compose-1',
        content: {
          type: 'compose',
          title: 'Plan the release',
          children: [
            {
              kind: 'choice',
              id: 'track',
              label: 'Channel',
              options: [
                { id: 'beta', label: 'Beta' },
                { id: 'stable', label: 'Stable' }
              ]
            },
            { kind: 'slider', id: 'share', label: 'Share of users', min: 0, max: 100, step: 10, unit: '%' }
          ]
        }
      }
    },
    next: follow,
    answer: { track: 'beta', share: 30 }
  },
  {
    level: 'custom',
    title: 'Own page',
    when: 'Only when no type or compose tree can show it; the page runs isolated and answers through minimap.select.',
    call: {
      name: 'create_interaction',
      arguments: {
        requestKey: 'docs-custom-1',
        content: {
          type: 'custom',
          html: CUSTOM_PAGE,
          question: {
            id: 'layout',
            text: 'Which navigation?',
            options: [
              { id: 'side', label: 'Sidebar' },
              { id: 'top', label: 'Top bar' }
            ]
          }
        }
      }
    },
    next: follow,
    answer: { layout: 'side' }
  }
]
