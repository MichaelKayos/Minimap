import { comparison } from './markdown-comparison'
import { history } from './markdown-history'
import { readerMessages } from './markdown-reader'
import { markdown } from './markdown'

import type { FilesMessages } from '../de/files'

export const files: FilesMessages = {
  explorer: {
    title: 'Explorer',
    collapseAll: 'Collapse all',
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
    focusMode: 'Focus mode',
    readOnlyMarkdown: 'Read only · This file exceeds the 1 MiB editing limit.',
    limitedMarkdown: 'Read only · The preview shows the first 20 MiB. The editing limit is 1 MiB.',
    previousPart: 'Previous section',
    nextPart: 'Next section',
    partNumber: (page, total) => `Section ${page} of ${total}`,
    searchMarkdown: 'Search loaded text',
    nextMatch: 'Next match',
    noMatch: 'No match',
    renderPart: 'Render section',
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
    imageBroken: 'Could not display the image.',
    frameTitle: (name) => `Rendered page ${name}`,
    htmlTooLarge: (size) => `The file is larger than ${size}.`,
    linkRequest: (address) => `The page wants to open ${address}.`,
    openInBrowser: 'Open in browser',
    dismissLink: 'Dismiss'
  },
  /** The canvas view (`components/canvas`). */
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
  writing: {
    toolbar: 'Formatting toolbar',
    options: 'Writing assistance',
    done: 'Done',
    actions: {
      h1: 'H1',
      h2: 'H2',
      h3: 'H3',
      h4: 'H4',
      h5: 'H5',
      h6: 'H6',
      bold: 'Bold',
      italic: 'Italic',
      strike: 'Strikethrough',
      link: 'Link',
      image: 'Image',
      bullet: 'List',
      ordered: 'Numbered list',
      task: 'Task',
      quote: 'Quote',
      code: 'Code',
      fence: 'Code block',
      table: 'Table'
    },
    blocks: {
      heading: 'Heading',
      title: 'Title',
      text: 'Text',
      target: 'Target',
      alt: 'Image description',
      path: 'Path',
      language: 'Language',
      first: 'Column 1',
      second: 'Column 2',
      value: 'Value',
      notice: 'Note',
      rule: 'Horizontal rule'
    },
    helpers: {
      slash: 'Insert blocks with /',
      lists: 'Continue lists',
      numbers: 'Continue numbering',
      tasks: 'Continue tasks',
      quotes: 'Continue quotes',
      fences: 'Close code fences',
      indent: 'Keep indentation and adjust it with Tab',
      tables: 'Move between table cells with Tab',
      urls: 'Link selection to pasted URL',
      wrap: 'Wrap selection when typing'
    }
  },
  codeMirror: {
    search: 'Find',
    whitespace: 'Show whitespace',
    phrases: {
      Completions: 'Completions',
      'Go to line': 'Go to line',
      go: 'go',
      'replaced match on line $': 'replaced match on line $',
      'replaced $ matches': 'replaced $ matches',
      Find: 'Find',
      Replace: 'Replace',
      next: 'next',
      previous: 'previous',
      all: 'all',
      'match case': 'match case',
      regexp: 'regexp',
      'by word': 'by word',
      replace: 'replace',
      'replace all': 'replace all',
      close: 'close',
      'current match': 'current match',
      'on line': 'on line',
      'Folded lines': 'Folded lines',
      'Unfolded lines': 'Unfolded lines',
      to: 'to',
      'folded code': 'folded code',
      unfold: 'unfold',
      'Fold line': 'Fold line',
      'Unfold line': 'Unfold line'
    }
  },
  editing: {
    reviewTitle: 'Save feedback in the project?',
    reviewGit:
      'Minimap stores feedback in .minimap/reviews/notes/. Sharing these files through Git also shares comments and quoted text. The original file stays unchanged.',
    textArea: 'Text of the file',
    unsavedMark: 'Unsaved changes',
    savedWord: 'saved',
    savingWord: 'saving …',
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
  ...readerMessages,
  history,
  comparison,
  markdown,
  reading: {
    place: {
      terminal: 'In a terminal',
      desktop: 'In the Claude desktop app',
      vscode: 'In VS Code'
    },
    readOnly: 'You are reading along; you can only write there.',
    howTakeOver: 'How to take over?',
    takeOverBefore: 'Type',
    takeOverAfter:
      'in the terminal, or press ← there with an empty prompt. The session then appears here on its own, as the same session.',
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
