/**
 * Renderer-Teil der Assistenten des Studios (erweiterungen/31): ihre Reiter im Studio (`design-studio.tabs`) und der
 * Knopf „Ideen“ auf der leeren Bühne. Geht die Erweiterung aus, fallen die Reiter aus dem Studio, und ein offener
 * schließt (`useStudioTabs`), ohne Neustart.
 */
import { studioAssistantsPlugin } from '../../../../shared/plugins/studio-assistants'
import { proposeModel } from '../../stores/studio-assistants/studio-ideas'
import { defineRendererPlugin } from '../define'
import { studioAssistantTabs } from './tabs'

export const studioAssistantsRenderer = defineRendererPlugin(studioAssistantsPlugin, {
  pages: {},
  studioProposals: proposeModel,
  capabilities: { 'design-studio.tabs': studioAssistantTabs }
})
