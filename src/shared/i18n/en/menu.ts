import type { MenuMessages } from '../de/menu'

export const menu: MenuMessages = {
  app: {
    about: 'About Minimap',
    services: 'Services',
    hide: 'Hide Minimap',
    hideOthers: 'Hide Others',
    unhide: 'Show All',
    quit: 'Quit Minimap'
  },
  file: {
    label: 'File',
    newSession: 'New Session',
    newSessionDialog: 'New Session with Options …',
    newTerminal: 'New Terminal',
    fileSearch: 'Find File …',
    setup: 'Set Up Project …',
    openFolder: 'Open Folder …',
    save: 'Save',
    autoSave: 'Auto Save',
    startPage: 'Home',
    close: 'Close Window',
    quit: 'Exit Minimap'
  },
  go: {
    label: 'Go',
    backToGrid: 'Back to Sessions',
    features: 'Feature Backlog',
    explorer: 'Explorer',
    sessions: 'Sessions',
    nextNeedsYou: 'Next Session That Needs You',
    workspace: 'Workspace',
    workflows: 'Workflows',
    workContexts: 'Work Contexts',
    worktrees: 'Worktrees',
    projectMap: 'Project map',
    settings: 'Settings',
    splitRight: 'Split Right',
    splitDown: 'Split Down',
    maximize: 'Maximize or Restore Pane',
    closePane: 'Close Pane',
    paneLeft: 'Pane to the Left',
    paneRight: 'Pane to the Right',
    paneUp: 'Pane Above',
    paneDown: 'Pane Below',
    nextTab: 'Next Tab',
    previousTab: 'Previous Tab',
    lastTab: 'Last Tab',
    newTab: 'New Workspace Tab',
    closeTab: 'Close Tab',
    moveTabLeft: 'Move Tab Left',
    moveTabRight: 'Move Tab Right'
  },
  edit: {
    label: 'Edit',
    undo: { darwin: 'Undo', win32: 'Undo', linux: 'Undo' },
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: { darwin: 'Paste', win32: 'Paste', linux: 'Paste' },
    selectAll: 'Select All'
  },
  view: {
    label: { darwin: 'View', win32: 'View', linux: 'View' },
    sidebar: 'Sidebar',
    gitBar: 'Git Bar',
    reload: 'Reload',
    forceReload: 'Force Reload',
    devTools: 'Developer Tools',
    resetZoom: 'Actual Size',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    fullScreen: 'Full Screen'
  },
  help: {
    label: 'Help',
    about: 'About Minimap',
    logFolder: 'Open Log Folder'
  },
  diagnostics: {
    label: 'Diagnostics',
    start: 'Start Performance Recording',
    stop: 'Save Recording',
    openFolder: 'Open Diagnostics Folder',
    openCrashFolder: 'Open Crash Reports Folder',
    devTools: 'Open Developer Tools'
  },
  window: {
    label: 'Window',
    minimize: 'Minimize',
    zoom: 'Zoom',
    front: 'Bring All to Front'
  },
  tray: {
    tooltip: (autopilot) => `Minimap · Autopilot ${autopilot}`,
    show: (folder) => `Show ${folder}`,
    open: 'Open Minimap',
    autopilot: (word) => `Autopilot ${word}`,
    quit: 'Quit Minimap',
    hidden: 'Minimap is still running.',
    hiddenDetail: (menuBar) =>
      menuBar
        ? 'The window is only hidden; shells and terminals keep running. Show or quit it from the icon in the menu bar.'
        : 'The window is only hidden; shells and terminals keep running. Show or quit it from the icon in the notification area.'
  }
}
