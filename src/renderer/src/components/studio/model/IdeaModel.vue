<script setup lang="ts">
import IdeaComparison from './IdeaComparison.vue'
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useStudioModelStore } from '../../../stores/studio-model'
import { localProposals } from '../../../studio/local-proposals'
import { currentLanguage } from '../../../composables/use-i18n'
import { useEnvironmentStore } from '../../../stores/environment'
import { useIdeaDraftStore } from '../../../stores/idea-draft'
import { modelIdeas as de } from '../../../../../shared/i18n/de/model-ideas'
import { modelIdeas as en } from '../../../../../shared/i18n/en/model-ideas'
import { proposalReader, previewIdea, type IdeaProposal, type ProposeIdea } from '../../../../../shared/studio/ecs-idea'
import type { ProductModel } from '../../../../../shared/studio/product-model'

const props = withDefaults(
  defineProps<{
    environment?: string | undefined
    model: ProductModel
    revision: number
    undoAllowed?: boolean
    propose?: ProposeIdea
  }>(),
  { undoAllowed: true }
)
const emit = defineEmits<{ apply: [payload: { model: ProductModel; revision: number }]; undo: [] }>()
const t = computed(() => ({ de, en })[currentLanguage()])
const idea = ref(props.model.idea)
const include = ref(false)
const proposals = ref<IdeaProposal[]>([])
const selected = ref(0)
const withText = ref(true)
const withType = ref(true)
const error = ref<'declined' | 'unavailable' | 'sensitive' | 'invalid'>()
const pending = ref(false)
const base = ref(0)
const original = ref('')
function snapshot({ objects, groups, copy, idea, decisionDraft }: ProductModel) {
  return JSON.stringify([objects, groups, copy && [copy.major, copy.base, copy.gap], idea, decisionDraft])
}
const current = computed(() => snapshot(props.model))
const baseline = ref('')
const applied = ref<string>()
const reader = proposalReader()
const stale = computed(() => base.value !== props.revision || current.value !== baseline.value)
const chosen = computed(() => proposals.value[selected.value])
const preview = computed(() =>
  chosen.value && !stale.value ? previewIdea(props.model, chosen.value, withText.value, withType.value) : undefined
)
const cannotGenerate = computed(() => !idea.value.trim() || pending.value)
const problem = computed(() => (preview.value && 'reason' in preview.value ? t.value[preview.value.reason] : undefined))
const canApply = computed(() => preview.value && 'model' in preview.value)
const oldIdea = computed(() => original.value || t.value.none)
const currentIdea = computed(() => props.model.idea || t.value.none)
const canUndo = computed(
  () => props.undoAllowed !== false && applied.value === current.value && props.revision === base.value + 1
)
function discard() {
  reader.invalidate()
  proposals.value = []
  pending.value = false
  error.value = undefined
  selected.value = 0
}
watch([idea, include], discard, { flush: 'sync' })
watch(
  () => props.environment,
  () => {
    discard()
    idea.value = props.model.idea
    include.value = false
    applied.value = undefined
  }
)
watch([() => props.revision, current], () => {
  if (pending.value) discard()
})
onBeforeUnmount(reader.invalidate)
function importDraft() {
  if (props.environment && useEnvironmentStore().environment?.path === props.environment) {
    const draft = useIdeaDraftStore().read(props.environment)
    if (draft) idea.value = draft.slice(0, 4000)
  }
}
async function generate(agent = false) {
  let failure: 'declined' | 'sensitive' | 'unavailable' | 'invalid' = agent ? 'unavailable' : 'invalid'
  const ask: ProposeIdea = async (input) => {
    if (!props.environment) return
    const reply = await useStudioModelStore().proposals(
      props.environment,
      input.idea,
      input.revision,
      input.types?.map(({ title }) => title) ?? []
    )
    if ('reason' in reply) {
      if (reply.reason === 'denied') failure = 'declined'
      else if (reply.reason === 'sensitive' || reply.reason === 'invalid') failure = reply.reason
      return
    }
    return JSON.parse(reply.body)
  }
  discard()
  pending.value = true
  applied.value = undefined
  base.value = props.revision
  baseline.value = current.value
  original.value = props.model.idea
  withText.value = true
  withType.value = true
  const result = await reader.request(
    agent ? ask : (props.propose ?? localProposals(t.value)),
    idea.value.trim(),
    base.value,
    include.value ? props.model.objects : undefined
  )
  if ('reason' in result && result.reason === 'stale') return
  pending.value = false
  if ('reason' in result) error.value = failure
  else proposals.value = result.value
}
function apply() {
  const value = preview.value
  if (!value || 'reason' in value || stale.value) return
  applied.value = snapshot(value.model)
  emit('apply', { model: value.model, revision: base.value })
}
</script>
<template>
  <section class="idea-model">
    <label>{{ t.label }}<textarea v-model="idea" maxlength="4000" rows="3" /></label>
    <div v-if="environment"><button type="button" @click="importDraft">{{ t.importDraft }}</button></div>
    <label><input type="checkbox" v-model="include" /> {{ t.include }}</label>
    <small>{{ t.context }} {{ t.scope }}</small>
    <div class="sources">
      <button type="button" :disabled="cannotGenerate" @click="generate()">{{ t.generate }}</button>
      <button v-if="environment" type="button" :disabled="cannotGenerate" @click="generate(true)">{{ t.ask }}</button>
    </div>
    <p v-if="pending" role="status">{{ t.pending }}</p>
    <p v-if="error" role="alert">{{ t[error] }}</p>
    <template v-if="chosen">
      <p>{{ t.basis }} {{ base }} · {{ t.before }}: {{ oldIdea }}</p>
      <IdeaComparison :proposals="proposals" :t="t" v-model="selected" />
      <p v-if="stale" role="status">{{ t.stale }} {{ t.current }} · {{ currentIdea }}</p>
      <div v-else class="selection">
        <label><input v-model="withText" type="checkbox" /> {{ t.after }}</label>
        <label><input v-model="withType" type="checkbox" /> {{ t.target }}</label>
        <p v-if="problem" role="status">{{ problem }}</p>
      </div>
      <footer>
        <button type="button" v-if="canApply" @click="apply">{{ t.apply }}</button>
        <button type="button" @click="discard">{{ t.discard }}</button>
      </footer>
    </template>
    <div v-if="canUndo"><button type="button" @click="emit('undo')">{{ t.undo }}</button></div>
  </section>
</template>
<style scoped>
.idea-model {
  display: grid;
  gap: 12px;
  min-width: 0;
  overflow-wrap: anywhere;
}
textarea,
button {
  background: var(--inset);
  color: var(--text);
  padding: 8px 12px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font: inherit;
}
textarea {
  display: block;
  width: 100%;
  margin-top: 8px;
  resize: vertical;
  box-sizing: border-box;
}
button {
  cursor: pointer;
}
button:disabled,
small {
  color: var(--muted);
}
footer,
.sources,
.selection {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 20px;
}
</style>
