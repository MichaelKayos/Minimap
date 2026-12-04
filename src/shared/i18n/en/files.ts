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
    truncated: (size) => `The file is large. Only the beginning is shown (${size}).`,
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
  /** The canvas view (`components/canvas`). */
  canvas: {
    label: 'Canvas',
    loading: 'Reading canvas …',
    invalidAtStart: 'This file is not a valid canvas. The source is shown.',
    tooLarge: 'The canvas is too large to display. The beginning of the source is shown.',
    fileLoading: 'Reading …',
    noPreview: 'No preview in the canvas.',
    openFile: (name) => `Open ${name}`,
    openLink: (host) => (host ? `Open ${host} in the browser` : 'Open in the browser'),
    imageBroken: 'The image could not be displayed.'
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
