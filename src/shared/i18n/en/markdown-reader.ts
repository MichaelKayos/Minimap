import type { readerMessages as de } from '../de/markdown-reader'

export const readerMessages: typeof de = {
  anchors: {
    title: 'Match quotes',
    count: (n) => `Check ${n} quotes`,
    removed: 'Quote no longer in the document',
    ambiguous: 'Multiple possible matches',
    similar: 'Similar text found',
    prompt: 'Select the correct passage to update the link. Suggestions are never applied automatically.',
    choose: (start, end) => (start === end ? `Use line ${start}` : `Use lines ${start}–${end}`),
    conflict: 'Could not update the feedback. Check the latest version.'
  },
  merge: {
    compare: 'Merge versions',
    mine: 'Local draft',
    base: 'Common base',
    theirs: 'File on disk',
    result: 'Edit result',
    save: 'Save result',
    unknown: 'No common base is available for this older backup.',
    combined: 'The proposal combines independent changes. Review the result before saving.',
    overlap: (n) =>
      `Review ${n} overlapping edits. The result starts with the local text in those places. Include any missing external changes before saving.`,
    failed: 'Could not save the result. Your draft is intact. Check the file again.',
    stale: 'A version changed again. Copy your proposal if needed and reopen the comparison.',
    renamed: (path) => `Open “${path}” beside this file`
  },
  draft: {
    available: 'A local draft is available for this file.',
    restore: 'Restore draft',
    discard: 'Delete local draft',
    readOnly: 'The file cannot be edited right now. The draft stays backed up.',
    busy: 'Local backup paused. Save current changes before restoring.',
    unavailable: 'Local backup failed. You can still save the file manually.',
    changed: 'The local draft has changed. Its backup has been kept.',
    retry: 'Try again'
  },
  sections: {
    fold: (title) => `Toggle section “${title}”`,
    hidden: (count) => `${count} subsections hidden`,
    actions: (title) => `Actions for “${title}”`,
    copy: 'Copy section as Markdown',
    link: 'Copy section link',
    source: 'Go to source',
    session: 'Insert line reference into session',
    copied: 'Copied',
    failed: 'Copy failed',
    inserted: 'Inserted',
    unavailable: 'No suitable session available',
    all: 'Collapse all',
    none: 'Expand all',
    level: 'Collapse from level'
  },
  outline: {
    changed: (count) => (count === 1 ? '1 change ↓' : `${count} changes ↓`),
    nextChange: 'Next external change',
    dismiss: 'Mark changes as read',
    title: 'Outline',
    close: 'Close outline',
    path: 'Section path',
    progress: 'Reading progress',
    top: 'Back to top',
    fold: (title) => `Subsections of “${title}”`
  },
  reader: {
    button: 'Aa',
    theme: 'Reading theme',
    themes: { minimap: 'Minimap', light: 'Light', paper: 'Paper' },
    title: 'Reading preferences',
    font: 'Font',
    fonts: { sans: 'Sans · Inter', serif: 'Serif · Source Serif 4', mono: 'Mono · JetBrains Mono' },
    size: (pixels) => `Size · ${pixels} px`,
    width: 'Reading width',
    widths: { narrow: 'Narrow', normal: 'Normal', full: 'Full width' },
    leading: 'Line spacing',
    spacings: {
      workspace: 'Workspace · 1.52',
      compact: 'Compact · 1.45',
      normal: 'Normal · 1.7',
      relaxed: 'Wide · 1.9'
    },
    metadata: 'Show word count and reading time',
    reset: 'Reset',
    done: 'Done'
  },
  documentSplit: {
    sync: 'Sync scrolling',
    panes: { source: 'Source', reader: 'Preview' },
    layout: 'Adjust split',
    swap: 'Swap sides',
    stack: 'Stack',
    beside: 'Side by side',
    source: 'Maximize source',
    reader: 'Maximize preview',
    restore: 'Restore split',
    divider: 'Adjust split with arrow keys, press Enter or double-click to reset'
  }
}
