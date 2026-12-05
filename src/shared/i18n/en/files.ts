import type { FilesMessages } from '../de/files'

export const files: FilesMessages = {
  explorer: {
    title: 'Explorer',
    collapseAll: 'Collapse all',
    searchFile: 'Find file',
    searchFileShortcut: (shortcut) => `Find file (${shortcut})`,
    readingFolders: 'Reading folders …',
    note: { unreadable: 'Folder not readable', empty: 'Folder is empty' },
    link: 'Link',
    linkOutside: 'Link to a target outside the folder',
    linkBroken: 'Link without a target',
    noMention: 'This name cannot be passed to the terminal.'
  },
  fileSearch: {
    label: 'Find file',
    field: 'File name or path',
    placeholder: 'File name or path …',
    close: 'Close file search',
    hits: 'Results',
    failed: 'The search stopped working.',
    updating: 'Updating results …',
    reading: 'Reading files …',
    noMatch: 'No file matches.',
    unreadable: (count) =>
      count === 1
        ? 'One folder is not readable. Its files are missing from the search.'
        : `Folders not readable: ${count}. Their files are missing from the search.`,
    tooManyFiles: (count, shown = String(count)) =>
      `The folder has more than ${shown} ${count === 1 ? 'file' : 'files'}. The deepest are missing from the search.`,
    firstHits: (count) => (count === 1 ? 'First result' : `First ${count} results`),
    fileCount: (count) => (count === 1 ? '1 file' : `${count} files`),
    choose: 'select',
    open: 'open'
  },
  folderSearch: {
    field: 'Start folder',
    placeholder: 'Search folders …',
    reading: 'Reading folders …',
    hits: 'Matching start folders',
    noMatch: 'No folder matches.',
    firstHits: (count) => (count === 1 ? 'Only the first result.' : `Only the first ${count} results.`),
    tooManyFolders: 'The folder has too many subfolders. The deepest are missing from the search.',
    wholeEnvironment: (name) => `${name} (whole folder)`
  },
  preview: {
    backTitle: 'Back to the grid',
    back: '◀ Grid',
    view: 'View',
    rendered: 'Rendered',
    source: 'Source',
    closeHalf: 'Close this half',
    more: 'More actions for the file',
    truncated: (size) => `The file is large. Only the beginning is shown (${size}), and it cannot be edited.`,
    openExternally: 'Open in default app',
    openFailed: (error) => `Could not open: ${error}`,
    content: 'File content',
    reading: 'Reading file …',
    rendering: 'Rendering Markdown …',
    nothing: 'No preview',
    imageTooLarge: (size) => `The image is larger than ${size}.`,
    missing: 'This file does not exist or was removed.',
    outside: 'The link points to a target outside the folder.',
    unreadable: 'Could not read the file.',
    imageBroken: 'Could not display the image.'
  },
  editing: {
    textArea: 'Text of the file',
    unsavedMark: 'Unsaved changes',
    notice: {
      changed: 'The file was changed outside the app.',
      missing: 'The file was deleted or renamed outside the app. Saving creates it again.',
      unreadable: 'The file was changed outside the app and is no longer editable text.'
    },
    reload: 'Reload',
    keepMine: 'Keep My Version',
    saveFailed: (reason) => `Saving failed: ${reason}`,
    unsaved: (name) => `“${name}” has unsaved changes.`,
    unsavedDetail: 'Save or discard them?',
    changedOutside: (name) => `“${name}” was changed outside the app.`,
    changedOutsideDetail: 'Saving overwrites the changes made outside the app.',
    save: 'Save',
    discard: 'Discard',
    overwrite: 'Overwrite',
    cancel: 'Cancel'
  },
  markdown: {
    properties: 'Properties',
    empty: 'Empty',
    image: (name) => `Image: ${name}`,
    embedded: 'embedded',
    diagramFailed: (error) => `Could not draw the diagram: ${error}`
  },
  reading: {
    hostApp: (app) =>
      `Running ${app === 'desktop' ? 'in the Claude desktop app' : 'in VS Code'}. "Take over" only works for sessions in a terminal, with`,
    hostAppAfter: '. You can read along here and resume the session once it has ended.',
    terminal: 'This session is running in a terminal. Type',
    terminalAfter: ' there to take it over.',
    resumeFailed: (error) => `Could not resume: ${error}`,
    history: 'History',
    loadFailed: (error) => `Could not load the history: ${error}`,
    loading: 'Loading history …',
    empty: 'No messages yet.',
    you: 'You',
    claude: 'Claude',
    subagent: 'Subagent',
    tool: 'Tool'
  }
}
