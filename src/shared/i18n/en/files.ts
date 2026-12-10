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
    /** After the name of a file that already stands in a pane (app-rahmen/39). */
    inField: 'in a pane',
    deleting: 'deleting …',
    inFieldHint: 'Already in a pane. A click activates that pane.',
    noMention: 'This name cannot be passed to the terminal.',
    hidden: 'Hidden: the name or a folder above it starts with a dot.'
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
    open: 'open',
    dismiss: 'close'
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
    backTitle: 'Back to sessions',
    back: '◀ Sessions',
    view: 'View',
    rendered: 'Rendered',
    source: 'Source',
    closePane: 'Close pane',
    more: 'More actions for the file',
    truncated: (size) => `The file is large. Only the beginning is shown (${size}), and it cannot be edited.`,
    openExternally: 'Open in default app',
    opening: 'Opening …',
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
    imageBroken: 'The image could not be displayed.',
    edit: {
      toolbar: 'Edit canvas',
      addText: 'Text',
      addTextTitle: 'Add a text node (also by double-clicking the canvas)',
      addFile: 'File',
      addFileTitle: 'Add a file as a node',
      addLink: 'Link',
      addLinkTitle: 'Add a link as a node',
      addGroup: 'Group',
      addGroupTitle: 'Add a group',
      linkField: 'Link address',
      linkPlaceholder: 'https://…',
      linkConfirm: 'Add',
      linkCancel: 'Cancel',
      linkInvalid: 'Only addresses starting with http:// or https:// are possible.',
      textField: 'Text of the node',
      styleBar: 'Style of the selection',
      color: 'Color',
      noColor: 'No color',
      colors: ['Red', 'Orange', 'Yellow', 'Green', 'Cyan', 'Purple'],
      shape: 'Shape',
      border: 'Border',
      align: 'Alignment',
      path: 'Line',
      arrow: 'Arrowhead',
      fromEnd: 'Start',
      toEnd: 'End',
      pathfinding: 'Routing',
      groupLabel: 'Name of the group',
      edgeLabel: 'Label of the edge',
      flip: 'Reverse direction',
      remove: 'Delete',
      ends: { none: 'None', arrow: 'Arrow' },
      shapes: {
        rectangle: 'Rectangle',
        pill: 'Pill',
        diamond: 'Diamond',
        parallelogram: 'Parallelogram',
        circle: 'Circle',
        'predefined-process': 'Predefined process',
        document: 'Document',
        database: 'Database'
      },
      borders: { solid: 'Solid', dashed: 'Dashed', dotted: 'Dotted', invisible: 'Invisible' },
      aligns: { left: 'Left', center: 'Center', right: 'Right' },
      paths: { solid: 'Solid', 'long-dashed': 'Long dashed', 'short-dashed': 'Short dashed', dotted: 'Dotted' },
      arrows: {
        triangle: 'Triangle',
        'triangle-outline': 'Triangle, outline',
        'thin-triangle': 'Triangle, thin',
        'halved-triangle': 'Half triangle',
        diamond: 'Diamond',
        'diamond-outline': 'Diamond, outline',
        circle: 'Circle',
        'circle-outline': 'Circle, outline',
        blunt: 'Blunt'
      },
      pathfindings: { bezier: 'Curve', direct: 'Straight', square: 'Right-angled', 'a-star': 'Right-angled, avoiding' },
      overwritten: (what, more) =>
        `A change to "${what}"${more > 0 ? ` and ${more} more` : ''} was overwritten from outside.`,
      undoOverwritten: 'Undo',
      dismiss: 'Dismiss',
      invalid:
        'The file became invalid from outside. The view stays as it is; nothing is saved until it is valid again.',
      deleted: 'The file was deleted or renamed. Your changes stay here.',
      restore: 'Restore',
      close: 'Close',
      saveFailed: (reason) => `Saving failed: ${reason}`,
      retry: 'Try again',
      discard: 'The changes to the canvas could not be saved. Discard the changes?'
    }
  },
  deleting: {
    question: (name) => `Move “${name}” to the Trash?`,
    questionMany: (count) => `Move ${count} items to the Trash?`,
    more: (count) => `… and ${count} more`,
    toTrash: 'You can restore everything from the Trash.',
    open: (names) => `Open in Minimap, its view closes: ${names}`,
    unsaved: (names) => `Unsaved changes will be lost: ${names}`,
    warning: {
      git: '“.git” holds the folder’s whole version history: commits, branches and everything not yet pushed. Without it the folder is no longer a Git repository.',
      minimap: '“.minimap” holds what Minimap saved for this folder. It will be lost.'
    },
    delete: 'Delete',
    deleteAnyway: 'Delete Anyway',
    cancel: 'Cancel',
    permanentQuestion: (count) =>
      count === 1
        ? 'No Trash available. Delete permanently?'
        : `No Trash available for ${count} items. Delete permanently?`,
    permanentDetail: 'Permanently deleted items cannot be restored.',
    deletePermanently: 'Delete Permanently',
    failed: (count) => (count === 1 ? 'An item could not be deleted.' : `${count} items could not be deleted.`),
    failedEntry: (path, reason) => `${path}: ${reason}`,
    refused: 'is outside the folder'
  },
  editing: {
    textArea: 'Text of the file',
    unsavedMark: 'Unsaved changes',
    unsavedWord: 'unsaved',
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
    place: {
      terminal: 'In a terminal',
      desktop: 'In the Claude desktop app',
      vscode: 'In VS Code'
    },
    readOnly: 'You are reading along; you can only write there.',
    howTakeOver: 'How to take over?',
    whyNoTakeOver: 'Why no take over?',
    takeOverBefore: 'Type',
    takeOverAfter:
      'in the terminal, or press ← there with an empty prompt. The session then appears here on its own, as the same session.',
    hostAppOnly: 'Taking over only works from a terminal. You can resume it here once it has ended.',
    copy: 'copy',
    copied: 'Copied. Paste it in the terminal.',
    answerThere: 'Answer where it is running.',
    toEnd: 'To the end',
    tools: (count) => (count === 1 ? '1 tool' : `${count} tools`),
    toolsSubagents: (count) => (count === 1 ? 'including 1 subagent' : `including ${count} subagents`),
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
