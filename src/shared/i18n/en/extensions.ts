import type { ExtensionMessages } from '../de/extensions'

export const extensions: ExtensionMessages = {
  origins: { core: 'Built in', user: 'For all folders', folder: 'From this folder' },
  fixed: 'Always on',
  fixedParts: ['Sessions', 'Terminal', 'Files', 'Feature Backlog', 'Window', 'Setup'],
  none: 'No extensions',
  failedCount: (count: number) => `${count} failed`,
  state: {
    on: 'on',
    off: 'off',
    needs: (name: string) => `needs “${name}”`,
    failed: 'failed',
    untrusted: 'not trusted',
    safeMode: 'off'
  },
  reasons: {
    crashed: 'crashed',
    'load-failed': 'does not load',
    'incompatible-version': 'too new for this version',
    'invalid-manifest': 'invalid manifest',
    'reserved-id': 'ID taken',
    'too-slow': 'cannot keep up'
  },
  enable: (name: string) => `Turn on ${name}`,
  settings: 'Settings',
  settingsOf: (name: string) => `Settings of ${name}`,
  trust: 'Trust…',
  revokeTrust: 'Revoke trust',
  trustFailed: 'Could not save trust',
  safeMode: {
    title: 'Safe mode',
    restart: 'Restart normally',
    menu: 'Restart without extensions',
    notice: 'Started without user extensions',
    word: 'without extensions'
  },
  crashNotice: (name: string) => `“${name}” crashed and was turned off`,
  panesClosed: (name: string) => `${name} is off: panes closed`,
  developer: {
    title: 'Development',
    mode: 'Developer mode',
    folder: 'Development folder',
    choose: 'Choose…',
    reload: 'Reload',
    reloadOf: (name: string) => `Reload ${name}`,
    noFolder: 'No folder chosen',
    folderHint: 'Only the extension in this folder loads without the trust question.',
    notExtensionFolder:
      'This is not an extension folder. Choose a folder with extension.json, such as .minimap/extensions/<id>.',
    failed: 'Developer mode could not be saved',
    notHere: 'New extensions are made in the window of a folder.',
    id: 'ID',
    idHint: 'Lowercase letters, digits and hyphens, starting with a letter',
    newExtension: 'New extension…',
    sessionName: (id: string) => `Extension ${id}`,
    prompt: (id: string) =>
      [
        `Build the Minimap extension “${id}” with me in the folder .minimap/extensions/${id}/. Work only in this folder; you have the MCP server “extensions” for it.`,
        '',
        '1. Read the API with describe_api and the events with list_events.',
        '2. Ask me what the extension should do.',
        '3. Create the scaffold with scaffold_extension. It comes with an example of a command, a page, a setting and a main part.',
        `4. Then ask me to choose the folder .minimap/extensions/${id}/ as the development folder under Settings › Extensions › Development. Only then does it load without the trust question, and reload_extension works.`,
        '5. Install the dependencies in the extension folder with npm install; the type package @minimap/extension-api is there under vendor/.',
        '6. Check the manifest with validate_manifest and build with build_extension.',
        '7. Reload it with reload_extension and read its state and load errors with extension_status.',
        '',
        'Do not change the Claude Code configuration.'
      ].join('\n')
  },
  trustDialog: {
    title: (folder: string) => `Trust extensions from “${folder}”?`,
    retitle: 'Trust changed extensions?',
    change: { new: 'new', changed: 'changed' },
    parts: { files: 'files only', renderer: 'Interface', main: 'Interface and Node' },
    risk: 'Extensions with Node run with your permissions.',
    reject: 'Do not start',
    accept: 'Trust and start'
  }
}
