<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'

import type { TurnHit } from '../../../../shared/harness/search'
import type { Turn } from '../../../../shared/harness/turns'
import HarnessFlow from './HarnessFlow.vue'
import RunFiles from './RunFiles.vue'
import RunLinks from './RunLinks.vue'
const props = defineProps<{ turn: Turn; hit: TurnHit; name: string }>()
defineEmits<{ back: [] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)

const back = useTemplateRef<HTMLButtonElement>('back')
onMounted(() => back.value?.focus())
const section = computed(() => (props.hit.section === 'diff' ? undefined : props.hit.section))
</script>
<template>
  <article class="match" @keydown.esc.stop="$emit('back')">
    <button class="button small" ref="back" @click="$emit('back')">{{ c.backResults }}</button>
    <h2>{{ name }} · {{ c.turn }} {{ turn.ordinal }}</h2>
    <p>{{ c.pinned }} · {{ c[hit.section] }}</p>
    <template v-if="section">
      <HarnessFlow :turn="turn" :initial="section" :group="undefined" frozen />
      <RunLinks :turn="turn" :run-id="hit.runId" />
    </template>
    <RunFiles v-else :turn="turn" :highlight="hit.sequence" :run-id="hit.runId" />
  </article>
</template>
<style scoped>
.match {
  padding: 20px clamp(14px, 4cqw, 52px);
  overflow: auto;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
h2 {
  font-size: 16px;
  margin: 16px 0 4px;
}
p {
  color: var(--muted);
  margin: 0 0 14px;
}
</style>
