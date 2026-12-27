<script setup lang="ts">
import { computed } from 'vue'
import type { ReturnSnapshot } from '../../../../shared/workflow/return-history'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ previous: ReturnSnapshot }>()
const t = useMessages()
const words = computed(() => t.value.workflow.review.recheck)
const missing = computed(() => props.previous.missing.includes('evidence'))
const revision = computed(() => {
  const code = props.previous.code
  return (code?.fingerprint ?? code?.head)?.slice(0, 8) ?? words.value.unknown
})
</script>
<template>
  <details v-if="previous.confirmed?.length || previous.evidence?.length || missing">
    <summary>
      {{ t.workflow.delivery.stand }} ·
      {{ revision }}
    </summary>
    <p v-for="i in previous.confirmed" :key="i">
      {{ t.workflow.guide.human }} · {{ previous.ticket.criteria[i]?.label }}
    </p>
    <p v-for="(proof, i) in previous.evidence" :key="proof.pointId + i">
      {{ proof.anchorKey }} · {{ proof.revision }} · {{ proof.text }}
      <span v-for="file in proof.files" :key="file.id"> · {{ file.name }}</span>
    </p>
    <p v-if="missing">{{ words.missing }}</p>
  </details>
</template>
<style scoped src="./recheck.css"></style>
