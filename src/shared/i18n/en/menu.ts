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
    fileSearch: 'Find File …',
    openFolder: 'Open Folder …',
    startPage: 'Start Page',
    close: 'Close Window',
    quit: 'Exit'
  },
  go: {
    label: 'Go',
    backToGrid: 'Back to Grid',
    switchSession: 'Switch Session …',
    nextNeedsYou: 'Next Session That Needs You',
    openBeside: 'Open Beside …'
  },
  edit: {
    label: 'Edit',
    undo: 'Undo',
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste',
    selectAll: 'Select All'
  },
  view: {
    label: 'View',
    reload: 'Reload',
    forceReload: 'Force Reload',
    devTools: 'Developer Tools',
    resetZoom: 'Actual Size',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    fullScreen: 'Full Screen'
  },
  diagnostics: {
    label: 'Diagnostics',
    start: 'Start Performance Recording',
    stop: 'Save Recording',
    openFolder: 'Open Diagnostics Folder'
  },
  window: {
    label: 'Window',
    minimize: 'Minimize',
    zoom: 'Zoom',
    front: 'Bring All to Front'
  }
}
