/**
 * Phase 3 des Zusammenbaus: die Fenster mit ihrem Verzeichnis, die Agenten-API dahinter und das Öffnen von Ordnern
 * mit den Sandbox-Projekten. Ohne Fenster (`headless`) steht hier das leere Verzeichnis des Autopilots.
 */
import { createImageResources } from '../../page/image-resources'
import type { WindowConnection } from '../../ports/connection'
import { composeAgentApiWiring } from '../agent-api-wiring'
import { closeNativeWindow } from '../native-lifecycle'
import { composeSandboxes } from '../sandbox-wiring'
import { closeBehavior } from '../window-lifecycle'
import type { Base, Start } from './base'
import type { ProviderPhase } from './providers'

export function composeWindowPhase({ parts, shell, headless, late }: Start, base: Base, core: ProviderPhase) {
  const { platform, files } = parts
  const { appFiles, log, own, broadcast, profile, settings, language, prompts, programs, dialog } = base
  const { leave, quit, scopeOf, events, terminals, agentProvider, providers } = core
  const mayCloseShells = (page: WindowConnection, closing = false) =>
    closeNativeWindow(
      page,
      late.get('windows').registry,
      late.get('nativeSessions'),
      terminals,
      quit,
      dialog,
      scopeOf,
      (root) => late.get('historyGuard').closing(page, root, closing)
    )
  const windows = parts.windows(
    {
      // Der Rahmen der Fenster hängt vom System ab (app-rahmen/28).
      host: platform.id,
      appFiles,
      bounds: profile.windows.bounds,
      language,
      dialog,
      scopeOf,
      leave,
      mayCloseShells: (page) => mayCloseShells(page, true),
      onEnvironmentOpen: (root) => core.sources.opened(root, core.environmentOpened(root)),
      events,
      log,
      workAreas: () => shell.workAreas(),
      quitting: () => late.get('quitting').isQuitting(),
      // Mit Tray verbirgt Schließen das Fenster (ADR 0025, app-rahmen/79), ohne schließt es (Ticket 81).
      ...closeBehavior(core.tray, settings)
    },
    !!headless
  )
  late.bind({ windows })
  const { registry } = windows
  const images = createImageResources({
    ...{ files, registry, scopeOf },
    rootsOf: (path) => late.get('git').worktrees.rootsOf(path)
  })
  // Die Agenten-API (agenten-zugriff/08): Register der Zugriffe (17), Client-Tokens (15), Tor und Server `minimap` (14).
  // Dahinter die lokale Tür der CLI (16); `agentApi.clientTokens` nimmt die Route der Client-Tokens (15b).
  const clientTokenFile = parts.clientTokenFile(appFiles)
  // Ohne Fenster keine Tür: Der Autopilot teilt das Profil mit der App und überschriebe ihre Datei.
  const door = headless ? undefined : { host: parts.agentDoorHost(appFiles, platform.id), userData: appFiles.file() }
  const agentApi = composeAgentApiWiring(
    { events, settings, files, registry, own, platform: platform.id, operations: core.contributions.operations },
    {
      endpoint: base.mcpEndpoint,
      sessionTokens: base.sessionTokens,
      clientTokenFile,
      views: windows.views,
      steering: windows.steering,
      capture: parts.windowCapture,
      ecsModel: core.contributions.ecsModel,
      log,
      door
    }
  )
  late.bind({ agentApi })
  parts.exposeClientTokens?.(agentApi.clientTokens)
  // Die Sandbox-Projekte (ADR 0048) und das Öffnen von Ordnern: Jedes fragt das andere.
  const { sandboxes, opener } = composeSandboxes(
    parts,
    {
      ...{ appFiles, policy: core.policy, prompts, log, dialog, windows, leave, scopeOf, broadcast },
      ...{ mayCloseShells, own },
      recents: profile.recents.environments,
      restarting: () => late.get('hosted').restarting(),
      quitting: () => late.get('quitting').isQuitting()
    },
    () => ({
      ...{ terminals, registry, agentProvider, providers, previousWriter: core.previousWriter, locks: base.locks },
      nativeSessions: late.get('nativeSessions'),
      costBook: late.get('costs').book,
      claudeChosen: () => programs.chosen('claude') !== undefined,
      stop: late.get('actions').stop
    })
  )
  late.bind({ opener })
  const diagnostics = parts.diagnostics(appFiles, log)
  // Vor `ready`; die Berichte bleiben auf dem Rechner (reliability/11).
  if (!headless) diagnostics.startCrashReports()
  return { windows, registry, images, agentApi, sandboxes, opener, diagnostics }
}

export type WindowPhase = ReturnType<typeof composeWindowPhase>
