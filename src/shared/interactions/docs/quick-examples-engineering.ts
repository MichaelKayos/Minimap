/**
 * Beispiele je Kurztyp für get_docs `quick/<typ>` (agent-driven-interactions/46): Gestaltung, Architektur und
 * Entwicklung. Übersetzt aus den Fixtures unter `fixtures/agent-driven-interactions/quick/` mit denselben IDs und
 * Zahlen; `architecture` ist ein Ausschnitt (Kontextsicht) des Modells aus `fixtures/.../c4/architecture.json`.
 */
import type { QuickExample } from './examples'

const grant = (roleId: string, resourceId: string, access: string) => ({ roleId, resourceId, access })

export const ENGINEERING_EXAMPLES = {
  style: {
    content: {
      type: 'style',
      subject: 'Weekly report of the pilot team',
      directions: [
        { id: 'studio', label: 'Studio', layout: 'dashboard', palette: 'ink', typeface: 'sans', density: 'normal' },
        { id: 'journal', label: 'Journal', layout: 'editorial', palette: 'paper', typeface: 'serif', density: 'airy' },
        { id: 'grid', label: 'Grid', layout: 'ledger', palette: 'mint', typeface: 'mono', density: 'compact' }
      ]
    },
    answer: {
      directionId: 'journal',
      layout: 'editorial',
      palette: 'ink',
      typeface: 'serif',
      density: 'airy',
      locked: ['palette'],
      target: 'heading',
      comment: 'Calmer heading'
    }
  },
  architecture: {
    content: {
      type: 'architecture',
      title: 'Native answers in Minimap',
      revision: '97a83bd4b',
      elements: [
        { id: 'user', kind: 'person', label: 'Developer', description: 'Answers a question about her session.' },
        { id: 'mini', kind: 'system', label: 'Minimap', description: 'Matches the answer to the open question.' },
        { id: 'cli', kind: 'system', label: 'Claude Code', description: 'Asks and processes the answer.' }
      ],
      relations: [
        { id: 'asks', from: 'user', to: 'mini', label: 'answers the question', protocol: 'UI' },
        { id: 'hands', from: 'mini', to: 'cli', label: 'hands over the answer', protocol: 'stdio' }
      ],
      views: [
        {
          id: 'context',
          kind: 'context',
          title: 'Minimap in context',
          scope: 'mini',
          members: ['user', 'mini', 'cli'],
          links: ['asks', 'hands']
        }
      ]
    }
  },
  api: {
    content: {
      type: 'api',
      endpoint: 'GET /imports/{id}',
      changes: [
        { id: 'count', before: 'count · number', after: 'rowCount · number', clients: ['Dashboard', 'CLI'] },
        { id: 'warnings', before: '–', after: 'warnings? · string[]', clients: [] },
        { id: 'status', before: 'status · string', after: 'status · number', clients: ['CLI'] }
      ]
    },
    answer: { policy: 'version', changeIds: ['count', 'warnings', 'status'], note: 'Migrate the CLI first.' }
  },
  database: {
    content: {
      type: 'database',
      tables: [
        { id: 'imports', label: 'imports' },
        { id: 'rows', label: 'import_rows' }
      ],
      rows: 1240
    },
    answer: { tableId: 'imports', column: 'source_name', type: 'TEXT', required: true, fill: '' }
  },
  failure: {
    content: { type: 'failure', service: 'Import service', attemptMs: 800, recoveryMs: 2100 },
    answer: { strategy: 'retry', retries: 2, pauseMs: 250 }
  },
  impact: {
    content: {
      type: 'impact',
      nodes: [
        { id: 'parser', label: 'CSV parser', uses: [] },
        { id: 'preview', label: 'Import preview', uses: ['parser'] },
        { id: 'worker', label: 'Background import', uses: ['parser'] },
        { id: 'report', label: 'Weekly report', uses: ['worker'] },
        { id: 'dashboard', label: 'Dashboard', uses: ['report', 'preview'] }
      ]
    },
    answer: { rootId: 'parser', testIds: ['preview', 'report', 'dashboard'] }
  },
  access: {
    content: {
      type: 'access',
      roles: [
        { id: 'team', label: 'Team' },
        { id: 'guest', label: 'Guest' }
      ],
      resources: [
        { id: 'summary', label: 'Statistics' },
        { id: 'raw', label: 'Raw data' },
        { id: 'log', label: 'Log' }
      ]
    },
    answer: {
      grants: [
        grant('team', 'summary', 'read'),
        grant('team', 'raw', 'write'),
        grant('team', 'log', 'read'),
        grant('guest', 'summary', 'read'),
        grant('guest', 'raw', 'read'),
        grant('guest', 'log', 'none')
      ],
      reason: 'Guests check the raw data sample.'
    }
  },
  adr: {
    content: {
      type: 'adr',
      subject: 'CSV import',
      options: [
        { id: 'parser', label: 'Extend the existing parser', cost: 'Ships fast. Edge cases stay with us.' },
        { id: 'lib', label: 'Use a library', cost: 'More formats. Extra dependency and licence review.' }
      ]
    },
    answer: {
      optionId: 'lib',
      reason: 'More formats outweigh the extra dependency.\nThe licence is MIT.',
      revisit: 'After the first customer import'
    }
  },
  // Ticket 60: Die Definition aus `definitions` (release.check, Fassung 1), verwendet mit einem neuen Gegenstand.
  component: {
    content: { type: 'component', componentId: 'release.check', version: 1, inputs: { subject: 'Pilot on Monday' } },
    answer: {
      componentId: 'release.check',
      version: 1,
      values: { decision: 'hold', reason: 'The migration test is missing.' }
    }
  }
} as const satisfies Readonly<Record<string, QuickExample>>
