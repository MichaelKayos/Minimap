<script setup lang="ts">
/**
 * Werkzeuge für das ganze C4-Modell (agent-driven-interactions/51): eine Sicht aus vorhandenen Elementen ableiten,
 * das Modell als JSON prüfen und importieren oder ein neues Modell beginnen. Der Import liest mit Valibot und den
 * Fachregeln (`readC4ModelJson`); ein abgewiesener meldet Regel und Stelle, das Modell bleibt.
 */
import { computed, ref, watch } from 'vue'
import { derivableViews, derivedViewEdit } from '../../../../shared/interactions/c4/derive'
import type { C4Edit, C4EditRefusal } from '../../../../shared/interactions/c4/edit'
import type { C4Model } from '../../../../shared/interactions/c4/model'
import { c4ModelJson, readC4ModelJson } from '../../../../shared/interactions/c4/read'
import { startC4Model } from '../../../../shared/interactions/c4/start'
import { useC4Words } from '../../composables/use-c4-form'

const props = defineProps<{ model: C4Model; tool: 'derive' | 'json' | 'fresh' }>()
const emit = defineEmits<{
  apply: [edit: C4Edit]
  refuse: [refusal: Pick<C4EditRefusal, 'rule' | 'path'>]
}>()

const { t, words } = useC4Words()

const candidates = computed(() => derivableViews(props.model))
const labelOf = (id: string) => props.model.elements.find((element) => element.id === id)?.label ?? id
const titleOf = (index: number) => {
  const view = candidates.value[index]
  return view ? t.value.derivedTitle(words.value.viewKind[view.kind], labelOf(view.scope)) : ''
}
const chosen = ref(0)
function derive(): void {
  const view = candidates.value[chosen.value]
  if (view) emit('apply', derivedViewEdit(props.model, view, titleOf(chosen.value)))
}

const pretty = (model: C4Model) => JSON.stringify(JSON.parse(c4ModelJson(model)), null, 2)
const json = ref(pretty(props.model))
watch(
  () => props.model,
  (model) => {
    json.value = pretty(model)
  }
)

function importJson(): void {
  const read = readC4ModelJson(json.value)
  if ('reason' in read) emit('refuse', read)
  else emit('apply', { op: 'replace', model: read.model })
}
</script>

<template>
  <div v-if="tool === 'derive'" class="c4-form" data-test="c4-derive">
    <template v-if="candidates.length">
      <label>
        <span>{{ t.derived }}</span>
        <select v-model.number="chosen" data-test="c4-derive-pick">
          <option v-for="(view, index) in candidates" :key="`${view.kind}-${view.scope}`" :value="index">
            {{ t.derivedOption(titleOf(index), view.members.length) }}
          </option>
        </select>
      </label>
      <div class="control-row">
        <button type="button" class="button small" data-test="c4-derive-create" @click="derive">
          {{ t.createView }}
        </button>
      </div>
    </template>
    <p v-else class="c4-muted">{{ t.noDerived }}</p>
  </div>
  <div v-else-if="tool === 'json'" class="c4-form" data-test="c4-json">
    <label>
      <span>{{ t.json }}</span>
      <textarea v-model="json" rows="12" spellcheck="false" class="c4-json" data-test="c4-json-text" />
    </label>
    <div class="control-row">
      <button type="button" class="button small" data-test="c4-json-import" @click="importJson">
        {{ t.importJson }}
      </button>
    </div>
  </div>
  <div v-else class="c4-form" data-test="c4-fresh">
    <div class="control-row">
      <button
        type="button"
        class="button small"
        data-test="c4-fresh-start"
        @click="emit('apply', { op: 'replace', model: startC4Model(t.start) })"
      >
        {{ t.freshModel }}
      </button>
    </div>
  </div>
</template>
