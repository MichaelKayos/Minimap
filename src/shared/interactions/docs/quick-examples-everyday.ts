/**
 * Beispiele je Kurztyp für get_docs `quick/<typ>` (agent-driven-interactions/46): die Alltagstypen und die
 * informierenden Typen. Jedes Beispiel übersetzt das Beispiel der Fixture unter
 * `fixtures/agent-driven-interactions/quick/` ins Englische, mit denselben IDs, Zahlen und derselben Form; der
 * Vertragstest prüft Form, Inhalt und Antwort gegen die echte Prüfung.
 */
import type { QuickExample } from './examples'

export const EVERYDAY_EXAMPLES = {
  choice: {
    content: {
      type: 'choice',
      question: 'Who should test first?',
      options: [
        { id: 'pilot', label: 'Pilot team' },
        { id: 'all', label: 'All users' }
      ]
    },
    answer: { optionId: 'pilot' }
  },
  compose: {
    content: {
      type: 'compose',
      title: 'Plan the release',
      children: [
        {
          kind: 'choice',
          id: 'track',
          label: 'Which channel?',
          options: [
            { id: 'beta', label: 'Beta', description: 'Test group first' },
            { id: 'stable', label: 'Stable' }
          ],
          recommendedId: 'beta'
        },
        {
          kind: 'steps',
          id: 'plan',
          steps: [
            {
              id: 'order',
              label: 'Order',
              children: [
                {
                  kind: 'ranking',
                  id: 'platforms',
                  label: 'Platforms by priority',
                  items: [
                    { id: 'mac', label: 'macOS' },
                    { id: 'win', label: 'Windows' },
                    { id: 'linux', label: 'Linux' }
                  ]
                }
              ]
            },
            {
              id: 'rollout',
              label: 'Rollout',
              children: [
                { kind: 'slider', id: 'share', label: 'Share of users', min: 0, max: 100, step: 10, unit: '%' },
                { kind: 'slider', id: 'days', label: 'Days until full rollout', min: 1, max: 14, optional: true }
              ]
            }
          ]
        }
      ]
    },
    answer: { track: 'beta', platforms: ['win', 'mac', 'linux'], share: 30 }
  },
  budget: {
    content: {
      type: 'budget',
      minutes: 90,
      tasks: [
        { id: 'repro', label: 'Reproduce the import error', minutes: 20 },
        { id: 'fix', label: 'Fix the parser', minutes: 45 },
        { id: 'test', label: 'Add a regression test', minutes: 25 },
        { id: 'docs', label: 'Update the documentation', minutes: 15 }
      ]
    },
    answer: { minutes: 90, taskIds: ['fix', 'repro', 'test'] }
  },
  scope: {
    content: { type: 'scope', subject: 'CSV import' },
    answer: { include: 'Fix the CSV import', exclude: 'File format and export', acceptance: 'Three columns arrive' }
  },
  sources: {
    content: {
      type: 'sources',
      options: [
        { id: 'pilot', label: 'pilot.csv', detail: '18 responses · sample data' },
        { id: 'parser', label: 'parse.ts', detail: 'lines 14–19 · parser' },
        { id: 'interview', label: 'interview.txt', detail: 'excerpt from 00:42 · personal data' }
      ]
    },
    answer: { sourceIds: ['pilot', 'parser'] }
  },
  matrix: {
    content: {
      type: 'matrix',
      criteria: [
        { id: 'effort', label: 'Little effort', weight: 2 },
        { id: 'safety', label: 'Low risk', weight: 4 },
        { id: 'value', label: 'Long-term value', weight: 3 }
      ],
      variants: [
        { id: 'patch', label: 'Quick fix', scores: [5, 2, 2] },
        { id: 'pilot', label: 'Pilot with a test group', scores: [3, 5, 3] },
        { id: 'rewrite', label: 'Replace the parser', scores: [1, 3, 5] }
      ]
    },
    answer: {
      variantId: 'rewrite',
      weights: [
        { id: 'effort', weight: 2 },
        { id: 'safety', weight: 4 },
        { id: 'value', weight: 3 }
      ]
    }
  },
  batch: {
    content: {
      type: 'batch',
      items: [
        { id: 'empty', label: 'Keep empty fields' },
        { id: 'dates', label: 'Unify the date format' },
        { id: 'export', label: 'Add semicolons to the export' }
      ]
    },
    answer: {
      decisions: [
        { id: 'empty', action: 'accept' },
        { id: 'dates', action: 'defer' },
        { id: 'export', action: 'reject' }
      ]
    }
  },
  bug: {
    content: {
      type: 'bug',
      subject: 'An import error',
      platforms: [
        { id: 'windows', label: 'Windows' },
        { id: 'mac', label: 'macOS' },
        { id: 'linux', label: 'Linux' }
      ]
    },
    answer: {
      platformId: 'windows',
      steps: '1. Open the CSV\n2. Start the import',
      expected: 'All 18 rows appear',
      actual: '0 rows'
    }
  },
  handoff: {
    content: { type: 'handoff', subject: 'Hand over the current state' },
    answer: { result: 'Parser reads semicolons and commas.', open: '', next: 'Check the export', owner: 'Mira' }
  },
  grilling: {
    content: {
      type: 'grilling',
      steps: [
        {
          id: 'audience',
          question: 'Who gets the first version?',
          options: [
            { id: 'pilot', label: 'Pilot team' },
            { id: 'all', label: 'All users' }
          ]
        },
        {
          id: 'duration',
          question: 'How long should the pilot run?',
          when: { step: 'audience', equals: 'pilot' },
          options: [
            { id: 'week', label: 'One week' },
            { id: 'two', label: 'Two weeks' }
          ]
        }
      ]
    },
    answer: {
      answers: [
        { stepId: 'audience', optionId: 'pilot' },
        { stepId: 'duration', optionId: 'week', comment: 'Extend if needed' }
      ]
    }
  },
  quiz: {
    content: {
      type: 'quiz',
      title: 'Agent basics',
      items: [
        {
          id: 'count',
          question: 'How many open decisions does a plain report create?',
          options: [
            { id: 'none', label: 'None' },
            { id: 'one', label: 'One' }
          ],
          correct: ['none'],
          explanation: 'A report without a decision is not counted.'
        }
      ]
    }
  },
  report: {
    content: {
      type: 'report',
      title: 'Check MCP in the code',
      revision: '97a83bd4b',
      findings: [
        { id: 'server', text: 'The server list is empty.', source: 'src/main/adapters/claude-native/request.ts:54' },
        { id: 'live', text: 'No live test', unverified: true }
      ]
    }
  }
} as const satisfies Readonly<Record<string, QuickExample>>
