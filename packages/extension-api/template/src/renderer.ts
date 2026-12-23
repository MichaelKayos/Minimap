/**
 * Renderer-Teil der Beispiel-Erweiterung: der Befehl `zaehlen` (in der Suche, im Menü „Ansicht“ und auf Mod+Alt+T),
 * die Seite `uebersicht`, der Ribbon-Bereich `tickets` mit Liste und Zähler, der eigene Abschnitt in den Einstellungen
 * und die Ansicht der Inhaltsart `zaehlung` (Dateien auf `.count`), alles aus dem Manifest. Sie laufen erst beim ersten
 * Gebrauch und bekommen das Kontextobjekt; die API ist alles, was sie von Minimap sehen. Der Zähler gilt erst, wenn das
 * Bündel geladen ist.
 * `vue` kommt vom Host (Q14): Die Seite rendert mit derselben Vue-Instanz wie die App, in ihrem Rahmen (Überschrift,
 * Rückweg und Fokus hält Minimap).
 */
import { defineExtension, type ExtensionContext, type PaneViewMode } from '@minimap/extension-api'
import { defineComponent, h, onMounted, ref, shallowRef, type PropType } from 'vue'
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

/** Die Zahl der Liste, auch für den Zähler im Ribbon: Er liest nur sie und rechnet nicht selbst. */
const counted = shallowRef<number>()

/** Die Liste des Ribbon-Bereichs in der Seitenleiste; `focusList()` nimmt „Gehe zu“. */
const List = defineComponent({
  props: { context: { type: Object as PropType<ExtensionContext>, required: true } },
  setup(props, { expose }) {
    const list = ref<HTMLElement>()
    expose({ focusList: () => list.value?.focus() })
    onMounted(async () => void (counted.value = await count(props.context)))
    return () => h('p', { ref: list, tabindex: -1, class: 'ticket-list' }, String(counted.value ?? '…'))
  }
})

/** Der eigene Abschnitt in den Einstellungen; der Text kommt aus dem Katalog der Erweiterung. */
const Section = defineComponent({
  props: { context: { type: Object as PropType<ExtensionContext>, required: true } },
  setup: () => () => h('p', { class: 'ticket-section' }, String(counted.value ?? ''))
})

/**
 * Die Ansicht einer Datei auf `.count` im Feld: ihre erste Zeile. Sie meldet ihren Stand mit `mode`; kann sie die
 * Datei nicht lesen, zeigt das Feld den Quelltext mit dem Hinweis `countUnreadable` aus dem Katalog.
 */
const CountView = defineComponent({
  props: {
    path: { type: String, required: true },
    context: { type: Object as PropType<ExtensionContext>, required: true }
  },
  emits: { mode: (_mode: PaneViewMode) => true, close: () => true },
  setup(props, { emit }) {
    const first = ref<string>()
    onMounted(async () => {
      const { api } = props.context
      const active = await api.environment.active()
      if ('reason' in active) return emit('mode', 'unavailable')
      const read = await api.files.read(active.environment, props.path.replace(`${active.environment}/`, ''))
      if ('reason' in read) return emit('mode', 'invalidAtStart')
      first.value = read.text.split('\n')[0]
      emit('mode', 'readOnly')
    })
    return () => h('p', { class: 'count-file' }, first.value ?? '…')
  }
})

export default defineExtension({
  commands: {
    async zaehlen(context) {
      const counted = await count(context)
      if (counted === undefined) return
      context.api.logger.info(`Tickets: ${counted}`)
      // Das Statuswort aus `contributes.status` (erweiterungen/28): steht bis zum Abschalten in der Statusleiste.
      await context.api.status.set('counted')
    }
  },
  pages: { uebersicht: Overview },
  sidebarLists: { tickets: List },
  // `count` ohne „braucht dich“: eine bloße Zahl am Knopf (erweiterungen/29).
  ribbonCount: { tickets: () => ({ count: counted.value ?? 0 }) },
  settingsSection: Section,
  paneKinds: { zaehlung: { component: CountView, notice: 'countUnreadable' } }
})
