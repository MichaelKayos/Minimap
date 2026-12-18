/**
 * Baut den Start ohne Klick (always-on-agents/03) aus den Teilen des
 * Zusammenbaus. Eigene Datei, damit `compose.ts` nicht wächst. Der Wächter
 * (always-on-agents/04) und der E2E-Einstieg (`AppParts.exposeUnattendedStart`)
 * bekommen das Objekt. Jeder gelungene Start merkt seine Session als
 * „automatisch“ (always-on-agents/06, Q17), auch einer, dessen Eintrag ins
 * Ticket scheiterte (`link-failed`).
 */
import { createUnattendedStart, type UnattendedStart, type UnattendedStartDependencies } from '../autopilot'
import type { AppFiles } from '../host'
import { processLanguage } from '../../shared/i18n/current'
import type { SessionId } from '../../shared/brands'
import { pathPlatformFor, sameFolder } from '../../shared/path-containment'
import type { AppData } from '../ports/app-data'
import type { ClaudeData } from '../ports/claude-data'
import type { HostPlatform } from '../ports/host-platform'
import type { WindowRegistry } from '../ports/window-registry'
import { localTemplates, readTemplateLists, workflowConfigOf } from '../workflow'

/** Was der Start ohne Klick vom Zusammenbau bekommt: die Teile des Starts aus dem Dialog und mehr. */
export interface UnattendedStartParts extends Omit<
  UnattendedStartDependencies,
  'workflowConfigOf' | 'templatesOf' | 'language' | 'ownerOf' | 'autoModeHidden' | 'platform' | 'data'
> {
  platform: UnattendedStartDependencies['platform'] & Pick<HostPlatform, 'shellVariables'>
  data: UnattendedStartDependencies['data'] & Pick<ClaudeData, 'autoModeHidden' | 'settingsVariables'>
  appData: AppData
  appFiles: Pick<AppFiles, 'file'>
  registry: Pick<WindowRegistry, 'environmentPages'>
  /** Merkt die Session als „automatisch“ (`markAutomatic` der Sessions-Daten); wirft nie. */
  markAutomatic(sessionId: SessionId): void
}

export function unattendedStartOf({
  appData,
  appFiles,
  registry,
  markAutomatic,
  ...parts
}: UnattendedStartParts): UnattendedStart {
  const { files, platform, data } = parts
  const pathPlatform = pathPlatformFor(platform.id)
  const unattended = createUnattendedStart({
    ...parts,
    workflowConfigOf: (environmentPath) => workflowConfigOf({ appData, files }, environmentPath),
    templatesOf: (environmentPath) => readTemplateLists(files, environmentPath, localTemplates({ appFiles })),
    language: processLanguage,
    ownerOf: (environmentPath) =>
      registry.environmentPages().find(({ environment }) => sameFolder(environment.path, environmentPath, pathPlatform))
        ?.page,
    // Mit den Variablen der Login-Shell, wie „Standard (Wert)“ im Dialog: `CLAUDE_CONFIG_DIR` kann dort stehen.
    autoModeHidden: async (startFolder) =>
      data.autoModeHidden(startFolder, await platform.shellVariables(data.settingsVariables))
  })
  return {
    // Hier gemerkt, nicht im Wächter: So trägt jeder Start ohne Klick das Zeichen, auch der aus dem E2E-Einstieg.
    // Auch nach `link-failed`: Die Session läuft und gehört dem Autopiloten (Q76).
    async start(environmentPath, ticketPath, settings) {
      const result = await unattended.start(environmentPath, ticketPath, settings)
      if (result.sessionId !== undefined) markAutomatic(result.sessionId)
      return result
    }
  }
}
