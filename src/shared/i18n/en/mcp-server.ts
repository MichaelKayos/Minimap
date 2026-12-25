import type { McpServerMessages } from '../de/mcp-server'

export const mcpServer: McpServerMessages = {
  states: {
    off: () => 'off',
    starting: () => 'starting',
    running: (port: number) => `running on port ${port}`,
    'port-in-use': () => 'port in use',
    'bind-failed': () => 'failed',
    stopped: () => 'stopped'
  },
  startupPortInUse: (port: number) => `MCP endpoint not started: port ${port} in use`,
  startupPortInUseDetail: 'Choose another port under Settings → MCP servers.',
  sections: {
    endpoint: 'Endpoint',
    servers: 'Servers',
    project: 'In the project',
    stdio: 'Without the running app (stdio)'
  },
  stdio: { show: 'Show', hide: 'Hide' },
  endpoint: {
    state: 'State',
    address: 'Address',
    start: 'Start',
    stop: 'Stop',
    retry: 'Try again',
    withApp: 'Start with the app',
    port: 'Port',
    portRange: 'Port between 1024 and 65535',
    token: 'Token',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Not copied',
    renew: 'Renew token …'
  },
  door: {
    label: 'Local door',
    states: { opening: 'opening', open: 'open', closed: 'closed' },
    reasons: { 'listen-failed': 'listening', 'access-list-failed': 'access list', 'file-failed': 'file' }
  },
  renew: {
    title: (connections: number) =>
      connections
        ? `Renew token and disconnect ${connections === 1 ? 'one connection' : `${connections} connections`}?`
        : 'Renew token?',
    confirm: 'Renew',
    cancel: 'Cancel',
    failed: 'Token not renewed: the file could not be written.'
  },
  project: {
    noFolder: 'No folder open',
    states: { missing: 'not set up', configured: 'set up', modified: 'modified' },
    noFile: 'File missing',
    trust: (file) =>
      ({
        '.mcp.json': undefined,
        '.codex/config.toml': 'Codex reads this file only in trusted projects.',
        '.gemini/settings.json': 'Gemini CLI reads this file only in trusted folders.'
      })[file],
    windowsPwd: 'On Windows the agent needs the variable PWD. Git Bash sets it; in PowerShell, before starting:',
    windowsPwdCommand: '$env:PWD = (Get-Location)',
    invalid: 'File invalid',
    setUp: 'Set up …',
    remove: 'Remove …',
    writeFailed: (file: string) => `“${file}” not written: the file could not be written.`
  },
  diff: {
    setUpTitle: (file: string) => `Set up entries in “${file}”?`,
    createTitle: (file: string) => `Create “${file}”?`,
    replaceTitle: 'Replace the changed entry?',
    removeTitle: (file: string) => `Remove entries from “${file}”?`,
    changed: 'The file has changed. The diff shows its new state.',
    setUp: 'Set up',
    replace: 'Replace',
    remove: 'Remove',
    cancel: 'Cancel',
    label: 'Change',
    empty: 'No change'
  },
  servers: { extensions: 'extensions', inbox: 'inbox', minimap: 'minimap', studio: 'studio' },
  server: {
    on: 'on',
    off: 'off',
    internal: 'internal only',
    unavailable: 'unavailable',
    clients: (count: number) => (count === 1 ? '1 client' : `${count} clients`),
    calls: (count: number) => (count === 1 ? '1 call' : `${count} calls`),
    details: 'Details',
    detailsOf: (name: string) => `Details of ${name}`,
    enable: (name: string) => `Turn on ${name}`,
    tools: 'Tools',
    noTools: 'No tools',
    connected: 'Connected',
    noClients: 'No clients',
    unknownClient: 'unknown client',
    since: (time: string) => `since ${time}`,
    recent: 'Recent calls',
    noCalls: 'No calls',
    disconnect: 'Disconnect',
    columns: { time: 'Time', tool: 'Tool', duration: 'Duration', result: 'Result' },
    duration: (ms: number) => `${ms} ms`,
    glanceTaken: 'Glance captured',
    results: {
      ok: 'ok',
      'folder-missing': 'no folder',
      'folder-unexpanded': 'folder variable not set',
      'folder-not-open': 'folder not open',
      'tool-failed': 'failed',
      'call-failed': 'failed',
      'no-folder': 'no folder',
      blocked: 'folder blocked',
      outside: 'outside the folder',
      exists: 'already exists',
      'no-template': 'template missing',
      missing: 'missing',
      'not-json': 'not JSON',
      'invalid-manifest': 'manifest invalid',
      'dependencies-missing': 'dependencies missing',
      'node-missing': 'node missing',
      'build-failed': 'build failed',
      'no-bundle': 'bundle missing',
      'not-granted': 'not granted',
      'not-development-folder': 'not the development folder',
      'switched-off': 'extension development off',
      'unknown-tool': 'unknown tool',
      failed: 'failed',
      invalid_input: 'invalid input',
      unsupported_version: 'version not supported',
      unauthorized: 'connection not approved',
      revoked: 'approval revoked',
      conflict: 'conflict',
      busy: 'busy',
      expired: 'expired',
      limit_reached: 'limit reached',
      uncertain: 'uncertain'
    }
  }
}
