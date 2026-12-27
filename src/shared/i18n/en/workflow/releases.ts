/** Texte der Ansicht „Releases“ im Feature Backlog, nach Bedeutung geordnet; Wörter des Boards stehen dort (`board.ts`). */
import type { Messages } from '../../de'

export const releases: Messages['workflow']['releases'] = {
  common: {
    loading: 'Reading releases …',
    kind: { epic: 'Epic', feature: 'Feature', ticket: 'Ticket' },
    status: { planned: 'planned', 'in-progress': 'in progress', released: 'released', cancelled: 'cancelled' },
    withoutFeature: 'without feature',
    noScope: 'No scope',
    noDate: 'no date',
    notFound: 'not found',
    openFile: 'Open file',
    remove: (title) => `Remove ${title}`,
    discard: 'Discard',
    save: 'Save …',
    back: 'Back',
    unchanged: 'No change',
    reasons: {
      'folder-not-open': 'No folder open',
      'invalid-version': 'Version is not SemVer',
      'invalid-fields': 'Details not valid',
      'invalid-file': 'File not valid',
      released: 'Already released',
      changed: 'File changed meanwhile',
      exists: 'Version already exists',
      refused: 'Folder is outside the environment'
    }
  },
  view: {
    label: 'View',
    tabs: 'Release sections',
    features: 'Features',
    releases: 'Releases',
    listLabel: 'Releases',
    open: 'Open',
    closed: 'Closed'
  },
  fields: {
    schema_version: 'Format',
    version: 'Version',
    name: 'Name',
    planned_release_date: 'Target date',
    release_date: 'Released on',
    status: 'Status',
    scope: 'Scope',
    shipped: 'Shipped',
    criteria: 'Release criteria',
    follow_ups: 'Reports'
  },
  progress: {
    label: 'Progress',
    done: (done, total) => (total === 1 ? `${done} of 1 ticket done` : `${done} of ${total} tickets done`),
    shipped: (count) => (count === 1 ? '1 ticket shipped' : `${count} tickets shipped`),
    discarded: (count) => `${count} discarded`
  },
  problems: {
    file: {
      unreadable: 'File not readable',
      'no-frontmatter': 'No frontmatter',
      'invalid-yaml': 'Frontmatter not readable',
      'newer-schema': 'Newer format',
      'invalid-version': 'Version is not SemVer',
      'version-mismatch': 'Version differs from file name'
    },
    folder: {
      outside: 'Release folder is outside the environment',
      unreadable: 'Release folder not readable',
      truncated: 'Too many files: only 500 read'
    },
    invalidFields: (fields) => `Invalid: ${fields}`,
    entry: (field, entry) => `${field} (entry ${entry})`,
    missing: (field) => `${field} (missing)`
  },
  risks: {
    title: 'Risks',
    overdue: (days) => (days === 1 ? 'overdue by 1 day' : `overdue by ${days} days`),
    blocked: (count) => `${count} blocked`,
    shared: (count, releases) => `${count} in ${releases} releases`
  },
  criteria: {
    tab: 'Readiness',
    met: 'met',
    sum: (met, total) => `${met} of ${total} met`,
    none: 'No release criteria',
    add: 'Add criterion'
  },
  notes: {
    tab: 'Release notes',
    none: 'No release notes',
    generate: 'Create draft',
    regenerate: 'Create again …',
    added: 'New',
    fixed: 'Fixed'
  },
  followUps: {
    sum: (open, total) => `${open} of ${total} open`,
    none: 'No reports',
    assign: 'Assign report'
  },
  planning: {
    backlog: 'Backlog',
    unplannedOnly: 'not planned',
    search: 'Search backlog',
    noMatches: 'Nothing found',
    allPlanned: 'Everything planned',
    badge: (version, more) => (more ? `${version} +${more}` : version),
    planIn: (version) => `Plan in ${version}`,
    moveTo: (version) => `Move to ${version}`,
    alsoIn: (version) => `Also plan in ${version}`,
    remove: 'Remove from release',
    newTicketIn: (version) => `New ticket in ${version}`,
    unsaved: 'unsaved',
    inReleases: (count) => `in ${count} releases`,
    changes: (count) => (count === 1 ? '1 change' : `${count} changes`),
    files: (count) => (count === 1 ? '1 file' : `${count} files`)
  },
  create: {
    open: 'New release …',
    title: 'New release',
    file: 'File',
    next: 'Create release …',
    confirm: 'Create release',
    failed: 'Creating failed'
  },
  save: {
    title: 'Save changes',
    confirm: 'Save',
    failed: 'Saving failed',
    written: (files) => `Written: ${files}`
  },
  publish: {
    open: 'Release …',
    title: (version) => `Release ${version}`,
    unfinished: (count) => `${count} not done`,
    criteria: (met, total) => (total === 1 ? `${met} of 1 criterion met` : `${met} of ${total} criteria met`),
    all: 'All',
    drop: 'Leave out',
    confirm: 'Release'
  }
}
