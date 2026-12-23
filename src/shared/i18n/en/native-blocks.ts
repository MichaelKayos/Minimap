import { nativeMedia } from './native-media'

/** Content blocks in the native transcript (native-agent-sessions/46). */
export const nativeBlocks = {
  kind: {
    markdown: 'Text',
    code: 'Code',
    math: 'Formula',
    diagram: 'Diagram',
    interaction: 'Interaction',
    data: 'Data',
    media: 'Media',
    unsupported: 'Unsupported content'
  },
  status: {
    streaming: 'Arriving',
    failed: 'Failed',
    interrupted: 'Interrupted',
    incomplete: 'Incomplete'
  },
  source: 'Source',
  /** Data view (native-agent-sessions/49): table, chart, evidence and export. */
  data: {
    view: 'View',
    table: 'Table',
    chart: 'Chart',
    missing: 'No value',
    more: 'Show more rows',
    origin: 'Origin',
    noSource: 'No source given',
    source: 'Source',
    revision: 'Revision',
    evidence: 'Evidence',
    assigned: 'Source assigned',
    assignedShort: 'Assigned',
    uncheckedShort: 'Unchecked',
    unchecked: {
      'missing-source': 'Unchecked · source missing',
      'unknown-revision': 'Unchecked · revision unknown',
      'other-revision': 'Unchecked · different revision'
    },
    excerpt: (text: string) => `“${text}”`,
    reference: 'Use as reference',
    export: 'Export CSV',
    download: 'Save CSV',
    cancel: 'Cancel',
    scope: (shown: number, total: number, columns: number) => `${shown} of ${total} rows · ${columns} columns`
  },
  media: nativeMedia
}
