<script setup lang="ts">
/**
 * „Vorschau“: was „Importieren“ anlegt, als Zahl mit Wort (Spec Entscheidungen 6 und 10). Problemzeilen (Elternteil
 * nicht gefunden, doppelte Namen, ohne Feature, ungültige Frontmatter) klappen ihre Dateien auf; lange Listen enden mit „und n weitere“.
 */
import { computed, onMounted, useId, useTemplateRef } from 'vue'
import type { ImportPreview } from '../../../../shared/workflow/import/preview'
import { useMessages } from '../../composables/use-i18n'
import { previewProblems, type ProblemKind } from '../../workflow/requirements-import'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ preview: ImportPreview; openProblems: readonly ProblemKind[] }>()
const emit = defineEmits<{ problem: [kind: ProblemKind, open: boolean] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.requirementsImport.preview)
const id = useId()
const section = useTemplateRef('section')

// Die Vorschau steht unter den Tabellen: Sie rollt beim Erscheinen in den Blick, der Fuß mit „Importieren“ bleibt stehen.
// Erst nach dem Fokus, den der Dialog beim Öffnen setzt; der rollte sonst wieder nach oben.
onMounted(() => requestAnimationFrame(() => section.value?.scrollIntoView({ block: 'end' })))

const labels = computed((): Record<ProblemKind, (count: number) => string> => ({
  'parent-not-found': words.value.parentMissing,
  'duplicate-name': words.value.duplicateNames,
  'without-feature': words.value.withoutFeature,
  'invalid-frontmatter': words.value.invalidFrontmatter
}))
const problems = computed(() =>
  previewProblems(props.preview).map((problem) => ({
    ...problem,
    label: labels.value[problem.kind](problem.count),
    open: props.openProblems.includes(problem.kind)
  }))
)

const toggled = (kind: ProblemKind, event: Event): void =>
  emit('problem', kind, (event.target as HTMLDetailsElement).open)
</script>

<template>
  <section ref="section" class="import-section" :aria-labelledby="`${id}-title`" aria-live="polite">
    <h2 :id="`${id}-title`" class="import-title">{{ words.title }}</h2>
    <ul class="import-counts">
      <li class="import-count">
        {{ words.epics(preview.epics.fresh + preview.epics.reused) }}
        <span class="split">{{ words.epicsSplit(preview.epics.fresh, preview.epics.reused) }}</span>
      </li>
      <li class="import-count">{{ words.features(preview.features) }}</li>
      <li class="import-count">{{ words.tickets(preview.tickets) }}</li>
      <li class="import-count">{{ words.skipped(preview.counts.skipped) }}</li>
      <li class="import-count">{{ words.alreadyImported(preview.counts['already-imported']) }}</li>
    </ul>
    <details
      v-for="problem in problems"
      :key="problem.kind"
      class="import-problem"
      :open="problem.open"
      @toggle="toggled(problem.kind, $event)"
    >
      <summary class="import-summary">
        <AppIcon name="right" class="small chev import-chev" />{{ problem.label }}
      </summary>
      <ul class="import-files">
        <li v-for="file in problem.files" :key="file"><code class="import-file">{{ file }}</code></li>
        <li v-if="problem.rest">{{ words.more(problem.rest) }}</li>
      </ul>
    </details>
  </section>
</template>
