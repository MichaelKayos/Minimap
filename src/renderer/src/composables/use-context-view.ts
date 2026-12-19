import { computed, type Ref } from 'vue'
import { contextView, selectedModel } from '../../../shared/sessions/native-context-usage'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { Draft } from '../stores/native-chat'
import { currentLocale } from './use-i18n'
import { useSettingsStore } from '../stores/settings'
import { fractionPercent } from '../util/format'

export function useContextView(snapshot: Ref<NativeSnapshot>, draft: Ref<Pick<Draft, 'options'> | undefined>) {
  const settings = useSettingsStore()
  const view = computed(() =>
    contextView(
      snapshot.value.contextUsage,
      selectedModel(snapshot.value, draft.value?.options?.model),
      settings.values.contextThresholds
    )
  )
  const percent = computed(() => fractionPercent(view.value.fraction))
  const format = (value: number) => new Intl.NumberFormat(currentLocale()).format(value)
  return { view, percent, format }
}
