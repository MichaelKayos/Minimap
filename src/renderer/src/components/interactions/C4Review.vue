<script setup lang="ts">
/**
 * Prüfung einer Architekturansicht und Auftrag an die Session (agent-driven-interactions/52, specs/gestaltung-c4.md
 * „Vom Befund zum Auftrag“): Öffnen, Lesen und Fehlerwort; Belege, Hinweise, Text, Vorschau und Senden stehen in
 * `C4ReviewBody`. Nichts geht ohne die Vorschau hinaus; nur gewählte
 * Hinweise mit ihrer ID und der Revision des Modells. Die Prüfung liest kein Projekt: Ohne freigegebene Kopie ist
 * jeder Beleg ungeprüft.
 */
import { computed, ref, watch } from 'vue'
import type { C4Model } from '../../../../shared/interactions/c4/model'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useC4Review } from '../../composables/use-c4-review'
import { useMessages } from '../../composables/use-i18n'
import C4ReviewBody from './C4ReviewBody.vue'

/** `model`: die gezeigte Fassung; ohne (etwa während der Editor offen ist) steht keine Prüfung da. */
const props = defineProps<{ item: FrameItem; model?: C4Model | undefined; viewId: string }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architectureReview)
const open = ref(false)
const state = useC4Review(
  () => props.item,
  () => props.viewId
)
const { review, problem, load } = state

const names = computed(
  () =>
    new Map<string, string>([
      ...(props.model?.elements ?? []).map((element) => [element.id, element.label] as const),
      ...(props.model?.relations ?? []).map((relation) => [relation.id, relation.label] as const),
      ...(props.model?.views ?? []).map((view) => [view.id, view.title] as const)
    ])
)
const problemWord = computed(() => {
  const reason = problem.value
  if (reason === undefined) return undefined
  const failed: Partial<Record<string, string>> = t.value.failed
  return failed[reason] ?? t.value.failedOther
})

function toggle(): void {
  open.value = !open.value
  if (open.value && !review.value) void load()
}

// Eine neue Fassung: Die offene Prüfung liest ihre Hinweise neu.
watch(
  () => props.item.version,
  () => {
    if (open.value) void load()
  }
)
</script>

<template>
  <section v-if="model" class="c4-review" data-test="c4-review">
    <button type="button" class="button small quiet" :aria-expanded="open" data-test="c4-review-open" @click="toggle">
      {{ t.open }}
    </button>
    <template v-if="open">
      <p v-if="problemWord" class="problem" role="alert" data-test="c4-review-problem">{{ problemWord }}</p>
      <p v-else-if="!review" class="muted">{{ t.loading }}</p>
      <C4ReviewBody v-if="review" :state="state" :names="names" />
    </template>
  </section>
</template>

<style scoped>
.c4-review {
  display: grid;
  gap: 6px;
  min-width: 0;
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
.c4-review :deep(textarea) {
  width: 100%;
  min-width: 0;
  resize: vertical;
}
.problem {
  margin: 0;
  color: var(--red);
}
</style>
