/** Namen der IPC-Kanäle zwischen Hauptprozess und Preload-Skript. */
export const channels = {
  checkClaude: 'claude:check',
  windowEnvironment: 'window:environment',
  showStartPage: 'window:show-start-page',
} as const
