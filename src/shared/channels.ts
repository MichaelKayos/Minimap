/** Namen der IPC-Kanäle zwischen Hauptprozess und Preload-Skript. */
export const channels = {
  checkClaude: 'claude:check',
  windowEnvironment: 'window:environment',
  showStartPage: 'window:show-start-page',
  showExplorerFolders: 'explorer:show-folders',
  explorerListing: 'explorer:listing',
  showExplorerMenu: 'explorer:show-menu',
  explorerInsertChosen: 'explorer:insert-chosen',
  showPreview: 'preview:show',
  previewUpdate: 'preview:update',
  openFile: 'preview:open-file',
  fileSearchRequested: 'search:requested',
  startFileSearch: 'search:start',
  stopFileSearch: 'search:stop',
  fileList: 'search:files'
} as const
