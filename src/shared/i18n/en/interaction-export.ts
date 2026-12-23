import type { InteractionExportMessages } from '../de/interaction-export'

export const interactionExport: InteractionExportMessages = {
  open: 'Export',
  title: 'Export',
  close: 'Close',
  loading: 'Reading …',
  versionLabel: 'Version',
  version: (version, current) => (current ? `Version ${version} · shown` : `Version ${version}`),
  formatLabel: 'Format',
  formats: { html: 'HTML', pdf: 'PDF', png: 'PNG', json: 'JSON', svg: 'SVG', model: 'Model JSON' },
  includeLabel: 'Include',
  include: { answers: 'Answers', quizKey: 'Answer key', quizAttempts: 'Quiz attempts' },
  limitsLabel: 'Without the app',
  limits: {
    static_view: 'Static view',
    no_network: 'No network calls',
    no_files: 'No project files',
    no_script: 'No scripts'
  },
  active: 'Active content',
  activeWithheld: 'Code not included',
  cancel: 'Cancel',
  start: 'Export',
  status: { written: 'Exported', cancelled: 'Cancelled' },
  failed: {
    unavailable: 'Not written',
    unsupported: 'Format unavailable',
    invalid_input: 'Version no longer available',
    unauthorized: 'Not allowed',
    denied: 'No write permission',
    too_large: 'Too large for this format'
  },
  document: {
    lang: 'en',
    content: 'Content',
    answers: 'Answers',
    quizAttempts: 'Quiz attempts',
    quizResults: 'Shared results',
    exportedAt: 'Exported',
    savedAt: 'Saved',
    earlier: 'Earlier version'
  }
}
