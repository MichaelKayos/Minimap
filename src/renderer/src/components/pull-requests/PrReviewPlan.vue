<script setup lang="ts">
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import PrEvidence from './PrEvidence.vue'
defineProps<{
  head: string
  unresolved: number
  count: number
  current?: { label: string; path: string; expectation?: string | undefined } | undefined
}>()
const mode = defineModel<'product' | 'design' | 'code'>('mode', { required: true })
const index = defineModel<number>('index', { required: true })
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
</script>
<template>
  <div class="pr-row">
    <h2>{{ m.reviewTitle }}</h2>
    <select v-model="mode" :aria-label="m.reviewTitle">
      <option v-for="(label, value) in m.modes" :key="value" :value="value">{{ label }}</option>
    </select>
  </div>
  <p>
    <template v-if="head"><code>{{ head }}</code> · </template>{{ m.unresolved }} · {{ unresolved }}
  </p>
  <div class="pr-panel" v-if="current">
    <div class="pr-row">
      <button class="button" :disabled="index === 0" @click="index--">{{ m.previous }}</button>
      <span>{{ index + 1 }} / {{ count }}</span>
      <button class="button" :disabled="index + 1 === count" @click="index++">{{ m.next }}</button>
    </div>
    <p class="pr-muted">{{ current.path }}</p>
    <strong>{{ current.label }}</strong>
    <p v-if="current.expectation">{{ m.expected }} · {{ current.expectation }}</p>
  </div>
  <p v-else>{{ m.noPlan }}</p>
  <PrEvidence :mode="mode" />
</template>
