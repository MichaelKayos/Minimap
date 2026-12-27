<script setup lang="ts">
/**
 * Der Inhalt der geöffneten Prüfung (agent-driven-interactions/52): Revisionen, Belege und Hinweise
 * (`C4ReviewFindings`), der Text des Auftrags, „Auftrag prüfen“ mit Statuswort und die Vorschau (`C4OrderPreview`).
 * Der Zustand gehört `C4Review` und bleibt über Öffnen und Schließen erhalten.
 */
import { computed, useId } from 'vue'
import type { C4ReviewState } from '../../composables/use-c4-review'
import { useMessages } from '../../composables/use-i18n'
import C4OrderPreview from './C4OrderPreview.vue'
import C4ReviewFindings from './C4ReviewFindings.vue'

const props = defineProps<{ state: C4ReviewState; names: ReadonlyMap<string, string> }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architectureReview)
const textId = useId()
const { review, picks, text, phase, preview, sent, chosen } = props.state

const ready = computed(
  () =>
    chosen.value.length > 0 && text.value.trim().length > 0 && phase.value !== 'loading' && phase.value !== 'sending'
)
const shownPreview = computed(() => (phase.value === 'done' ? undefined : preview.value))
const statusWord = computed(() => {
  if (phase.value !== 'done') return undefined
  return sent.value ? t.value.status.sent : t.value.status.repeated
})
const revisions = computed(() => {
  const evidence = review.value?.evidence
  return evidence ? t.value.revisions(evidence.modelRevision, evidence.copyRevision) : ''
})
</script>

<template>
  <p class="muted" data-test="c4-review-revisions">{{ revisions }}</p>
  <C4ReviewFindings
    v-if="review"
    :evidence="review.evidence"
    :findings="review.findings"
    :picks="picks"
    :names="names"
    :disabled="phase === 'sending'"
    @change="state.change"
  />
  <label :for="textId">{{ t.orderText }}</label>
  <textarea :id="textId" v-model="text" rows="3" maxlength="4000" dir="auto" data-test="c4-order-text" />
  <div class="control-row">
    <button type="button" class="button small" :disabled="!ready" data-test="c4-order-prepare" @click="state.prepare()">
      {{ t.prepare }}
    </button>
    <span v-if="statusWord" role="status" data-test="c4-order-status">{{ statusWord }}</span>
  </div>
  <C4OrderPreview
    v-if="shownPreview"
    :order="shownPreview.order"
    :repeated="shownPreview.repeated"
    :names="names"
    :sending="phase !== 'review'"
    @send="state.confirm()"
    @cancel="state.cancel()"
  />
</template>
