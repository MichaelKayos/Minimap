/**
 * Phase 1 des Zusammenbaus: was alle brauchen. Profil, Einstellungen, Sprache und Prompttexte, Programmsuche und
 * Startdienst, der MCP-Endpunkt mit dem PTY-Port, Dialoge und Protokoll der Anbieter.
 */
import { messages } from '../../../shared/i18n/current'
import { pathPlatformFor } from '../../../shared/path-containment'
import { placesOf } from '../../agent-api'
import { logUncaught } from '../../diagnostics'
import type { AppIpcEvent } from '../../ipc/sender'
import { broadcaster } from '../../page/publish'
import type { AppShell, AppShellEvents } from '../../ports/app-shell'
import type { prepareProcess } from '../app-entry'
import type { AppParts } from '../app-parts'
import { callSettings } from '../call-settings'
import { composeMcpEndpoint } from '../mcp-endpoint-parts'
import { localToolsOf } from '../offered'
import { settingsParts } from '../prompt-parts'
import type { HeadlessRun } from '../headless'
import type { StartFailure } from '../start-failure'
import type { Late } from './late-parts'

type Setup = Extract<ReturnType<typeof prepareProcess>, { locked: false }>

export interface Start {
  parts: AppParts
  shell: AppShell<AppIpcEvent>
  failure: StartFailure
  /** Der Autopilot ohne Fenster (`minimap autopilot`): Phase 5 entfällt. */
  headless: HeadlessRun | undefined
  late: Late
}

export function composeBase({ parts, shell, failure, headless, late }: Start, setup: Setup) {
  const { local, locks, appFiles, log, requests, traces, lifecycle, own } = setup
  /** Die Ereignisse der Hülle, so angemeldet, dass der Abbau sie wieder abmeldet. */
  const on = <E extends keyof AppShellEvents>(event: E, listener: AppShellEvents[E]): void =>
    void own(shell.on(event, listener))
  own(logUncaught(process, log))
  const broadcast = broadcaster(() => late.get('windows').registry.pages())

  const profile = parts.profile(appFiles.file, log, pathPlatformFor(parts.platform.id))
  // Die Prompttexte (cli-aufrufe/17) in der Sprache der App: ein Dienst für die Routen und die Wege, die sie nehmen.
  const { settings, language, prompts } = settingsParts({ profile, log, shell, parts }, () => broadcast)
  // Die eine Programmsuche je Anbieter (cli-aufrufe/07) und die Abweichungen je Weg (08); jeder Start fragt sie neu.
  const { programs, callOverrides, stored } = callSettings(
    profile.calls,
    parts.agentPrograms(appFiles),
    log,
    () => settings
  )
  // Der eine Startdienst für Menü, Terminal, Commit-Vorschlag und Kontingent (cli-aufrufe/45).
  const plainCalls = parts.claudeCalls(stored, programs)

  // Angemeldet vor den Bereichen der Fenster: Die Liste endet rückwärts, die Terminals darin enden so vor dem Port.
  // Der Abbau beendet jedes Terminal (und unter Windows den Helfer).
  // Der MCP-Endpunkt (mcp-server/03), ab Werk aus; jede PTY und jeder Agent bekommt MINIMAP_MCP_TOKEN und _PORT (Q9),
  // jede Session dazu ihr Token je Session für die Agenten-API (agenten-zugriff/15), gebunden an ihre Umgebung.
  const endpointParts = composeMcpEndpoint(parts, { appFiles, log, own, headless: !!headless }, () => ({
    settings,
    broadcast,
    get events() {
      return late.get('events')
    },
    places: () =>
      placesOf({
        registry: late.get('windows').registry,
        opener: late.get('opener'),
        worktrees: late.get('git').worktrees
      }),
    doorVariables: () => late.get('agentApi').doorVariables(),
    operationsIn: (environment) => late.get('agentApi').operationsIn(environment)
  }))
  const { mcpEndpoint, pty, sessionTokens } = endpointParts
  // Minimaps eigene Werkzeuge für Ollama (ollama-integration/10); ohne Fenster läuft kein Erweiterungs-Host.
  const { localTools, offers } = localToolsOf(() => (headless ? undefined : late.get('hosted').inProcess))
  const loggedParts = parts.logged(
    log,
    mcpEndpoint.environment,
    appFiles,
    () => settings,
    localTools,
    () => prompts,
    programs,
    stored
  )
  const { dialog, shell: systemShell, clipboard } = loggedParts
  failure.report = (reason) =>
    dialog.fatal(messages().dialogs.appStart.failed, messages().dialogs.appStart.detail(reason, appFiles.logFolder()))
  return {
    ...{ local, locks, appFiles, log, requests, traces, lifecycle, own, on, broadcast },
    ...{ profile, settings, language, prompts, programs, callOverrides, plainCalls },
    ...{ endpointParts, mcpEndpoint, pty, sessionTokens, offers, loggedParts, dialog },
    // Was der Hauptprozess hält, entsteht hier und wird weitergereicht (architecture/65).
    system: { dialog, shell: systemShell, clipboard }
  }
}

export type Base = ReturnType<typeof composeBase>
