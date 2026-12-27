import type { extensionDevelopment as de } from '../de/extension-development'

/** The core extension "Extension development" (erweiterungen/32): its name, its command and its section. */
export const extensionDevelopment: typeof de = {
  title: 'Extension development',
  newExtension: 'New extension…',
  section: {
    folder: 'Development folder',
    choose: 'Choose…',
    noFolder: 'No folder chosen',
    folderHint: 'Only the extension in this folder loads without the trust question.',
    notExtensionFolder:
      'This is not an extension folder. Choose a folder with extension.json, such as .minimap/extensions/<id>.',
    failed: 'Developer mode could not be saved',
    notHere: 'New extensions are made in the window of a folder.',
    id: 'ID',
    idHint: 'Lowercase letters, digits and hyphens, starting with a letter',
    sessionName: (id: string) => `Extension ${id}`,
    prompt: (id: string) =>
      [
        `Build the Minimap extension “${id}” with me in the folder .minimap/extensions/${id}/. Work only in this folder; you have the MCP server “extensions” for it.`,
        '',
        '1. Read the API with describe_api and the events with list_events.',
        '2. Ask me what the extension should do.',
        '3. Create the scaffold with scaffold_extension. It comes with an example of a command, a page, a setting and a main part.',
        `4. Then ask me to choose the folder .minimap/extensions/${id}/ as the development folder under Settings › Extensions › Extension development. Only then does it load without the trust question, and reload_extension works.`,
        '5. Install the dependencies in the extension folder with npm install; the type package @minimap/extension-api is there under vendor/.',
        '6. Check the manifest with validate_manifest and build with build_extension.',
        '7. Reload it with reload_extension and read its state and load errors with extension_status.',
        '',
        'Do not change the Claude Code configuration.'
      ].join('\n')
  }
}
