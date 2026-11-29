/** Namen der IPC-Kanäle zwischen Hauptprozess und Preload-Skript. */
export const channels = {
  checkClaude: 'claude:check',
  windowEnvironment: 'window:environment',
  recentEnvironments: 'environments:recent',
  recentEnvironmentsChanged: 'environments:recent-changed',
  chooseEnvironment: 'environments:choose',
  openEnvironment: 'environments:open',
  sessions: 'sessions:list',
  sessionsChanged: 'sessions:changed',
  sessionOverviews: 'sessions:overviews',
  sessionOverviewsChanged: 'sessions:overviews-changed',
  showTerminalElsewhere: 'terminal:show-elsewhere',
  showTerminal: 'terminal:show',
  attachTerminal: 'terminal:attach',
  writeTerminal: 'terminal:write',
  resizeTerminal: 'terminal:resize',
  terminalData: 'terminal:data',
  terminalExit: 'terminal:exit',
  startSession: 'sessions:start',
  newSessionRequested: 'sessions:new-requested'
} as const
