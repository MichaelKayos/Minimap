/** Texts: see ../../index.ts. Section `workflow`: "Import requirements" in the Feature Backlog (workflow-board/59–63). */
import type { Messages } from '../../de'

const files = (count: number): string => (count === 1 ? '1 file' : `${count} files`)

export const requirementsImport: Messages['workflow']['requirementsImport'] = {
  open: 'Import requirements …',
  more: 'More actions',
  title: 'Import requirements',
  source: {
    label: 'Source',
    choose: 'Choose folder …',
    none: 'No folder chosen',
    reading: 'Reading files …',
    read: (count: number) => `${files(count)} read`,
    unreadable: (count: number) => `${files(count)} not read`,
    reasons: { 'too-large': 'too large', 'not-text': 'not text', link: 'link', failed: 'unreadable' }
  },
  fields: {
    title: 'Fields',
    type: 'Type',
    parent: 'Parent',
    status: 'Status',
    name: 'Title',
    description: 'Description',
    order: 'Order'
  },
  types: {
    title: 'Types',
    type: 'Type',
    count: 'Count',
    target: 'Becomes',
    kind: 'Kind',
    untyped: 'no type',
    none: 'No types found',
    targets: {
      epic: 'Epic',
      feature: 'Feature',
      ticket: 'Ticket',
      skip: "Don't import"
    }
  },
  statuses: {
    title: 'Status',
    value: 'Value',
    count: 'Count',
    target: 'Status in Minimap',
    empty: 'empty',
    none: 'No tickets or features'
  },
  preview: {
    title: 'Preview',
    compute: 'Preview',
    epics: (count: number) => (count === 1 ? '1 epic' : `${count} epics`),
    epicsSplit: (fresh: number, reused: number) => `${fresh} new · ${reused} reused`,
    features: (count: number) => (count === 1 ? '1 feature' : `${count} features`),
    tickets: (count: number) => (count === 1 ? '1 ticket' : `${count} tickets`),
    skipped: (count: number) => `${count} skipped`,
    alreadyImported: (count: number) => `${count} already imported`,
    parentMissing: (count: number) => `${count} parent not found`,
    duplicateNames: (count: number) => (count === 1 ? '1 duplicate name' : `${count} duplicate names`),
    withoutFeature: (count: number) => `${count} without feature`,
    invalidFrontmatter: (count: number) => `${count} with invalid frontmatter`,
    more: (count: number) => `and ${count} more`
  },
  submit: 'Import',
  reasons: {
    missing: "The folder doesn't exist.",
    'not-a-folder': 'This is not a folder.',
    'too-many': 'The folder has too many files.',
    'too-large': 'The folder is too large.',
    'no-files': 'The folder has no Markdown files.',
    overlaps: 'Source and base folder overlap.',
    'no-environment': 'No folder open.',
    failed: "The folder couldn't be read.",
    'unknown-token': 'The source is no longer chosen.',
    'invalid-mapping': "The mapping doesn't fit.",
    busy: 'The import is already running.',
    'too-many-values': 'The source has too many or too long type or status values.',
    'count-failed': "The source couldn't be evaluated.",
    'write-failed': "The import couldn't run.",
    'too-many-existing': 'The base folder holds too many features or tickets.',
    'existing-unreadable': 'The base folder could not be read completely.'
  },
  writing: (done: number, total: number) => `${done} of ${files(total)}`,
  result: {
    created: (count: number) => `${files(count)} created`,
    failed: (count: number) => `${files(count)} failed`,
    /** An epic the workflow configuration has no room for (at most 200). */
    tooManyEpics: 'no room for more epics',
    toBacklog: 'Go to Feature Backlog'
  },
  file: {
    origin: 'Origin',
    partOf: (number: string) => `Part of #${number}`
  },
  withoutFeature: 'Without feature'
}
