/**
 * Die Texte der Kern-Erweiterungen in beiden Sprachen, je Erweiterung unter ihrer `id` (performance/10). Sie stehen neben
 * der Liste `corePlugins` (`./index.ts`) statt in ihr: Befehle und Kürzel lädt die Oberfläche vor dem ersten Bild,
 * die Texte aller Erweiterungen nicht (`npm run budget`). Den Katalog setzen `../i18n/de` und `../i18n/en` daraus zusammen.
 */
import { canvasMessages } from './canvas/messages'
import { diagramsMessages } from './diagrams/messages'
import { designStudioMessages } from './design-studio/messages'
import { studioAssistantsMessages } from './studio-assistants/messages'
import { extensionDevelopmentMessages } from './extension-development/messages'
import { gitMessages } from './git/messages'
import { gitControlCenterMessages } from './git-control-center/messages'
import { inboxMessages } from './inbox/messages'
import { interactionsMessages } from './interactions/messages'
import { systemMonitorMessages } from './system-monitor/messages'
import { harnessDetailsMessages } from './harness-details/messages'
import { pullRequestsMessages } from './pull-requests/messages'
import { githubControlCenterMessages } from './github-control-center/messages'
import { azureDevOpsMessages } from './azure-devops/messages'
import { worktreesMessages } from './worktrees/messages'
import type { CatalogPart, Plugin, PluginCatalog } from './define'
import type { CorePlugins } from './index'

export const coreMessages = {
  git: gitMessages,
  'git-control-center': gitControlCenterMessages,
  'design-studio': designStudioMessages,
  'studio-assistants': studioAssistantsMessages,
  'system-monitor': systemMonitorMessages,
  'harness-details': harnessDetailsMessages,
  inbox: inboxMessages,
  canvas: canvasMessages,
  diagrams: diagramsMessages,
  worktrees: worktreesMessages,
  interactions: interactionsMessages,
  'pull-requests': pullRequestsMessages,
  'github-control-center': githubControlCenterMessages,
  'azure-devops': azureDevOpsMessages,
  'extension-development': extensionDevelopmentMessages
} as const satisfies Readonly<Record<CorePlugins[number]['id'], PluginCatalog<CatalogPart>>>

const byId: Readonly<Record<string, PluginCatalog<CatalogPart>>> = coreMessages

const NO_TEXTS: PluginCatalog<CatalogPart> = { de: {}, en: {} }

/** Der eigene Katalog einer Erweiterung: bei Nutzern aus dem Manifest, beim Kern aus `coreMessages`. */
export const messagesOfPlugin = ({ id, messages }: Pick<Plugin, 'id' | 'messages'>): PluginCatalog<CatalogPart> =>
  messages ?? (Object.hasOwn(byId, id) ? byId[id] : undefined) ?? NO_TEXTS
