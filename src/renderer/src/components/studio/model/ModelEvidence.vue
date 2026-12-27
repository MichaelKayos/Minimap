<script setup lang="ts">
import EvidenceSources from './EvidenceSources.vue'
import { sourceBaseline } from '../../../composables/use-product-document'
import type { SourceBaseline } from '../../../../../shared/studio/product-model'
import { computed, inject, ref, watch } from 'vue'
import { currentLanguage } from '../../../composables/use-i18n'
import { useStudioModelStore } from '../../../stores/studio-model'
import { modelEvidence as de } from '../../../../../shared/i18n/de/model-evidence'
import { modelEvidence as en } from '../../../../../shared/i18n/en/model-evidence'

const props = defineProps<{ environment?: string | undefined }>()
const emit = defineEmits<{ sources: [kinds: ('code' | 'docs' | 'test')[]] }>()
const store = useStudioModelStore()
const t = computed(() => ({ de, en })[currentLanguage()])
const baseline = inject(sourceBaseline, undefined)
const kinds = ['code', 'test', 'docs'] as const
type ReadResult = Awaited<ReturnType<typeof store.evidence>>
type Sources = Extract<ReadResult, { sources: unknown }>['sources']
const current = ref<Sources>()
const previous = ref<Sources>()
const state = ref<'pending' | 'error'>()
let epoch = 0
watch(
  () => props.environment,
  (root, _, cleanup) => {
    if (root) {
      const registration = store.activity.start(root, 'evidenceReset')
      registration.notify()
      cleanup(registration.dispose)
    }
    epoch++
    current.value = previous.value = undefined
    state.value = undefined
  },
  { flush: 'sync', immediate: true }
)
async function check() {
  if (!props.environment || state.value === 'pending') return
  emit('sources', [])
  const request = ++epoch
  state.value = 'pending'
  try {
    const result = await store.evidence(props.environment)
    if (request !== epoch) return
    if ('reason' in result) {
      state.value = 'error'
      return
    }
    previous.value = current.value
    current.value = result.sources
    emit(
      'sources',
      result.sources.map(({ kind }) => kind)
    )
    state.value = undefined
  } catch {
    if (request === epoch) state.value = 'error'
  }
}
const observed = computed<SourceBaseline>(() => {
  const at = (kind: (typeof kinds)[number]) => current.value?.find((s) => s.kind === kind)?.revision ?? null
  return { code: at('code'), test: at('test'), docs: at('docs') }
})
const staged = computed(
  () => baseline?.draft !== undefined && kinds.some((kind) => baseline.draft?.[kind] !== baseline.saved?.[kind])
)
// Eine nicht lesbare Quelle darf einen früheren Vergleichsstand nicht löschen.
const canStage = computed(() => {
  if (!baseline?.editable || !current.value?.length) return false
  if (kinds.some((kind) => baseline.saved?.[kind] && !observed.value[kind])) return false
  return kinds.some((kind) => observed.value[kind] !== baseline.draft?.[kind])
})
const button = computed(() => ({
  disabled: !props.environment || state.value === 'pending',
  label: current.value ? t.value.repeat : t.value.check
}))
function stage() {
  if (canStage.value && !state.value) baseline?.stage(observed.value)
}
</script>
<template>
  <section class="evidence">
    <h3>{{ t.title }}</h3>
    <p>{{ t.description }}</p>
    <button type="button" class="button quiet" :disabled="button.disabled" @click="check">
      {{ button.label }}
    </button>
    <p v-if="baseline?.saved">{{ t.baseline }}</p>
    <p v-if="state" role="status">{{ t[state] }}</p>
    <template v-else-if="current">
      <EvidenceSources :kinds="kinds" :t="t" :current="current" :previous="previous" :saved="baseline?.saved" />
      <button v-if="canStage" type="button" class="button quiet" @click="stage">{{ t.pin }}</button>
      <p v-if="staged" role="status">{{ t.staged }}</p>
    </template>
  </section>
</template>
<style scoped>
.evidence {
  overflow-wrap: anywhere;
}
</style>
