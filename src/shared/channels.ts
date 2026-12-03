/** Namen der IPC-Kanäle zwischen Hauptprozess und Preload-Skript. */
export const channels = {
  checkClaude: 'claude:check',
  windowEnvironment: 'window:environment',
  showStartPage: 'window:show-start-page',
  showPreview: 'preview:show',
  previewUpdate: 'preview:update',
  openFile: 'preview:open-file',
  fileSearchRequested: 'search:requested',
  startFileSearch: 'search:start',
  stopFileSearch: 'search:stop',
  fileList: 'search:files'
} as const
