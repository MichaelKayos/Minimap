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
    nextTab: 'Next, previous tab',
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
    copyOrPaste: 'Copy selection, otherwise paste'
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
    studio: 'Studio',
    inbox: 'Inbox',
    nativeSession: 'native session'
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
