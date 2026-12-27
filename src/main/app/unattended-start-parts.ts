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
import { startInstance } from '../../shared/autopilot/unattended-start'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { InstanceId } from '../../shared/sessions/provider-target'
import { pathPlatformFor, sameFolder } from '../../shared/path-containment'
import type { BoardConfig } from '../ports/board-config'
import type { ClaudeData } from '../ports/claude-data'
import type { HostPlatform } from '../ports/host-platform'
import type { Connection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import { localTemplates, readTemplateLists, workflowConfigOf } from '../workflow'

/** Was der Start ohne Klick vom Zusammenbau bekommt: die Teile des Starts aus dem Dialog und mehr. */
export interface UnattendedStartParts extends Omit<
  UnattendedStartDependencies,
  'workflowConfigOf' | 'templatesOf' | 'language' | 'ownerOf' | 'autoModeHidden' | 'platform' | 'data' | 'prompts'
> {
  platform: UnattendedStartDependencies['platform'] & Pick<HostPlatform, 'shellVariables'>
  data: UnattendedStartDependencies['data'] & Pick<ClaudeData, 'autoModeHidden' | 'settingsVariables'>
  boardConfig: BoardConfig
  appFiles: Pick<AppFiles, 'file'>
  local?: Connection | undefined
  registry: Pick<WindowRegistry, 'environmentPages'>
  /** Der eine Dienst der Prompttexte (cli-aufrufe/17): Bausteine der Vorlage mit den Abweichungen (23). */
  prompts: NonNullable<UnattendedStartDependencies['prompts']>
  /** Das Standardkonto des Ordners (mehrere-konten/08, Q3); `undefined`: nicht lesbar, dann startet nichts. */
  accountOf(environmentPath: AbsolutePath): InstanceId | undefined
  /** Merkt die Session als „automatisch“ (`markAutomatic` der Sessions-Daten); wirft nie. */
  markAutomatic(sessionId: SessionId): void
}

export function unattendedStartOf({
  boardConfig,
  appFiles,
  registry,
  local,
  markAutomatic,
  accountOf,
  ...parts
}: UnattendedStartParts): UnattendedStart {
  const { files, platform, data } = parts
  const pathPlatform = pathPlatformFor(platform.id)
  const unattended = createUnattendedStart({
    ...parts,
    withoutWindow: !!local,
    workflowConfigOf: (environmentPath) => workflowConfigOf({ boardConfig, files }, environmentPath),
    templatesOf: (environmentPath) => readTemplateLists(files, environmentPath, localTemplates({ appFiles })),
    language: processLanguage,
    ownerOf: (environmentPath) =>
      local ??
      registry.environmentPages().find(({ environment }) => sameFolder(environment.path, environmentPath, pathPlatform))
        ?.page,
    // Mit den Variablen der Login-Shell, wie „Standard (Wert)“ im Dialog: `CLAUDE_CONFIG_DIR` kann dort stehen.
    autoModeHidden: async (startFolder, account) =>
      data.autoModeHidden(startFolder, await platform.shellVariables(data.settingsVariables), account)
  })
  return {
    // Hier gemerkt, nicht im Wächter: So trägt jeder Start ohne Klick das Zeichen, auch der aus dem E2E-Einstieg.
    // Auch nach `link-failed`: Die Session läuft und gehört dem Autopiloten (Q76).
    async start(environmentPath, ticketPath, settings) {
      const account = accountOf(environmentPath)
      if (startInstance(settings ?? {}, account) === undefined)
        return { reason: 'start-failed', failure: 'account-missing' }
      const result = await unattended.start(environmentPath, ticketPath, { ...settings, account })
      if (result.sessionId !== undefined) markAutomatic(result.sessionId)
      return result
    }
  }
}
