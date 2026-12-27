import type { EnvironmentFileMessages } from '../de/environment-file'

/** Section “Folder” of the settings: the environment's `ENVIRONMENT.md` (ADR 0038). */
export const environmentFile: EnvironmentFileMessages = {
  states: { missing: 'missing', valid: 'valid', partial: 'partly invalid', invalid: 'invalid' },
  problems: {
    'no-head': 'no frontmatter',
    unreadable: 'frontmatter unreadable',
    version: 'other version',
    outside: 'link outside',
    'too-large': 'frontmatter too large'
  },
  fields: { name: 'Name', docs: 'Documents', backlog: 'Backlog', whiteboards: 'Whiteboards', setup: 'Setup' },
  docs: {
    product: 'Product',
    glossary: 'Glossary',
    decisions: 'Decisions',
    design: 'Design',
    architecture: 'Architecture'
  },
  invalidField: 'invalid',
  create: 'Create …',
  save: 'Save …',
  discard: 'Discard',
  open: 'Open',
  diff: {
    createTitle: 'Create “ENVIRONMENT.md”?',
    saveTitle: 'Change “ENVIRONMENT.md”?',
    create: 'Create',
    save: 'Save'
  },
  reasons: {
    'folder-not-open': 'No folder open',
    changed: 'The file has changed.',
    exists: 'The file already exists.',
    'invalid-head': 'Frontmatter unreadable, nothing written.',
    'invalid-fields': 'A field is invalid.',
    refused: 'The file lies outside the folder.',
    failed: 'Not saved.'
  }
}
