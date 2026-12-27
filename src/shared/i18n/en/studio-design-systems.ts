import type { DesignSystemsMessages } from '../de/studio-design-systems'
import { designSystemApply } from './studio-design-system-apply'

export const designSystems: DesignSystemsMessages = {
  heading: 'Design systems',
  add: 'Add design system …',
  toggle: 'Expand or collapse design systems',
  menuLabel: (name) => `Actions for ${name}`,
  isDefault: 'Default',
  linkedCount: (n) => (n === 1 ? '1 prototype' : `${n} prototypes`),
  outdatedCount: (n) => `${n} changed`,
  invalid: 'Tokens invalid',
  calm: { 'missing-design': 'DESIGN.md missing', 'newer-version': 'Newer version' },
  /** design-systems/08 (D23, D32): Der Token-Block eines Prototyps wartet auf eine freie Session. */
  tokensWaiting: 'Tokens waiting',
  inWorktree: 'Changed in worktree',
  unset: 'Not set up',
  setUp: 'Set up …',
  setUpLabel: (path) => `Set up ${path}`,
  showAll: (n) => `Show all (${n})`,
  showLess: 'Show fewer',
  failed: 'Design system',
  apply: designSystemApply,
  create: {
    describe: 'From description …',
    derive: 'Derive from project …',
    import: 'Import DESIGN.md …',
    duplicate: 'Duplicate …'
  },
  menu: {
    open: 'Open',
    makeDefault: 'Default for new prototypes',
    duplicate: 'Duplicate …',
    remove: 'Delete …',
    defaultLocked: 'Make another design system the default first'
  },
  bar: {
    openFile: 'Open DESIGN.md',
    pending: (n) => `${n} not applied`
  },
  column: {
    tabs: 'Column',
    prototypes: (n) => `Prototypes (${n})`,
    noneLinked: 'No linked prototypes'
  },
  linkedState: {
    changed: 'Design system changed',
    'tokens-waiting': 'Tokens waiting',
    current: 'Current'
  },
  start: {
    describeSubtitle: 'Design system from description',
    deriveSubtitle: 'Design system from project',
    describeName: 'New design system',
    deriveName: 'Project style',
    description: 'Description',
    request: 'Start request',
    requestEdited: 'edited',
    prompt: (name, path, extra) =>
      `Create the design system “${name}”: ${path}/DESIGN.md in DESIGN.md format (tokens in the frontmatter: name, colors, typography, spacing, rounded, components; guidance as prose). Write ${path}/preview.html: colours, type scale, spacing and every component in components with its states, using only --ds-* variables. ${extra}`,
    deriveExtra: 'Derive everything from the project’s styles and components and name the sources in the guidance.',
    describeExtra: 'Base it on the description below.',
    specimenPrompt: (name, design, preview) =>
      `Build the specimen page of the design system “${name}”: ${preview} from ${design}. It shows colours, type scale, spacing and every component in components with its states, using only --ds-* variables.`,
    designFirstPrompt: (name, design, preview) =>
      `For the design system “${name}”, first write ${design} in DESIGN.md format (tokens in the frontmatter: name, colors, typography, spacing, rounded, components; guidance as prose). Then build the specimen page ${preview}: colours, type scale, spacing and every component in components with its states, using only --ds-* variables.`
  },
  importDialog: { title: 'Import DESIGN.md', file: 'File', other: 'Other file …', submit: 'Import' },
  duplicateDialog: { title: 'Duplicate design system', submit: 'Duplicate', copy: (name) => `${name} (copy)` },
  setupDialog: {
    title: 'Set up DESIGN.md',
    link: 'Link in place',
    import: 'Import as copy',
    submit: 'Set up'
  },
  deleteDialog: {
    title: 'Delete design system',
    folder: 'Folder',
    session: 'Session',
    move: (n) => (n === 1 ? 'Move 1 prototype to' : `Move ${n} prototypes to`),
    affected: 'Affected prototypes',
    none: 'None',
    submit: 'Delete',
    reasons: {
      'is-default': 'Make another design system the default first',
      changed: 'Changed in the meantime; prototypes already moved stay moved',
      locked: 'A file is locked right now; prototypes already moved stay moved',
      gone: 'No longer there',
      other: 'Not deleted; prototypes already moved stay moved'
    }
  },
  dialogName: 'Name',
  cancel: 'Cancel',
  createReasons: {
    exists: 'Already exists',
    missing: 'File not found',
    outside: 'File not allowed',
    'too-large': 'File too large',
    'not-text': 'Not a text file',
    'not-a-file': 'Not a file',
    unreadable: 'File cannot be read',
    'invalid-format': 'DESIGN.md has no readable frontmatter',
    conflicted: 'DESIGN.md contains conflict markers',
    'newer-version': 'Saved by a newer version',
    other: 'Not created'
  },
  specimen: { missing: 'Specimen page missing', start: 'Start session …' },
  idea: {
    designSystem: 'Design system',
    none: 'None',
    defaultSuffix: ' (default)',
    invalidSuffix: ' · Tokens invalid',
    tooLarge: (size, limit) => `Design system too large (${size} / ${limit} KB)`
  },
  reasons: {
    conflicted: 'DESIGN.md contains conflict markers',
    'invalid-format': 'DESIGN.md has no readable front matter',
    'missing-name': 'DESIGN.md has no name',
    'missing-colors': 'DESIGN.md has no colors',
    'invalid-tokens': 'DESIGN.md contains invalid tokens',
    'missing-design': 'No DESIGN.md in the folder',
    unreadable: 'DESIGN.md cannot be read',
    'invalid-link': 'Link invalid',
    'link-missing': 'Linked DESIGN.md is missing',
    'newer-version': 'Saved with a newer version'
  }
}
