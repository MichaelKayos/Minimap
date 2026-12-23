/**
 * Der Startauftrag eines neuen Designsystems im Dialog „Neue Session“
 * (design-systems/06, D8, D21): Er folgt Name und Beschreibung, solange er
 * so dasteht, wie sie ihn ergeben; von Hand geändert bleibt er und heißt
 * „angepasst“. Ohne Designsystem in der Vorgabe: `undefined`.
 */
import { computed, ref, watch } from 'vue'
import { designSystemRequest, type DesignSystemStart } from '../studio/design-system-start'
import { usePluginSlotsStore } from '../stores/plugin-slots'

export function useDesignSystemRequest(start: DesignSystemStart | undefined, input: { name: string; prompt: string }) {
  if (!start) return undefined
  const frame = usePluginSlotsStore().studioFrame
  if (!frame) return undefined
  const description = ref('')
  const words = computed(() => frame.designStart())
  const generated = computed(() => designSystemRequest(start, input.name, description.value, words.value))
  watch(generated, (next, before) => {
    if (input.prompt === before) input.prompt = next
  })
  const edited = computed(() => input.prompt !== generated.value)
  const subtitle = computed(() => (start.from === 'derive' ? words.value.deriveSubtitle : words.value.describeSubtitle))
  // Die Beschriftung des Auftrags: Pflicht, von Hand geändert „angepasst“.
  const caption = computed(() => ({
    text: words.value.request,
    edited: edited.value ? words.value.requestEdited : undefined
  }))
  return { description, edited, subtitle, caption, describes: start.from === 'describe', words }
}
