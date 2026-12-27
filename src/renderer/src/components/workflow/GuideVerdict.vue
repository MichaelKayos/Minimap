<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { GuidedReview } from '../../composables/use-guided-review'
import type { GuidePoint } from '../../workflow/guide-points'
const props = defineProps<{ guide: GuidedReview; point: GuidePoint }>()
const t = useMessages()
const words = computed(() => t.value.workflow.guide)
const flag = ref(false)
const input = useTemplateRef('input')
const last = computed(() => props.guide.index === props.guide.points.length - 1)
const marked = computed(() => props.guide.mark(props.point))
const cannotSave = computed(() => props.guide.busy || !props.guide.observation.trim())
const confirmable = computed(() => props.point.confirmation && marked.value !== 'flag' && marked.value !== 'confirmed')
watch(
  () => props.point.id,
  () => {
    flag.value = false
  }
)
async function object() {
  flag.value = true
  await nextTick()
  input.value?.focus()
}
</script>
<template>
  <div class="guide-verdict">
    <form v-if="flag" @submit.prevent="guide.object(guide.observation)" @keydown.esc.stop.prevent="flag = false">
      <label
        >{{ words.observed
        }}<textarea
          ref="input"
          :value="guide.observation"
          @input="guide.setObservation(($event.target as HTMLTextAreaElement).value)"
          class="observation"
          required
          rows="3"
          maxlength="50000"
        />
      </label>
      <div class="actions">
        <button class="button quiet" type="button" @click="flag = false">{{ t.workflow.cancel }}</button>
        <button class="button primary save-objection" :disabled="cannotSave" type="submit">
          {{ words.save }}
        </button>
      </div>
    </form>
    <template v-else>
      <small v-if="last && confirmable">{{ words.last }}</small>
      <div class="actions">
        <button
          v-if="marked === 'flag'"
          type="button"
          class="button quiet withdraw-point"
          :disabled="guide.busy"
          @click="guide.withdraw()"
        >
          {{ words.withdraw }}
        </button>
        <template v-else>
          <button class="button quiet object-point" type="button" @click="object">{{ words.object }}</button>
          <button class="button quiet defer" type="button" @click="guide.judge('later')">{{ words.defer }}</button>
        </template>
        <button v-if="confirmable" class="button primary fulfil" type="button" @click="guide.judge('confirmed')">
          {{ words.fulfil }}
        </button>
        <button v-else type="button" class="button finish-point" @click="guide.judge('seen')">
          {{ last ? words.finish : words.next }}
        </button>
      </div>
    </template>
    <p v-if="guide.failed" role="alert">{{ words.failure }}</p>
  </div>
</template>
<style scoped>
.guide-verdict {
  border-top: 1px solid var(--line);
  padding-top: 16px;
  margin-top: 12px;
}
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.actions button:last-child {
  margin-left: auto;
}
small {
  display: block;
  text-align: right;
  margin-bottom: 8px;
  color: var(--muted);
}
textarea {
  display: block;
  width: 100%;
  margin-block: 8px;
  resize: vertical;
  box-sizing: border-box;
  font: inherit;
  color: var(--text);
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  padding: 8px;
}
</style>
