import type { ExtensionMessages } from '../de/extensions'

export const extensions: ExtensionMessages = {
  origins: { core: 'Built in', user: 'For all folders', folder: 'From this folder' },
  fixed: 'Always on',
  fixedParts: ['Sessions', 'Terminal', 'Files', 'Feature Backlog', 'Window', 'Setup'],
  none: 'No extensions',
  failedCount: (count: number) => `${count} failed`,
  mainState: (word: string) => `Main process ${word}`,
  rendererState: (word: string) => `Window ${word}`,
  state: {
    registered: 'registered',
    ready: 'ready',
    active: 'active',
    on: 'on',
    off: 'off',
    fixed: 'fixed',
    needs: (name: string) => `needs “${name}”`,
    failed: 'failed',
    untrusted: 'not trusted',
    safeMode: 'off',
    standingBy: 'standing by'
  },
  reasons: {
    crashed: 'crashed',
    'load-failed': 'does not load',
    'incompatible-version': 'too new for this version',
    'invalid-manifest': 'invalid manifest',
    'reserved-id': 'ID taken',
    'too-slow': 'cannot keep up',
    'name-conflict': 'name already taken'
  },
  enable: (name: string) => `Turn on ${name}`,
  settings: 'Settings',
  intercepts: 'intercepts workflows',
  settingsOf: (name: string) => `Settings of ${name}`,
  trust: 'Trust…',
  revokeTrust: 'Revoke trust',
  trustFailed: 'Could not save trust',
  revokeHint: 'Revoking reloads the window. Minimap asks first if anything is unsaved.',
  revokeUserHint: 'Revoking reloads all windows. Minimap asks first if anything is unsaved.',
  revokeFailed: 'Could not revoke trust. The extensions keep running.',
  codeStays: 'Loaded code keeps running until the window reloads.',
  reloadWindow: 'Reload window',
  safeMode: {
    quitting: 'Minimap is quitting.',
    restartBlocked: 'Minimap is quitting. Cancel quitting and try again.',
    title: 'Safe mode',
    restart: 'Restart normally',
    menu: 'Restart without extensions',
    notice: 'Started without user extensions',
    word: 'without extensions'
  },
  crashNotice: (name: string) => `“${name}” crashed and was turned off`,
  keyTaken: (keys: string) => `shortcut ${keys} taken`,
  statusWordLabel: (name: string) => `Extension ${name}`,
  panesClosed: (name: string) => `${name} is off: panes closed`,
  endingsTaken: (endings: string) => `${endings} taken`,
  developer: {
    reload: 'Reload',
    reloadOf: (name: string) => `Reload ${name}`
  },
  trustDialog: {
    title: (folder: string) => `Trust extensions from “${folder}”?`,
    userTitle: 'Trust extensions for all folders?',
    userOrigin: 'From your user data. Trust applies in every folder you open.',
    retitle: 'Trust changed extensions?',
    change: { new: 'new', changed: 'changed' },
    parts: { files: 'files only', renderer: 'Interface', main: 'Interface and Node' },
    risk: 'Extensions with Node run with your permissions.',
    reject: 'Do not start',
    accept: 'Trust and start'
  }
}
