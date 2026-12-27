/**
 * Die eigenen Schemata der Fenster, vor dem ersten Fenster angemeldet: Rahmen der HTML-Vorschau, Bilder und die
 * Dateien der Nutzer-Erweiterungen (erweiterungen/10, `minimap-extension:`). Hier statt in `compose.ts`, damit der
 * Zusammenbau nur eine Zeile dafür braucht.
 */
import { EXTENSION_SCHEME } from '../../shared/extension-api/hosting'
import { corePlugins } from '../../shared/plugins'
import { paneKindFiles } from '../../shared/plugins/registry'
import { BUILT_IN_VIEW_FILES } from '../../shared/explorer'
import { createPreviewTickets, handlePreviewScheme } from '../explorer'
import type { AppFiles } from '../host'
import type { AppParts } from './app-parts'
import type { Capabilities } from '../ipc/plugins/capabilities'
import { exemptOf } from '../ipc/plugins/trust-exemption'
import { createUserExtensions, type UserExtensions } from '../ipc/plugins/user-extensions'
import { IMAGE_SCHEME, type ImageResources } from '../page/image-resources'
import type { ExtensionProfile } from '../ports/extension-profile'
import type { AppShell } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'

/**
 * Was die Schemata einlösen: die Tickets der HTML-Vorschau und der Lader der Nutzer-Erweiterungen aus
 * `userData/extensions` und dem Ordner; Kern-IDs sind reserviert (Q16). Das Vertrauen je Ordner steht in den App-Daten
 * (erweiterungen/11); die Ausnahme von der Vertrauensfrage fragt er die Fähigkeit `trust-exemption` (erweiterungen/32).
 */
export function schemeParts(
  files: EnvironmentFiles,
  appFiles: Pick<AppFiles, 'file' | 'info'>,
  extensionProfile: ExtensionProfile,
  parts: Pick<AppParts, 'extensionHost' | 'platform'>,
  /** Für die Ausnahme von der Vertrauensfrage (Fähigkeit `trust-exemption`, `exemptOf`, erweiterungen/32). */
  exemption?: { capabilities: Pick<Capabilities, 'get'>; log: Pick<Logger, 'error'> }
): { previewTickets: PreviewTickets; userExtensions: UserExtensions } {
  const userFolder = appFiles.file('extensions')
  return {
    previewTickets: createPreviewTickets(),
    userExtensions: createUserExtensions({
      files,
      userFolder,
      appVersion: appFiles.info().version,
      reserved: corePlugins.map(({ id }) => id),
      reservedFiles: [...paneKindFiles(corePlugins), ...BUILT_IN_VIEW_FILES],
      data: extensionProfile,
      // Abgesicherter Start (erweiterungen/12, Q23): von Nutzern läuft nichts.
      safeMode: parts.extensionHost?.safeMode ?? false,
      ...(exemption && { exempt: exemptOf(exemption.capabilities, exemption.log) })
    })
  }
}

type PreviewTickets = ReturnType<typeof createPreviewTickets>

interface SchemeParts {
  files: EnvironmentFiles
  previewTickets: PreviewTickets
  images: Pick<ImageResources, 'respond'>
  userExtensions: Pick<UserExtensions, 'respond'>
}

export function handleSchemes(
  own: (disposable: Disposable) => unknown,
  shell: Pick<AppShell, 'handleScheme'>,
  { files, previewTickets, images, userExtensions }: SchemeParts
): void {
  own(handlePreviewScheme(shell, files, previewTickets))
  own(shell.handleScheme(IMAGE_SCHEME, images.respond))
  own(shell.handleScheme(EXTENSION_SCHEME, userExtensions.respond))
}
