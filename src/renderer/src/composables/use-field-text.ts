/**
 * Der getippte Text eines Blatts im Rahmen (agent-driven-interactions/43, 60): Er folgt dem gelesenen Stand, außer
 * solange das Feld den Fokus hat. Jede Auswahl meldet `interactions.changed`, und das Lesen kann einen älteren Stand
 * liefern; der würde sonst den getippten Text überschreiben.
 */
import { ref, useId, watch, type Ref } from 'vue'

/** `id` verbindet Beschriftung und Feld. */
export function useFieldText(value: () => string | undefined): {
  id: string
  text: Ref<string>
  focused: Ref<boolean>
} {
  const id = useId()
  const text = ref(value() ?? '')
  const focused = ref(false)
  watch(value, (next) => {
    if (!focused.value) text.value = next ?? ''
  })
  return { id, text, focused }
}
