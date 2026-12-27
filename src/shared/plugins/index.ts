/**
 * Die Liste der Kern-Erweiterungen (erweiterungen/03). Ein Eintrag hier meldet Katalog, Einstellungen, Befehle und
 * Seiten an; seinen Vertrag meldet `corePluginsWithContract` (`./contracts.ts`) in derselben Folge, damit die
 * Oberfläche die Schemas nicht vor dem ersten Bild lädt. Haupt- und Renderer-Teile stehen in derselben Folge in
 * `src/main/ipc/plugins/` und `src/renderer/src/plugins/`, die mit `satisfies` gegen die Listen prüfen. Rezept:
 * `docs/howto/neue-kern-erweiterung.md`.
 *
 * Das Design-Studio steht vor dem Systemmonitor: Beide Bereiche stehen ohne `before` am Ende des Ribbons, das Studio
 * wie früher zuerst. Die Assistenten des Studios (ohne eigenen Bereich) folgen dem Studio, das sie nutzen.
 */
import { azureDevOpsPlugin } from './azure-devops'
import { canvasPlugin } from './canvas'
import { checkedPlugins, type Plugin } from './define'
import { diagramsPlugin } from './diagrams'
import { designStudioPlugin } from './design-studio'
import { studioAssistantsPlugin } from './studio-assistants'
import { extensionDevelopmentPlugin } from './extension-development'
import { gitPlugin } from './git'
import { gitControlCenterPlugin } from './git-control-center'
import { inboxPlugin } from './inbox'
import { interactionsPlugin } from './interactions'
import { systemMonitorPlugin } from './system-monitor'
import { harnessDetailsPlugin } from './harness-details'
import { pullRequestsPlugin } from './pull-requests'
import { githubControlCenterPlugin } from './github-control-center'
import { worktreesPlugin } from './worktrees'

export const corePlugins = checkedPlugins([
  gitPlugin,
  gitControlCenterPlugin,
  designStudioPlugin,
  studioAssistantsPlugin,
  systemMonitorPlugin,
  harnessDetailsPlugin,
  inboxPlugin,
  canvasPlugin,
  diagramsPlugin,
  worktreesPlugin,
  interactionsPlugin,
  pullRequestsPlugin,
  githubControlCenterPlugin,
  azureDevOpsPlugin,
  extensionDevelopmentPlugin
] as const satisfies readonly Plugin[])

export type CorePlugins = typeof corePlugins
