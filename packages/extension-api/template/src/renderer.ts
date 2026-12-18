/**
 * Renderer-Teil der Beispiel-Erweiterung: der Befehl `zaehlen` und die Seite `uebersicht` aus dem Manifest. Beide
 * laufen erst beim ersten Gebrauch und bekommen das Kontextobjekt; die API ist alles, was sie von Minimap sehen.
 * `vue` kommt vom Host (Q14): Die Seite rendert mit derselben Vue-Instanz wie die App, in ihrem Rahmen (Überschrift,
 * Rückweg und Fokus hält Minimap).
 */
import { defineExtension, type ExtensionContext } from '@minimap/extension-api'
import { defineComponent, h, onMounted, ref, type PropType } from 'vue'
import { openTickets } from './count'

/** Wie viele Tickets zählen, nach der Einstellung `nurOffen` (je Ordner). */
async function count({ api }: ExtensionContext): Promise<number | undefined> {
  const active = await api.environment.active()
  if ('reason' in active) return undefined
  const listed = await api.tickets.list(active.environment)
  if ('reason' in listed) return void api.logger.warn(`Tickets nicht lesbar: ${listed.reason}`)
  const settings = await api.settings.get(active.environment)
  return settings['nurOffen'] === false ? listed.tickets.length : openTickets(listed.tickets)
}

/** Die Seite: eine Zahl, sonst nichts. Texte stehen im Manifest; hier nur die Zahl. */
const Overview = defineComponent({
  props: { context: { type: Object as PropType<ExtensionContext>, required: true } },
  setup(props) {
    const counted = ref<number>()
    onMounted(async () => void (counted.value = await count(props.context)))
    return () => h('p', { class: 'ticket-count' }, counted.value === undefined ? '…' : String(counted.value))
  }
})

export default defineExtension({
  commands: {
    async zaehlen(context) {
      const counted = await count(context)
      if (counted !== undefined) context.api.logger.info(`Tickets: ${counted}`)
    }
  },
  pages: { uebersicht: Overview }
})
