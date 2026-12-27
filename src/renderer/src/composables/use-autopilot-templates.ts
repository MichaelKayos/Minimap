/**
 * Die mitgelieferten Vorlagen für Autopiloten (workflows/77) aus den laufenden Erweiterungen, in der Sprache der App und
 * mit den wirksamen Prompttexten. Sie laden mit der Ansicht; was nicht lädt, fehlt.
 */
import { computed, shallowRef, watch } from 'vue'
import type { AutopilotTemplatesOf } from '../../../shared/workflows/autopilot-template'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { usePromptTextsStore } from '../stores/prompt-texts'
import { currentLanguage } from './use-i18n'

export function useAutopilotTemplates() {
  const slots = usePluginSlotsStore()
  const prompts = usePromptTextsStore()
  const loaded = shallowRef<readonly AutopilotTemplatesOf[]>([])
  watch(
    () => slots.autopilotTemplates,
    async (loaders, _, cleanup) => {
      let active = true
      cleanup(() => (active = false))
      const found = await Promise.all(loaders.map((load) => load().catch(() => undefined)))
      if (active) loaded.value = found.filter((one) => one !== undefined)
    },
    { immediate: true }
  )
  return computed(() => {
    const language = currentLanguage()
    return loaded.value.flatMap((of) => of(language, prompts.textsOf(language)))
  })
}
