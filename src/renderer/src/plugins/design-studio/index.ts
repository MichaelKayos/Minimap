/**
 * Renderer-Teil des Design-Studios (erweiterungen/36): seine Seite und die Liste seines Ribbon-Bereichs (beide erst
 * beim Zeigen geladen), der Zähler des Bereichs, die Stores, die folgen, die Dialoge, „Im Studio öffnen“ an einem
 * Ticket, der Prüftab für die Prüfspalte (`visual-check`) und die rechte Seitenleiste im Studio (`pageAside`).
 */
import { designStudioPlugin } from '../../../../shared/plugins/design-studio'
import StudioDialogs from '../../components/studio/StudioDialogs.vue'
import TicketStudioHint from '../../components/studio/TicketStudioHint.vue'
import { m } from '../../composables/use-i18n'
import { useStudioDevStore } from '../../stores/studio-dev'
import { useStudioStore } from '../../stores/studio'
import { useStudioSidebarStore } from '../../stores/studio-sidebar'
import { useStudioNotesStore } from '../../stores/studio-notes'
import { defineRendererPlugin } from '../define'
import { studioFollowers } from './followers'
import { studioRibbonCount } from './ribbon-count'
import { studioVisualCheck } from './visual-check'

export const designStudioRenderer = defineRendererPlugin(designStudioPlugin, {
  // Das Studio (design-studio/09) gehört erst beim Öffnen zum geladenen Code.
  panes: {
    devBrowserEntry: () => import('../../components/studio/DevBrowserEntry.vue'),
    devVersionOffer: () => import('../../components/browser/DevVersionOffer.vue'),
    productStudio: () => import('../../components/studio/model/ProductStudio.vue')
  },
  pages: { studio: { load: () => import('../../components/browser/StudioView.vue') } },
  // Reiter, Rückmeldungen und die Karte des Tabs; die Vorgabe des Rahmens steht darin als Slot.
  pageAside: { studio: { load: () => import('../../components/studio/StudioPageAside.vue') } },
  sidebarLists: { studio: { load: () => import('../../components/studio/StudioPanel.vue') } },
  ribbonCount: { studio: studioRibbonCount },
  followers: studioFollowers,
  studioFrame: {
    prototype(id) {
      const entry = useStudioStore().prototypes.find((item) => item.id === id)
      return entry && { id: entry.id, name: entry.name, session: entry.session }
    },
    reveal: (id, source) => useStudioStore().reveal(id, source),
    devVersion: (prototypeId) => useStudioDevStore().candidates.get(prototypeId),
    sidebar() {
      const store = useStudioSidebarStore()
      return {
        get state() {
          return store.state
        },
        get switches() {
          return store.switches
        },
        stop: () => store.stop()
      }
    },
    draft() {
      const notes = useStudioNotesStore()
      return notes.inSidebar ? notes.draft?.text : undefined
    },
    showChat() {
      const notes = useStudioNotesStore()
      if (notes.inSidebar) notes.sidebarTab = 'chat'
    },
    designStart: () => m().studio.designSystems.start
  },
  // Dev-URL, Session zuordnen und die Dialoge der Designsysteme.
  dialogs: [StudioDialogs],
  // „Im Studio öffnen“ in den Details eines Tickets (vorher im Fuß der Details).
  ticketHints: [TicketStudioHint],
  capabilities: { 'visual-check': studioVisualCheck }
})
