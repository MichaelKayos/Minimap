import type { KeyOverviewMessages } from '../de/key-overview'

export const keyOverview: KeyOverviewMessages = {
  title: 'Keyboard shortcuts',
  dialog: {
    filter: 'Search shortcuts',
    none: (query: string) => `No shortcuts for “${query}”`,
    or: 'or',
    close: 'Close',
    scroll: 'scroll',
    dismiss: 'close'
  },
  areas: {
    general: 'General',
    search: 'Search',
    go: 'Go',
    panes: 'Panes',
    grid: 'Grid',
    tree: 'Explorer and session tree',
    board: 'Board',
    view: 'View',
    terminal: 'Terminal'
  },
  actions: {
    chooseHit: 'Choose result',
    openHit: 'Open result',
    openHitBeside: 'Open result beside',
    nextSearchFilter: 'Next, previous search filter',
    showTab: 'Show tab 1 to 8',
    closeOverlay: 'Close search, dialog or popup',
    backToGrid: 'Back to grid',
    moveBetweenTiles: 'Move between tiles',
    firstLastTile: 'First, last tile',
    openTile: 'Open tile',
    openItem: 'Open, expand, collapse',
    itemMenu: 'Item menu',
    paste: 'Paste',
    copy: 'Copy, otherwise to claude',
    copyOnly: 'Copy only',
    newLine: 'New line',
    selectText: 'Select text',
    copyOrPaste: 'Copy selection, otherwise paste',
    newNote: 'New note',
    moveNote: 'Move note',
    zoomSurface: 'Zoom in, zoom out',
    fitSurface: 'Fit everything',
    moveSurface: 'Move the view or the selection',
    chooseItem: 'Select a card or stroke'
  },
  where: {
    readingView: 'reading view, preview',
    newSessionButton: 'on “New Session”',
    sessionTree: 'session tree',
    commitMessage: 'commit message',
    recentFolders: 'home, recently opened',
    featureBacklog: 'Feature Backlog',
    focusedTicket: 'focused ticket',
    markdown: 'Markdown preview',
    selection: 'selection in a document',
    nativeSession: 'native session',
    whiteboard: 'whiteboard',
    whiteboardNote: 'whiteboard, focused note',
    whiteboardEditor: 'whiteboard editor, focused drawing area'
  },
  keys: {
    Home: 'Home',
    End: 'End',
    Space: 'Space',
    Click: 'Click',
    Drag: 'Drag',
    RightClick: 'Right-click',
    Escape: 'Esc',
    Delete: 'Delete',
    Backspace: '⌫',
    ContextMenu: 'Menu key'
  },
  keyNames: { Left: 'Left arrow', Right: 'Right arrow', Up: 'Up arrow', Down: 'Down arrow', Home: 'Home', End: 'End' }
}
