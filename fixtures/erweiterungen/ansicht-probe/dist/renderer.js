// Renderer-Teil der Probe (erweiterungen/24): die Ansicht der Inhaltsart `zaehlung` für Dateien auf `.count`. Sie
// zeigt den Namen der Datei und ihre erste Zeile, gelesen über die API. Steht in der ersten Zeile `ungueltig`, meldet
// sie `invalidAtStart`, und das Feld zeigt den Quelltext mit dem Hinweis `unreadable` aus dem Katalog. `vue` kommt
// vom Host (Q14).
import { defineComponent, h, onMounted, ref } from 'vue'

const nameOf = (path) => path.split(/[\\/]/).pop()

/** Der Eintrag relativ zur Umgebung, mit `/`. */
const entryOf = (environment, path) => {
  const [root, file] = [environment.replaceAll('\\', '/'), path.replaceAll('\\', '/')]
  return file.startsWith(`${root}/`) ? file.slice(root.length + 1) : nameOf(file)
}

const CountView = defineComponent({
  props: ['path', 'pane', 'active', 'context'],
  emits: ['mode', 'close'],
  setup(props, { emit }) {
    const first = ref('…')
    onMounted(async () => {
      const { api } = props.context
      const active = await api.environment.active()
      if ('reason' in active) return emit('mode', 'unavailable')
      const read = await api.files.read(active.environment, entryOf(active.environment, props.path))
      if ('reason' in read) return emit('mode', 'unavailable')
      const line = read.text.split('\n')[0]
      if (line === 'ungueltig') return emit('mode', 'invalidAtStart')
      first.value = line
      emit('mode', 'readOnly')
    })
    return () => h('p', { class: 'ansicht-probe' }, `${nameOf(props.path)}: ${first.value}`)
  }
})

export default { paneKinds: { zaehlung: { component: CountView, notice: 'unreadable' } } }
