import { ref, shallowRef, type ComputedRef, type Ref } from 'vue'
import type { Messages } from '../../../shared/i18n'
import type { SeedEntry, TemplateFileOrigin } from '../../../shared/workflow/templates'
import { useWorkflowTemplatesStore } from '../stores/workflow-templates'
import { seedCounts } from '../workflow/template-tab'

/** Was das Anlegen der Vorgaben mit dem Reiter „Vorlagen“ teilt: ob er arbeitet, und seine Meldungen. */
interface SeedStatus {
  busy: Ref<boolean>
  failure: Ref<string | undefined>
  notice: Ref<string | undefined>
}

/**
 * Ohne Datei-Vorlagen im Reiter „Vorlagen“ (ConfigTemplatesTab.vue): die
 * Vorgaben als Dateien anlegen, erst wählen, wo, dann mit Vorschau.
 */
export function useTemplateSeed(
  words: ComputedRef<Messages['workflow']['templates']['manage']>,
  { busy, failure, notice }: SeedStatus
) {
  const workflowTemplates = useWorkflowTemplatesStore()
  const seedChoosing = ref(false)
  const seedPlan = shallowRef<{ origin: TemplateFileOrigin; entries: SeedEntry[] }>()

  async function planSeed(origin: TemplateFileOrigin): Promise<void> {
    busy.value = true
    failure.value = undefined
    try {
      const result = await workflowTemplates.planTemplates(origin)
      if (!result.ok) failure.value = words.value.seedFailed(result.message)
      else seedPlan.value = { origin, entries: result.entries }
    } finally {
      busy.value = false
    }
  }

  async function seed(): Promise<void> {
    const plan = seedPlan.value
    if (!plan) return
    busy.value = true
    failure.value = undefined
    try {
      const result = await workflowTemplates.seedTemplates(plan.origin)
      if (!result.ok) {
        failure.value = words.value.seedFailed(result.message)
        return
      }
      const { created, skipped } = seedCounts(result.entries)
      notice.value = words.value.seedDone(created, skipped)
      seedPlan.value = undefined
      seedChoosing.value = false
    } finally {
      busy.value = false
    }
  }

  return { seedChoosing, seedPlan, planSeed, seed }
}
